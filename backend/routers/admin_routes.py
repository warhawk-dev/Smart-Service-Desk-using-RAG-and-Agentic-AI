from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from database import get_db
from models.user import User
from models.faq import FAQ
from models.kb_document import KBDocument
from models.audit_log import AuditLog
from auth.dependencies import require_admin
from schemas.user_schema import AgentCreate
from services.user_service import create_user
from services.rag_service import index_kb_document
from services.assignment_service import assign_pending_tickets_for_department
from datetime import datetime
from zoneinfo import ZoneInfo
from pypdf import PdfReader
from pydantic import BaseModel
from typing import Optional

IST = ZoneInfo("Asia/Kolkata")

VALID_DEPARTMENTS = {"IT", "HR", "Facilities"}

router = APIRouter(prefix="/admin", tags=["Admin"])


class FAQBody(BaseModel):
    question: str
    answer: str


class DepartmentUpdate(BaseModel):
    department: Optional[str] = None


# =====================================================
# USER LIST
# =====================================================
@router.get("/users")
def list_users(
    search: str = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    query = db.query(User).filter(User.role.in_(["customer", "agent"]))
    if search:
        query = query.filter(
            (User.name.ilike(f"%{search}%")) | (User.email.ilike(f"%{search}%"))
        )
    users = query.all()
    return [
        {
            "user_id": u.user_id,
            "name": u.name,
            "email": u.email,
            "role": u.role,
            "is_active": u.is_active,
            "created_at": u.created_at.isoformat() if u.created_at else None
        }
        for u in users
    ]


# =====================================================
# TOGGLE USER STATUS
# =====================================================
@router.put("/users/{user_id}/toggle")
def toggle_user_status(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    user = db.query(User).filter(
        User.user_id == user_id,
        User.role.in_(["customer", "agent"])
    ).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.user_id == current_user.user_id:
        raise HTTPException(status_code=400, detail="Cannot disable yourself")

    becoming_active = not user.is_active  # True if we're enabling the user
    user.is_active = not user.is_active
    db.commit()

    # If an agent just became active, assign any pending tickets in their department
    if becoming_active and user.role == "agent":
        dept = getattr(user, "department", None)
        if dept:
            assign_pending_tickets_for_department(db, dept)

    return {"message": "User status updated", "is_active": user.is_active}


# =====================================================
# LIST AGENTS
# =====================================================
@router.get("/agents")
def list_agents(
    search: str = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    query = db.query(User).filter(User.role == "agent")
    if search:
        query = query.filter(
            (User.name.ilike(f"%{search}%")) | (User.email.ilike(f"%{search}%"))
        )
    agents = query.all()
    return [
        {
            "user_id":    u.user_id,
            "name":       u.name,
            "email":      u.email,
            "is_active":  u.is_active,
            "department": getattr(u, "department", None),
            "created_at": u.created_at.isoformat() if u.created_at else None
        }
        for u in agents
    ]


# =====================================================
# CREATE AGENT
# =====================================================
@router.post("/agents", status_code=201)
def create_agent(
    user: AgentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    dept = user.department
    if dept and dept not in VALID_DEPARTMENTS:
        raise HTTPException(status_code=400, detail="Invalid department. Must be IT, HR, or Facilities.")

    created = create_user(db, user.name, user.email, user.password, "agent")
    if not created:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Set department and trigger pending-ticket assignment
    if dept:
        agent = db.query(User).filter(User.email == user.email).first()
        if agent:
            agent.department = dept
            db.commit()
            assign_pending_tickets_for_department(db, dept)

    return {"message": "Agent created successfully"}


# =====================================================
# UPDATE AGENT DEPARTMENT
# =====================================================
@router.put("/agents/{agent_id}/department")
def update_agent_department(
    agent_id: int,
    body: DepartmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    agent = db.query(User).filter(User.user_id == agent_id, User.role == "agent").first()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")

    dept = body.department
    if dept and dept not in VALID_DEPARTMENTS:
        raise HTTPException(status_code=400, detail="Invalid department")

    agent.department = dept
    db.commit()
    return {"message": "Department updated", "department": agent.department}




# =====================================================
# FAQ MANAGEMENT
# =====================================================
@router.get("/faqs")
def list_faqs(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    faqs = db.query(FAQ).order_by(FAQ.faqs_id.asc()).all()
    return [
        {
            "faqs_id": f.faqs_id,
            "question": f.question,
            "answer": f.answer,
            "is_active": f.is_active
        }
        for f in faqs
    ]


@router.post("/faqs", status_code=201)
def create_faq(
    body: FAQBody,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    new_faq = FAQ(
        question=body.question.strip(),
        answer=body.answer.strip(),
        is_active=True,
        created_at=datetime.now(IST)
    )
    db.add(new_faq)
    db.commit()
    return {"message": "FAQ created successfully"}


@router.put("/faqs/{faq_id}")
def update_faq(
    faq_id: int,
    body: FAQBody,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    faq = db.query(FAQ).filter(FAQ.faqs_id == faq_id).first()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ not found")
    faq.question = body.question
    faq.answer = body.answer
    db.commit()
    return {"message": "FAQ updated"}


@router.put("/faqs/{faq_id}/toggle")
def toggle_faq(
    faq_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    faq = db.query(FAQ).filter(FAQ.faqs_id == faq_id).first()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ not found")
    faq.is_active = not faq.is_active
    db.commit()
    return {"message": "FAQ status updated", "is_active": faq.is_active}


# =====================================================
# KB DOCUMENT MANAGEMENT
# =====================================================
@router.get("/kb")
def list_kb_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    docs = db.query(KBDocument).order_by(KBDocument.kb_id.asc()).all()
    return [
        {
            "kb_id": d.kb_id,
            "title": d.title,
            "category": d.category,
            "file_name": d.file_name,
            "file_type": d.file_type,
            "is_active": d.is_active,
            "created_at": d.created_at.isoformat() if d.created_at else None
        }
        for d in docs
    ]


KB_MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


@router.post("/kb", status_code=201)
async def upload_kb_document(
    title: str = Form(...),
    category: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    if file.content_type not in ["application/pdf", "text/plain"]:
        raise HTTPException(status_code=400, detail="Only PDF and TXT files allowed")

    import io
    raw_bytes = await file.read()
    if len(raw_bytes) > KB_MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File size exceeds 10 MB limit")

    file_content = ""
    if file.content_type == "text/plain":
        file_content = raw_bytes.decode("utf-8")
    else:
        pdf = PdfReader(io.BytesIO(raw_bytes))
        for page in pdf.pages:
            file_content += page.extract_text() or ""

    if not file_content.strip():
        raise HTTPException(status_code=400, detail="File content is empty")

    new_doc = KBDocument(
        title=title.strip(),
        category=category,
        file_name=file.filename,
        file_type="pdf" if file.content_type == "application/pdf" else "txt",
        content=file_content.strip(),
        is_active=True,
        created_at=datetime.now(IST)
    )
    db.add(new_doc)
    db.commit()
    db.refresh(new_doc)

    index_kb_document(new_doc.kb_id, new_doc.content)

    return {"message": "KB Document uploaded successfully"}


# =====================================================
# AUDIT LOGS
# =====================================================
@router.get("/audit-logs")
def get_audit_logs(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    logs = (
        db.query(AuditLog)
        .order_by(AuditLog.logged_at.desc())
        .limit(1000)
        .all()
    )
    return [
        {
            "log_id":    l.log_id,
            "name":      l.name,
            "email":     l.email,
            "role":      l.role,
            "action":    l.action,
            "logged_at": l.logged_at.isoformat() if l.logged_at else None,
        }
        for l in logs
    ]


@router.put("/kb/{kb_id}/toggle")
def toggle_kb_document(
    kb_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    doc = db.query(KBDocument).filter(KBDocument.kb_id == kb_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    doc.is_active = not doc.is_active
    db.commit()

    try:
        from services.vector_store_service import collection
        results = collection.get(where={"kb_id": kb_id})
        if results and results["ids"]:
            collection.update(
                ids=results["ids"],
                metadatas=[{"kb_id": kb_id, "is_active": doc.is_active} for _ in results["ids"]]
            )
    except Exception as e:
        print(f"Vector store update WARNING (KB toggle kb_id={kb_id}): {e}")

    return {"message": "KB status updated", "is_active": doc.is_active}
