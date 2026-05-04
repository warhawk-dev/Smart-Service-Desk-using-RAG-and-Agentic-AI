from dotenv import load_dotenv
load_dotenv()

from models.user import User
from models.ticket import Ticket
from models.message import Message
from models.faq import FAQ
from models.kb_document import KBDocument
from models.ticket_document import TicketDocument
from models.audit_log import AuditLog
from database import engine, Base, SessionLocal
from services.user_service import create_user

# Create all database tables
Base.metadata.create_all(bind=engine)

db = SessionLocal()

# Check if admin already exists
existing = db.query(User).filter(User.email == "admin@example.com").first()

if existing:
    print("Admin account already exists. Nothing to do.")
else:
    user = create_user(db, "Admin", "admin@example.com", "Admin@123", "admin")
    if user:
        print("Admin account created.")
        print("Email    : admin@example.com")
        print("Password : Admin@123")
        print("Login at : http://localhost:5173/login")
    else:
        print("Something went wrong. Admin account was not created.")

db.close()
