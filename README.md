# Smart Service Desk

An AI-powered internal support platform for companies. Employees raise support tickets, agents handle them, and an AI chatbot answers questions instantly using uploaded company documents.

---

## 1. Problem Statement

Traditional support desks rely on agents to manually read, sort, and assign every ticket. This creates delays, inconsistent prioritisation, and wasted time on repetitive questions.

| Problem | Impact |
|---|---|
| Tickets are categorised and prioritised manually | Critical issues get missed or delayed |
| Agents waste time answering the same questions repeatedly | Slower resolution for unique problems |
| Company knowledge lives in documents that agents rarely read | Poor answer quality and inconsistent support |

---

## 2. Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Backend** | FastAPI + SQLAlchemy | REST API, ORM, request handling |
| **Database** | SQLite | Stores users, tickets, messages, FAQs, KB documents |
| **Auth** | python-jose + bcrypt | JWT in HttpOnly cookie, password hashing |
| **Frontend** | React 19 + Vite | Single-page app |
| **Styling** | TailwindCSS 4 | UI layout and component styles |
| **HTTP Client** | Axios | Frontend API calls with cookie support |
| **Toasts** | Sonner | Success and error notifications |
| **LLM** | Groq API (`llama-3.1-8b-instant`) | Ticket classification, auto-close detection, document summarisation, RAG answers |
| **Embeddings** | sentence-transformers (`all-MiniLM-L6-v2`) | Converts text to 384-dim vectors for semantic search |
| **Vector Store** | ChromaDB | Stores and retrieves embedded KB document chunks |
| **Text Splitting** | langchain-text-splitters | Splits KB documents into 400-char chunks with 50-char overlap |
| **PDF Parsing** | pypdf | Extracts text from uploaded PDF files |

---

## 3. Features

### Customer
- Register for an account and log in.
- Create a support ticket with a subject, description, and optional PDF or TXT attachment.
- View a dashboard showing open, in-progress, and closed ticket counts.
- Read the full message thread for any ticket.
- Reply to an open ticket; the ticket auto-closes if the reply confirms the issue is resolved.
- Filter tickets by status, priority, and category.

### Agent
- Log in and view only the tickets that belong to their assigned department (IT, HR, or Facilities).
- Search tickets by keyword across subject and description.
- Reply to a ticket, which automatically moves it from Open to In Progress.
- Reopen a closed ticket.
- View a dashboard with department-scoped ticket statistics.

### Admin
- View a dashboard with platform-wide stats: total users, agents, tickets, FAQs, and KB documents.
- Enable or disable any customer or agent account.
- Create new agent accounts and assign their department.
- Change an agent's department at any time.
- Create, edit, and toggle FAQs that appear on the public home page.
- Upload PDF or TXT knowledge base documents (up to 10 MB) that are indexed for the AI chatbot.
- Toggle KB documents on or off to control what the chatbot can access.
- View an audit log of the last 1000 login events.

---

## 4. AI Implementation

### What Makes It Agentic

A simple chatbot only responds to a prompt. An agentic system does more — it perceives the situation, retrieves relevant knowledge, makes decisions, and takes action. Smart Service Desk behaves agentically across the entire ticket lifecycle: from the moment a ticket is submitted to the moment it is closed, the system acts on its own without waiting for a human to tell it what to do next.

All AI capabilities use Groq's `llama-3.1-8b-instant` model.

---

### Pillar 1 — Understanding

When a customer submits a ticket, the system does not just store the text. It calls `classify_ticket()`, which sends the subject and description to Groq with a structured prompt. The LLM reads the semantic meaning and returns:

```json
{ "category": "IT", "priority": "High" }
```

This is understanding, not keyword matching. A ticket that says *"my laptop won't boot since this morning"* is classified as `IT / High` even without those exact words appearing. A ticket about *"unable to download payslip from the portal"* is classified as `HR` even though it mentions a system — because the LLM understands the intent is about an HR document, not an IT fault.

If the Groq API is unavailable, the function returns `None` for both fields and the ticket is still created — the system degrades gracefully instead of failing.

---

### Pillar 2 — Retrieval

Before the chatbot generates any answer, it retrieves relevant knowledge from the uploaded company documents. This is what separates a RAG system from a plain chatbot.

