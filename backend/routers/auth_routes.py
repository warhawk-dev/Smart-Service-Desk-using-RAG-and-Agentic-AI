import os
from fastapi import APIRouter, Depends, HTTPException, status, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from schemas.user_schema import UserCreate, UserLogin
from models.user import User
from models.audit_log import AuditLog
from services.user_service import create_user, verify_password, hash_password
from auth.jwt_handler import create_access_token
from auth.dependencies import require_admin, get_current_user
from datetime import datetime
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")

router = APIRouter(prefix="/auth", tags=["Authentication"])

COOKIE_NAME = "access_token"


_SECURE_COOKIE = os.getenv("SECURE_COOKIE", "false").lower() == "true"


def _set_auth_cookie(response: Response, token: str):
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=_SECURE_COOKIE,   # set SECURE_COOKIE=true in production (HTTPS)
        max_age=60 * 60 * 8
    )


class ProfileUpdate(BaseModel):
    name: str = None
    current_password: str = None
    new_password: str = None


# =====================================================
# CUSTOMER REGISTRATION (OPEN)
# =====================================================
@router.post("/register/customer", status_code=status.HTTP_201_CREATED)
def register_customer(user: UserCreate, db: Session = Depends(get_db)):
    created = create_user(db, user.name, user.email, user.password, "customer")
    if not created:
        raise HTTPException(status_code=400, detail="Email already registered")
    return {"message": "Customer registered successfully"}


# =====================================================
# AGENT REGISTRATION (ADMIN ONLY)
# =====================================================
@router.post("/register/agent", status_code=status.HTTP_201_CREATED)
def register_agent(
    user: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    created = create_user(db, user.name, user.email, user.password, "agent")
    if not created:
        raise HTTPException(status_code=400, detail="Email already registered")
    return {"message": "Agent registered successfully"}


# =====================================================
# LOGIN (ALL ROLES)
# =====================================================
@router.post("/login")
def login_user(user: UserLogin, response: Response, db: Session = Depends(get_db)):
    db_user = db.query(User).filter(User.email == user.email).first()

    if not db_user or not verify_password(user.password, db_user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    if not db_user.is_active:
        raise HTTPException(status_code=403, detail="Account inactive")

    token = create_access_token({
        "user_id": db_user.user_id,
        "role": db_user.role,
        "name": db_user.name
    })

    # Record login in audit log
    db.add(AuditLog(
        user_id=db_user.user_id,
        name=db_user.name,
        email=db_user.email,
        role=db_user.role,
        action="login",
        logged_at=datetime.now(IST)
    ))
    db.commit()

    _set_auth_cookie(response, token)

    return {
        "message": "Login successful",
        "user": {
            "user_id":    db_user.user_id,
            "name":       db_user.name,
            "email":      db_user.email,
            "role":       db_user.role,
            "department": getattr(db_user, "department", None),
        }
    }


# =====================================================
# LOGOUT
# =====================================================
@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(COOKIE_NAME)
    return {"message": "Logged out"}


# =====================================================
# UPDATE PROFILE (ALL ROLES)
# =====================================================
@router.put("/profile")
def update_profile(
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    updated = False

    if payload.name and payload.name.strip():
        current_user.name = payload.name.strip()
        updated = True

    if payload.new_password:
        if not payload.current_password:
            raise HTTPException(status_code=400, detail="Current password is required to set a new password")
        if not verify_password(payload.current_password, current_user.password_hash):
            raise HTTPException(status_code=400, detail="Current password is incorrect")
        pw = payload.new_password.strip()
        if len(pw) < 6:
            raise HTTPException(status_code=400, detail="New password must be at least 6 characters")
        if len(pw) > 15:
            raise HTTPException(status_code=400, detail="New password must be at most 15 characters")
        if not any(c.isupper() for c in pw):
            raise HTTPException(status_code=400, detail="New password must contain at least one uppercase letter")
        if not any(c.isdigit() for c in pw):
            raise HTTPException(status_code=400, detail="New password must contain at least one number")
        if "@" not in pw:
            raise HTTPException(status_code=400, detail="New password must contain '@'")
        current_user.password_hash = hash_password(pw)
        updated = True

    if updated:
        db.commit()

    return {
        "message": "Profile updated successfully",
        "user": {
            "user_id":    current_user.user_id,
            "name":       current_user.name,
            "email":      current_user.email,
            "role":       current_user.role,
            "department": getattr(current_user, "department", None),
        }
    }
