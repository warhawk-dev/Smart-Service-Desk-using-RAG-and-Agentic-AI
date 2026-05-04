from sqlalchemy import Column, Integer, String, Enum, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from database import Base
from datetime import datetime
from zoneinfo import ZoneInfo


class TicketDocument(Base):
    __tablename__ = "ticket_documents"

    document_id = Column(Integer, primary_key=True, index=True)

    ticket_id = Column(
        Integer,
        ForeignKey("tickets.ticket_id", ondelete="CASCADE"),
        nullable=False
    )

    file_name = Column(String(255), nullable=False)

    file_path = Column(String(255), nullable=False)

    file_type = Column(
        Enum("txt", "pdf"),
        nullable=False
    )

    uploaded_at = Column(
        DateTime,
        default=lambda: datetime.now(ZoneInfo("Asia/Kolkata")),
        nullable=False
    )

    ticket = relationship(
        "Ticket",
        back_populates="documents"
    )