```
User Query
    │
    ▼
generate_embedding()        →  384-dim vector (all-MiniLM-L6-v2)
    │
    ▼
query_collection()          →  top 5 chunks from ChromaDB (cosine similarity)
    │
    ▼
similarity filter           →  discard chunks below 0.35 cutoff
    │
    ▼
take top 3 chunks
    │
    ▼
filter is_active=True only  →  inactive KB documents are excluded
    │
    ▼
Groq LLM                    →  answer grounded strictly in retrieved context
```

The key point: the system does not know the answer in advance. It finds it from real company documents at query time. If the query does not match anything above the similarity threshold, the chatbot says it does not have that information — it never guesses.

KB documents are indexed when an admin uploads them. Each document is split into 400-character chunks with 50-character overlap, embedded, and stored in ChromaDB. Toggling a document inactive removes it from the chatbot's reach without deleting it.

---

### Pillar 3 — Decision Making

The system makes several decisions autonomously throughout the ticket lifecycle — no human input required for any of them.

| Decision | How It Is Made |
|---|---|
| What category and priority is this ticket? | `classify_ticket()` sends subject and description to Groq |
| Which agent should handle this ticket? | `auto_assign_ticket()` picks the active agent in the matching department with the fewest open tickets |
| Is this chatbot query a greeting, a real question, or off-topic? | `classify_intent()` classifies the query before any retrieval happens |
| Has the customer confirmed their issue is resolved? | `detect_resolution_intent()` checks every customer reply |
| Should the ticket be closed? | If resolution intent is detected, the ticket status is set to Closed automatically |
| What should happen when an agent is activated or changes department? | `assign_pending_tickets_for_department()` runs automatically and picks up any unassigned tickets |

Auto-assignment is a good example of real decision-making. The system queries all active agents in the matching department, annotates each with their current open ticket count, and selects the least-loaded one — balancing the workload across the team without any human coordination.

---

### Pillar 4 — Response Generation

The LLM is not just generating text — it is generating **grounded, context-aware** text for each specific situation.

**For the public chatbot**, the prompt instructs Groq to answer only from the retrieved KB chunks. If the context does not contain the answer, the model is told to say so explicitly. This prevents hallucination entirely.

**For auto-close detection**, the prompt is written to be conservative on purpose. The model returns "yes" only when the customer clearly and explicitly confirms their issue is resolved. Replies like "Thank you" or "Ok" alone return "no" — the ticket stays open.

**For document summarisation**, when a customer attaches a PDF or TXT file to a ticket, `summarize_document()` passes the extracted text to Groq and gets back a 4–5 line summary. That summary is stored on the ticket and shown to both the customer and the assigned agent so they both understand the attachment at a glance.

---

### Simple Chatbot vs Smart Service Desk

| Dimension | Simple Chatbot | Smart Service Desk |
|---|---|---|
| Knowledge source | Baked into model weights at training time | Retrieved live from uploaded company documents |
| Answer basis | Generates from memory, may hallucinate | Grounded strictly in retrieved context |
| Ticket handling | None | Auto-classifies category and priority on submission |
| Agent assignment | Manual | Automatically routes to least-loaded agent in matching department |
| Ticket closure | Manual | Auto-closes when customer confirms resolution |
| Knowledge updates | Requires retraining | Upload a new document; it is indexed immediately |
| Off-topic queries | May answer anything | Classified and refused before any retrieval |
| LLM unavailability | Hard failure | Falls back gracefully; ticket creation still succeeds |

---

### End-to-End Agentic Flow

