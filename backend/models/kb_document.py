from sqlalchemy import Column, Integer, String, Text, Boolean, Enum, DateTime
from datetime import datetime
from zoneinfo import ZoneInfo
from database import Base

IST = ZoneInfo("Asia/Kolkata")

class KBDocument(Base):
    __tablename__ = "kb_documents"

    kb_id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    category = Column(Enum("IT", "HR", "Facilities"), nullable=False)
    file_name = Column(String(255))
    file_type = Column(Enum("txt", "pdf"))
    content = Column(Text, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(IST))
