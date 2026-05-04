from dotenv import load_dotenv
load_dotenv()

import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

# Register all models with Base.metadata before create_all
from models.user           import User          
from models.ticket         import Ticket        
from models.message        import Message        
from models.faq            import FAQ            
from models.kb_document    import KBDocument     
from models.ticket_document import TicketDocument 
from models.audit_log      import AuditLog       
from database import engine, Base
Base.metadata.create_all(bind=engine)

from routers import auth_routes, dashboard_routes, faq_routes, kb_routes, admin_routes
from routers import customer_routes, agent_routes

app = FastAPI(title="Smart Service Desk")

# =====================================================
# CORS — configurable via CORS_ORIGINS env var
# =====================================================
_cors_env = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
_allowed_origins = [o.strip() for o in _cors_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =====================================================
# STATIC FILES (uploaded ticket attachments)
# =====================================================
os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# =====================================================
# ROUTERS
# =====================================================
app.include_router(auth_routes.router)
app.include_router(dashboard_routes.router)
app.include_router(faq_routes.router)
app.include_router(kb_routes.router)
app.include_router(admin_routes.router)
app.include_router(customer_routes.router)
app.include_router(agent_routes.router)