```
[CUSTOMER SUBMITS TICKET]
         │
         ▼
  classify_ticket(subject, description)
         │
  ┌──────┴──────────────────────────────────────────┐
  │  Groq understands:                               │
  │  - What kind of problem is this? (category)     │
  │  - How urgent is it? (priority)                 │
  └──────┬──────────────────────────────────────────┘
         │
  auto_assign_ticket()
         │
  ┌──────┴──────────────────────────────────────────┐
  │  System decides:                                 │
  │  - Find active agents in the matching department │
  │  - Pick the one with fewest open tickets         │
  └──────┬──────────────────────────────────────────┘
         │
  Ticket created and assigned, customer notified

[CUSTOMER REPLIES TO TICKET]
         │
         ▼
  detect_resolution_intent(reply)
         │
  ┌──────┴──────────────────────────────────────────┐
  │  Groq decides:                                   │
  │  - Did the customer clearly confirm resolution?  │
  │  - yes → set status = Closed automatically       │
  │  - no  → keep ticket open                       │
  └─────────────────────────────────────────────────┘

[CUSTOMER ASKS THE CHATBOT]
         │
         ▼
  classify_intent(query)
         │
  ├── smalltalk    → warm response, no KB lookup
  ├── out_of_scope → polite refusal, no KB lookup
  └── kb_query
            │
            ▼
      generate_embedding() → ChromaDB retrieval → similarity filter
            │
            ▼
      Groq LLM → grounded answer from active KB documents only
```

---

## 5. Project Structure

```
Smart Service Desk/
├── backend/
│   ├── main.py                 # App entry point, CORS, static mounts, startup migrations
│   ├── database.py             # SQLite engine, SessionLocal, get_db
│   ├── requirements.txt
│   ├── .env                    # GROQ_API_KEY goes here
│   ├── auth/
│   │   ├── jwt_handler.py      # Token creation and decoding
│   │   └── dependencies.py     # require_customer, require_agent, require_admin guards
│   ├── models/                 # SQLAlchemy ORM models (User, Ticket, Message, FAQ, etc.)
│   ├── schemas/
│   │   └── user_schema.py      # Pydantic input schemas for user registration
│   ├── routers/                # API route files (auth, customer, agent, admin, faq, kb, dashboard)
│   ├── services/
│   │   ├── ai_service.py       # classify_ticket, detect_resolution_intent, summarize_document
│   │   ├── rag_service.py      # RAG pipeline: intent → embed → retrieve → LLM
│   │   ├── embedding_service.py# Sentence Transformers wrapper
│   │   ├── vector_store_service.py # ChromaDB client wrapper
│   │   ├── assignment_service.py   # Auto-assign and re-assign on department change
│   │   ├── ticket_service.py   # Shared ticket detail response builder
│   │   ├── document_service.py # PDF/TXT text extraction
│   │   └── user_service.py     # User creation, bcrypt hashing, password verification
│   ├── uploads/                # Ticket file attachments (served at /uploads)
│   └── vector_db/              # ChromaDB persistence folder
│
├── frontend/
│   ├── package.json
│   ├── vite.config.js          # Dev proxy: /auth, /customer, /agent, /admin, /kb, /faqs → :8000
│   └── src/
│       ├── main.jsx            # React entry point, Toaster setup
│       ├── App.jsx             # Routes and ProtectedRoute wrappers
│       ├── api/                # Axios modules (authApi, ticketApi, adminApi, kbApi, faqApi)
│       ├── context/
│       │   └── AuthContext.jsx # Auth state in localStorage, 401 interceptor, login/logout
│       ├── components/common/  # Sidebar, ProtectedRoute
│       └── pages/
│           ├── HomePage.jsx            # Public page: FAQ search + RAG chatbot
│           ├── ProfilePage.jsx         # Name and password update for any role
│           ├── auth/                   # LoginPage, RegisterPage
│           ├── customer/               # CustomerDashboard, MyTicketsPage, CreateTicketPage
│           ├── agent/                  # AgentDashboard, AgentTicketsPage
│           └── admin/                  # AdminDashboard, ManageUsersPage, ManageAgentsPage, FAQsPage, KnowledgeBasePage
│
└── myvenv/                     # Python virtual environment
```

---

## 6. API Reference

All authenticated requests require a valid JWT stored in an HttpOnly cookie set at login.

### Auth

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| POST | `/auth/register/customer` | No | Create a customer account |
| POST | `/auth/register/agent` | Admin | Create an agent account |
| POST | `/auth/login` | No | Log in; sets HttpOnly JWT cookie (8-hour expiry) |
| POST | `/auth/logout` | No | Clear the auth cookie |
| PUT | `/auth/profile` | Any | Update display name or password |

### Dashboard

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| GET | `/dashboard/customer` | Customer | Ticket counts and recent tickets |
| GET | `/dashboard/agent` | Agent | Department-scoped ticket counts and recent tickets |
| GET | `/dashboard/admin` | Admin | Platform-wide counts for users, agents, tickets, FAQs, and KB documents |

