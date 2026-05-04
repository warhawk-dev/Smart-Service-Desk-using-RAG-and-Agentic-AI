"""
Auto-assign a ticket to the active agent in the matching department
who currently has the fewest non-closed (Open + In Progress) tickets.
Returns the chosen agent User object, or None if no eligible agent exists.
"""

from sqlalchemy.orm import Session
from sqlalchemy import func
from models.user import User
from models.ticket import Ticket


def assign_pending_tickets_for_department(db: Session, department: str) -> int:
    """
    Assign all unassigned, non-closed tickets in `department` to the
    active agent with the lowest current load.  Returns the count assigned.
    """
    if not department:
        return 0

    unassigned = (
        db.query(Ticket)
        .filter(
            Ticket.request_type == department,
            Ticket.status != "Closed",
            Ticket.assigned_agent_id == None,  # noqa: E711
        )
        .all()
    )

    assigned_count = 0
    for ticket in unassigned:
        agent = auto_assign_ticket(db, ticket)
        if agent:
            assigned_count += 1

    if assigned_count:
        db.commit()

    return assigned_count


def auto_assign_ticket(db: Session, ticket) -> "User | None":
    """
    ticket must have .request_type set (IT / HR / Facilities).
    Returns the User assigned, or None.
    """
    dept = getattr(ticket, "request_type", None)
    if not dept:
        return None

    # Count non-closed tickets per active agent in the matching department
    counts = (
        db.query(
            User.user_id,
            func.count(Ticket.ticket_id).label("open_count"),
        )
        .filter(
            User.role == "agent",
            User.is_active == True,
            User.department == dept,
        )
        .outerjoin(
            Ticket,
            (Ticket.assigned_agent_id == User.user_id)
            & (Ticket.status != "Closed"),
        )
        .group_by(User.user_id)
        .order_by("open_count")
        .all()
    )

    if not counts:
        return None

    chosen_id = counts[0].user_id
    agent = db.query(User).filter(User.user_id == chosen_id).first()

    if agent:
        ticket.assigned_agent_id = agent.user_id

    return agent
