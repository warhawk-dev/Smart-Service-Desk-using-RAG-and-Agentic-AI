import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, Form, UploadFile, File
from sqlalchemy.orm import Session, aliased
from database import get_db
from models.ticket import Ticket
from models.message import Message
from models.ticket_document import TicketDocument
from models.user import User
from services.ai_service import classify_ticket, summarize_document, detect_resolution_intent
from datetime import datetime
from zoneinfo import ZoneInfo
from services.document_service import extract_text_from_file
from services.ticket_service import build_ticket_detail
from services.assignment_service import auto_assign_ticket
from auth.dependencies import require_customer

router = APIRouter(tags=["Customer"])

UPLOAD_FOLDER = "uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB


# =====================================================
# RECENT MESSAGES FROM AGENTS
# =====================================================
@router.get("/customer/messages/recent")
def get_recent_agent_messages(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_customer)
):
    Sender = aliased(User)
    results = (
        db.query(Message, Ticket, Sender)
        .join(Ticket, Message.ticket_id == Ticket.ticket_id)
        .join(Sender, Message.sender_id == Sender.user_id)
        .filter(Ticket.user_id == current_user.user_id)
        .filter(Sender.role == "agent")
        .order_by(Message.created_at.desc())
        .limit(5)
        .all()
    )
    return [
        {
            "message_id":     m.message_id,
            "ticket_id":      t.ticket_id,
            "ticket_subject": t.subject,
            "sender_name":    s.name,
            "preview":        m.message[:150] + ("…" if len(m.message) > 150 else ""),
            "created_at":     m.created_at.isoformat() if m.created_at else None,
        }
        for m, t, s in results
    ]


# =====================================================
# LIST MY TICKETS
# =====================================================
@router.get("/customer/tickets")
def list_tickets(
    status: str = None,
    priority: str = None,
    category: str = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_customer)
):
    query = db.query(Ticket).filter(Ticket.user_id == current_user.user_id)

    if status in ["Open", "In Progress", "Closed"]:
        query = query.filter(Ticket.status == status)
    if priority in ["High", "Medium", "Low"]:
        query = query.filter(Ticket.priority == priority)
    if category in ["IT", "HR", "Facilities"]:
        query = query.filter(Ticket.request_type == category)

    tickets = query.order_by(Ticket.created_at.desc()).all()

    return [
        {
            "ticket_id":    t.ticket_id,
            "subject":      t.subject,
            "status":       t.status,
            "priority":     t.priority,
            "request_type": t.request_type,
            "created_at":   t.created_at.isoformat() if t.created_at else None,
        }
        for t in tickets
    ]


# =====================================================
# VIEW SINGLE TICKET
# =====================================================
@router.get("/customer/tickets/{ticket_id}")
def view_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_customer)
):
    ticket = db.query(Ticket).filter(
        Ticket.ticket_id == ticket_id,
        Ticket.user_id == current_user.user_id
    ).first()

    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    messages = db.query(Message).filter(
        Message.ticket_id == ticket_id
    ).order_by(Message.created_at.asc()).all()

    documents = db.query(TicketDocument).filter(
        TicketDocument.ticket_id == ticket_id
    ).all()

    # Resolve assigned agent name if any
    assigned_agent_name = None
    if getattr(ticket, "assigned_agent_id", None):
        agent = db.query(User).filter(User.user_id == ticket.assigned_agent_id).first()
        assigned_agent_name = agent.name if agent else None

    return build_ticket_detail(ticket, messages, documents,
                               assigned_agent_name=assigned_agent_name)


# =====================================================
# CREATE TICKET
# =====================================================
@router.post("/customer/tickets", status_code=201)
async def create_ticket(
    subject: str = Form(...),
    description: str = Form(...),
    file: UploadFile = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_customer)
):
    subject = subject.strip()
    description = description.strip()

    if not subject or not description:
        raise HTTPException(status_code=400, detail="Subject and description are required")

    # AI classification — fall back to None values if service is unavailable
    try:
        ai_result = classify_ticket(subject, description)
    except Exception:
        ai_result = {"category": None, "priority": None}

    ticket = Ticket(
        user_id=current_user.user_id,
        subject=subject,
        description=description,
        request_type=ai_result.get("category"),
        priority=ai_result.get("priority"),
        status="Open"
    )
    db.add(ticket)
    db.flush()  # Obtain ticket_id without committing yet

    first_message = Message(
        ticket_id=ticket.ticket_id,
        sender_id=current_user.user_id,
        message=description
    )
    db.add(first_message)

    # Auto-assign to agent with fewest tickets in matching department
    auto_assign_ticket(db, ticket)

    if file and file.filename:
        ext = file.filename.split(".")[-1].lower()
        if ext not in ["pdf", "txt"]:
            db.rollback()
            raise HTTPException(status_code=400, detail="Only PDF and TXT files allowed")

        content = await file.read()
        if len(content) > MAX_FILE_SIZE:
            db.rollback()
            raise HTTPException(status_code=400, detail="File size exceeds 5 MB limit")

        # Unique filename to prevent overwrites
        unique_name = f"{uuid.uuid4().hex[:8]}_{file.filename}"
        file_path = os.path.join(UPLOAD_FOLDER, unique_name)
        with open(file_path, "wb") as f:
            f.write(content)

        doc = TicketDocument(
            ticket_id=ticket.ticket_id,
            file_name=file.filename,   # original name for display
            file_path=file_path,
            file_type=ext
        )
        db.add(doc)

        extracted = extract_text_from_file(file_path, ext)
        ticket.ai_doc_summary = summarize_document(extracted)

    db.commit()  # Single atomic commit

    return {
        "message": "Ticket created",
        "ticket_id": ticket.ticket_id,
        "agent_assigned": ticket.assigned_agent_id is not None,
        "department": ticket.request_type,
    }


# =====================================================
# REPLY TO TICKET (blocked on closed tickets)
# =====================================================
@router.post("/customer/tickets/{ticket_id}/reply")
def reply(
    ticket_id: int,
    message: str = Form(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_customer)
):
    ticket = db.query(Ticket).filter(
        Ticket.ticket_id == ticket_id,
        Ticket.user_id == current_user.user_id
    ).first()

    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    if ticket.status == "Closed":
        raise HTTPException(status_code=400, detail="Cannot reply to a closed ticket. Contact your administrator.")

    new_message = Message(
        ticket_id=ticket_id,
        sender_id=current_user.user_id,
        message=message.strip()
    )
    db.add(new_message)

    # Agentic auto-close: detect if customer confirmed resolution
    auto_closed = False
    if detect_resolution_intent(message.strip()):
        ticket.status = "Closed"
        ticket.closed_at = datetime.now(ZoneInfo("Asia/Kolkata"))
        auto_closed = True

    db.commit()

    return {"message": "Reply sent", "auto_closed": auto_closed}