### Customer Tickets

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| GET | `/customer/tickets` | Customer | List own tickets; filter by status, priority, category |
| POST | `/customer/tickets` | Customer | Create a ticket; optional PDF or TXT attachment up to 5 MB |
| GET | `/customer/tickets/{id}` | Customer | View ticket detail and message thread |
| POST | `/customer/tickets/{id}/reply` | Customer | Send a reply; triggers auto-close check |
| GET | `/customer/messages/recent` | Customer | Last 5 agent messages across all tickets |

### Agent Tickets

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| GET | `/agent/tickets` | Agent | List tickets in agent's department; supports search and filters |
| GET | `/agent/tickets/{id}` | Agent | View ticket detail; returns 403 if outside department |
| POST | `/agent/tickets/{id}/reply` | Agent | Send a reply; moves ticket to In Progress |
| POST | `/agent/tickets/{id}/reopen` | Agent | Reopen a closed ticket |
| GET | `/agent/messages/recent` | Agent | Last 5 customer messages in the agent's department |

### FAQs (Public)

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| GET | `/faqs/` | No | Return up to 5 active FAQs |
| GET | `/faqs/search?q=` | No | Search active FAQs by keyword |

### Knowledge Base / RAG Search

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| POST | `/kb/search` | No | Send a query to the RAG chatbot; returns a grounded answer |

### Admin

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| GET | `/admin/users` | Admin | List all customers and agents; supports search |
| PUT | `/admin/users/{id}/toggle` | Admin | Enable or disable a user account |
| GET | `/admin/agents` | Admin | List all agents with department info |
| POST | `/admin/agents` | Admin | Create a new agent account |
| PUT | `/admin/agents/{id}/department` | Admin | Change an agent's department |
| GET | `/admin/faqs` | Admin | List all FAQs including inactive ones |
| POST | `/admin/faqs` | Admin | Create a new FAQ |
| PUT | `/admin/faqs/{id}` | Admin | Edit an existing FAQ |
| PUT | `/admin/faqs/{id}/toggle` | Admin | Toggle a FAQ active or inactive |
| GET | `/admin/kb` | Admin | List all KB documents |
| POST | `/admin/kb` | Admin | Upload a PDF or TXT file up to 10 MB; indexes it for RAG |
| PUT | `/admin/kb/{id}/toggle` | Admin | Toggle a KB document active or inactive |
| GET | `/admin/audit-logs` | Admin | View the last 1000 login events |

---

## 7. Installation

### Prerequisites

| Tool | Version |
|---|---|
| Python | 3.11+ |
| Node.js | 18+ |

You also need a free Groq API key. Get one at [console.groq.com](https://console.groq.com) — sign up, go to **API Keys**, and create a new key.

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/smart-service-desk.git
cd smart-service-desk
```

### 2. Backend Setup

```bash
# Create and activate a virtual environment (run from the project root)
python -m venv myvenv
myvenv\Scripts\activate          # Windows
# source myvenv/bin/activate     # Mac/Linux

# Install dependencies
cd backend
pip install -r requirements.txt
```

Create a file named `.env` inside the `backend/` folder with the following content:

```
GROQ_API_KEY=your_groq_api_key_here
```

Replace `your_groq_api_key_here` with the key you copied from console.groq.com.

Start the backend server (from the `backend/` directory, with the venv activated):

```bash
uvicorn main:app --reload
```

Backend runs at `http://localhost:8000`. The SQLite database (`service_desk.db`) is created automatically on first run.

### 3. Frontend Setup

Open a **separate terminal** and run:

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`. All API calls are proxied to the backend automatically.

### 4. Create the First Admin Account

There is no registration form for admin accounts. With the venv activated, run the seed script from the `backend/` directory:

```bash
cd backend
python seed.py
```

This creates an admin account with the following default credentials:

| Field | Value |
|---|---|
| Email | admin@example.com |
| Password | Admin@123 |

If the account already exists (e.g. you run `seed.py` a second time), it does nothing.

Log in at `http://localhost:5173/login`. You will be redirected to the admin dashboard automatically. Change the password from the Profile page after logging in.
