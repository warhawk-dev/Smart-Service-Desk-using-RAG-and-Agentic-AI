from sqlalchemy import Column, Integer, String, Boolean, Enum, DateTime
from database import Base
from datetime import datetime
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")

class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(Enum("customer", "agent", "admin"), nullable=False)
    is_active = Column(Boolean, default=True)
    department = Column(String(20), nullable=True)  # IT / HR / Facilities (agents only)
    created_at = Column(
        DateTime,
        default=lambda: datetime.now(IST)
    )
