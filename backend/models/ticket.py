from sqlalchemy import Column, Integer, String, Text, Enum, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from database import Base
from datetime import datetime
from zoneinfo import ZoneInfo


class Ticket(Base):
    __tablename__ = "tickets"

    ticket_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)

    subject = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)

    request_type = Column(
        Enum("IT", "HR", "Facilities"),
        nullable=True
    )

    priority = Column(
        Enum("High", "Medium", "Low"),
        nullable=True
    )

    ai_doc_summary = Column(Text, nullable=True)

    status = Column(
        Enum("Open", "In Progress", "Closed"),
        nullable=False,
        default="Open"
    )
    
    created_at = Column(
        DateTime,
        default=lambda: datetime.now(ZoneInfo("Asia/Kolkata")),
        nullable=False
    )

    closed_at = Column(DateTime, nullable=True)

    # Agent assigned to this ticket (nullable — unassigned by default)
    assigned_agent_id = Column(Integer, ForeignKey("users.user_id"), nullable=True)

    messages = relationship("Message", back_populates="ticket")
    documents = relationship("TicketDocument", back_populates="ticket")