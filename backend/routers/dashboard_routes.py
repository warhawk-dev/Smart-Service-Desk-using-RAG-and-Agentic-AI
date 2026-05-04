from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from models.user import User
from models.faq import FAQ
from models.kb_document import KBDocument
from models.ticket import Ticket
from auth.dependencies import require_customer, require_agent, require_admin

router = APIRouter(tags=["Dashboards"])


# =====================================================
# CUSTOMER DASHBOARD
# =====================================================
@router.get("/dashboard/customer")
def customer_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_customer)
):
    tickets = db.query(Ticket).filter(
        Ticket.user_id == current_user.user_id
    ).order_by(Ticket.created_at.desc()).all()

    stats = {
        "total": len(tickets),
        "open": sum(1 for t in tickets if t.status == "Open"),
        "in_progress": sum(1 for t in tickets if t.status == "In Progress"),
        "closed": sum(1 for t in tickets if t.status == "Closed")
    }

    return {
        "customer_name": current_user.name,
        "stats": stats,
        "recent_tickets": [
            {
                "ticket_id": t.ticket_id,
                "subject": t.subject,
                "status": t.status,
                "priority": t.priority,
                "request_type": t.request_type,
                "created_at": t.created_at.isoformat() if t.created_at else None
            }
            for t in tickets[:5]
        ]
    }


# =====================================================
# AGENT DASHBOARD
# =====================================================
@router.get("/dashboard/agent")
def agent_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_agent)
):
    query = db.query(Ticket)
    agent_dept = getattr(current_user, "department", None)
    if agent_dept:
        query = query.filter(Ticket.request_type == agent_dept)

    tickets = query.order_by(Ticket.created_at.desc()).all()

    return {
        "agent_name":   current_user.name,
        "department":   agent_dept,
        "stats": {
            "total":       len(tickets),
            "open":        sum(1 for t in tickets if t.status == "Open"),
            "in_progress": sum(1 for t in tickets if t.status == "In Progress"),
            "closed":      sum(1 for t in tickets if t.status == "Closed")
        },
        "recent_tickets": [
            {
                "ticket_id":    t.ticket_id,
                "subject":      t.subject,
                "status":       t.status,
                "priority":     t.priority,
                "request_type": t.request_type,
                "created_at":   t.created_at.isoformat() if t.created_at else None,
            }
            for t in tickets[:5]
        ],
    }


# =====================================================
# ADMIN DASHBOARD
# =====================================================
@router.get("/dashboard/admin")
def admin_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    return {
        "admin_name": current_user.name,
        "total_users": db.query(User).filter(User.role == "customer").count(),
        "total_agents": db.query(User).filter(User.role == "agent").count(),
        "faq_count": db.query(FAQ).count(),
        "kb_count": db.query(KBDocument).count(),
        "ticket_stats": {
            "total": db.query(Ticket).count(),
            "open": db.query(Ticket).filter(Ticket.status == "Open").count(),
            "in_progress": db.query(Ticket).filter(Ticket.status == "In Progress").count(),
            "closed": db.query(Ticket).filter(Ticket.status == "Closed").count()
        }
    }
