from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional


def _validate_password(v: str) -> str:
    pw = v.strip()
    if len(pw) < 6:
        raise ValueError("Password must be at least 6 characters")
    if len(pw) > 15:
        raise ValueError("Password must be at most 15 characters")
    if not any(c.isupper() for c in pw):
        raise ValueError("Password must contain at least one uppercase letter")
    if not any(c.isdigit() for c in pw):
        raise ValueError("Password must contain at least one number")
    if "@" not in pw:
        raise ValueError("Password must contain '@'")
    return pw


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("Name is required")
        return stripped

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        return _validate_password(v)


class AgentCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    department: Optional[str] = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("Name is required")
        return stripped

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        return _validate_password(v)


class UserLogin(BaseModel):
    email: EmailStr
    password: str
