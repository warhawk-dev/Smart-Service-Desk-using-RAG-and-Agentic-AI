"""
Shared helper for building ticket detail responses.
Used by both customer_routes and agent_routes to avoid duplication.
"""


def build_ticket_detail(ticket, messages, documents,
                        customer_name=None, assigned_agent_name=None):
    """
    Returns a unified ticket detail dict.

    customer_name        — pass for agent-facing responses so agents know who raised the ticket
    assigned_agent_name  — pass when an agent is assigned, for both customer and agent views
    """
    return {
        "ticket_id":           ticket.ticket_id,
        "user_id":             ticket.user_id,
        "subject":             ticket.subject,
        "description":         ticket.description,
        "status":              ticket.status,
        "priority":            ticket.priority,
        "request_type":        ticket.request_type,
        "ai_doc_summary":      ticket.ai_doc_summary,
        "assigned_agent_id":   getattr(ticket, "assigned_agent_id", None),
        "customer_name":       customer_name,
        "assigned_agent_name": assigned_agent_name,
        "created_at":          ticket.created_at.isoformat() if ticket.created_at else None,
        "closed_at":           ticket.closed_at.isoformat() if ticket.closed_at else None,
        "messages": [
            {
                "message_id": m.message_id,
                "sender_id":  m.sender_id,
                "message":    m.message,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in messages
        ],
        "documents": [
            {
                "doc_id":    doc.document_id,
                "file_name": doc.file_name,
                "file_type": doc.file_type,
            }
            for doc in documents
        ],
    }
