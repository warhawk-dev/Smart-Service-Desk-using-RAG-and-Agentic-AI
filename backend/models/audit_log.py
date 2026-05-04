from sqlalchemy import Column, Integer, String, DateTime
from datetime import datetime
from zoneinfo import ZoneInfo
from database import Base

IST = ZoneInfo("Asia/Kolkata")

class AuditLog(Base):
    __tablename__ = "audit_logs"

    log_id    = Column(Integer, primary_key=True, index=True)
    user_id   = Column(Integer, nullable=False)
    name      = Column(String(100), nullable=False)
    email     = Column(String(150), nullable=False)
    role      = Column(String(20), nullable=False)
    action    = Column(String(50), nullable=False, default="login")
    logged_at = Column(DateTime, default=lambda: datetime.now(IST), nullable=False)
