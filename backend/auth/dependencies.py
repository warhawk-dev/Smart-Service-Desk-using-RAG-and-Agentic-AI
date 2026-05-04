from fastapi import Depends, HTTPException, status, Cookie
from sqlalchemy.orm import Session
from database import get_db
from models.user import User
from auth.jwt_handler import decode_access_token
from typing import Optional


def get_current_user(
    access_token: Optional[str] = Cookie(default=None),
    db: Session = Depends(get_db)
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated"
    )

    if not access_token:
        raise credentials_exception

    payload = decode_access_token(access_token)

    if not payload:
        raise credentials_exception

    user_id: int = payload.get("user_id")

    if user_id is None:
        raise credentials_exception

    user = db.query(User).filter(User.user_id == user_id).first()

    if not user:
        raise credentials_exception

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is inactive")

    return user


def require_role(role: str):
    def checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role != role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"{role.capitalize()} access required"
            )
        return current_user
    return checker


require_customer = require_role("customer")
require_agent    = require_role("agent")
require_admin    = require_role("admin")
