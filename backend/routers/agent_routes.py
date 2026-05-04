from fastapi import APIRouter, Depends, HTTPException, Form
from sqlalchemy.orm import Session, aliased
from database import get_db
from models.ticket import Ticket
from models.message import Message
from models.ticket_document import TicketDocument
from models.user import User
from services.ticket_service import build_ticket_detail
from auth.dependencies import require_agent
from datetime import datetime
from zoneinfo import ZoneInfo

router = APIRouter(tags=["Agent"])


# =====================================================
# LIST TICKETS — scoped to agent's department
# =====================================================
@router.get("/agent/tickets")
def list_tickets(
    status: str = None,
    priority: str = None,
    category: str = None,
    search: str = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_agent)
):
    query = db.query(Ticket)

    # Scope to agent's department (if set)
    agent_dept = getattr(current_user, "department", None)
    if agent_dept:
        query = query.filter(Ticket.request_type == agent_dept)

    if status in ["Open", "In Progress", "Closed"]:
        query = query.filter(Ticket.status == status)
    if priority in ["High", "Medium", "Low"]:
        query = query.filter(Ticket.priority == priority)
    if category in ["IT", "HR", "Facilities"]:
        query = query.filter(Ticket.request_type == category)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            (Ticket.subject.ilike(term)) | (Ticket.description.ilike(term))
        )

    tickets = query.order_by(Ticket.created_at.desc()).all()

    return [
        {
            "ticket_id":    t.ticket_id,
            "subject":      t.subject,
            "status":       t.status,
            "priority":     t.priority,
            "request_type": t.request_type,
            "user_id":      t.user_id,
            "created_at":   t.created_at.isoformat() if t.created_at else None,
        }
        for t in tickets
    ]


# =====================================================
# VIEW SINGLE TICKET
# =====================================================
@router.get("/agent/tickets/{ticket_id}")
def view_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_agent)
):
    ticket = db.query(Ticket).filter(Ticket.ticket_id == ticket_id).first()

    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    # Enforce department scope
    agent_dept = getattr(current_user, "department", None)
    if agent_dept and ticket.request_type and ticket.request_type != agent_dept:
        raise HTTPException(status_code=403, detail="Ticket not in your department")

    messages = db.query(Message).filter(
        Message.ticket_id == ticket_id
    ).order_by(Message.created_at.asc()).all()

    documents = db.query(TicketDocument).filter(
        TicketDocument.ticket_id == ticket_id
    ).all()

    # Resolve customer name
    customer = db.query(User).filter(User.user_id == ticket.user_id).first()
    customer_name = customer.name if customer else None

    # Resolve assigned agent name
    assigned_agent_name = None
    if getattr(ticket, "assigned_agent_id", None):
        agent = db.query(User).filter(User.user_id == ticket.assigned_agent_id).first()
        assigned_agent_name = agent.name if agent else None

    return build_ticket_detail(ticket, messages, documents,
                               customer_name=customer_name,
                               assigned_agent_name=assigned_agent_name)


# =====================================================
# REPLY TO TICKET
# =====================================================
@router.post("/agent/tickets/{ticket_id}/reply")
def agent_reply(
    ticket_id: int,
    message: str = Form(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_agent)
):
    ticket = db.query(Ticket).filter(Ticket.ticket_id == ticket_id).first()

    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    if ticket.status == "Closed":
        raise HTTPException(status_code=400, detail="Cannot reply to a closed ticket")

    message = message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    new_message = Message(
        ticket_id=ticket_id,
        sender_id=current_user.user_id,
        message=message
    )
    db.add(new_message)
    ticket.status = "In Progress"
    db.commit()

    return {"message": "Reply sent"}


# =====================================================
# REOPEN TICKET (agent only)
# =====================================================
@router.post("/agent/tickets/{ticket_id}/reopen")
def reopen_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_agent)
):
    ticket = db.query(Ticket).filter(Ticket.ticket_id == ticket_id).first()

    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    if ticket.status != "Closed":
        raise HTTPException(status_code=400, detail="Ticket is not closed")

    ticket.status = "Open"
    ticket.closed_at = None
    db.commit()

    return {"message": "Ticket reopened"}



# =====================================================
# RECENT MESSAGES FROM CUSTOMERS (department-scoped)
# =====================================================
@router.get("/agent/messages/recent")
def get_recent_customer_messages(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_agent)
):
    Sender = aliased(User)
    query = (
        db.query(Message, Ticket, Sender)
        .join(Ticket, Message.ticket_id == Ticket.ticket_id)
        .join(Sender, Message.sender_id == Sender.user_id)
        .filter(Sender.role == "customer")
        .filter(Ticket.status != "Closed")
    )

    agent_dept = getattr(current_user, "department", None)
    if agent_dept:
        query = query.filter(Ticket.request_type == agent_dept)

    results = query.order_by(Message.created_at.desc()).limit(5).all()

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
