import bcrypt
from sqlalchemy.orm import Session
from models.user import User


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode(), hashed_password.encode())


def create_user(
    db: Session,
    name: str,
    email: str,
    password: str,
    role: str
):
    existing_user = db.query(User).filter(User.email == email).first()
    if existing_user:
        return None

    user = User(
        name=name,
        email=email,
        password_hash=hash_password(password),
        role=role,
        is_active=True
    )

    db.add(user)
    db.commit()
    db.refresh(user)
    return user

