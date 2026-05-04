from langchain_text_splitters import RecursiveCharacterTextSplitter
from services.embedding_service import generate_embedding, generate_embeddings
from services.vector_store_service import add_documents, query_collection, get_vector_count
from models.kb_document import KBDocument
from database import SessionLocal
from groq import Groq
import os
from dotenv import load_dotenv

load_dotenv()

# -------------------------------------------------
# GROQ CLIENT
# -------------------------------------------------
client = Groq(api_key=os.getenv("GROQ_API_KEY"))

# -------------------------------------------------
# CONFIG
# -------------------------------------------------
TOP_K = 5
SIMILARITY_CUTOFF = 0.35
text_splitter = RecursiveCharacterTextSplitter(
    chunk_size=400,
    chunk_overlap=50
)

# -------------------------------------------------
# ALLOWED SMALLTALK PATTERNS
# -------------------------------------------------
SMALLTALK_KEYWORDS = [
    "hi", "hello", "hey", "good morning", "good evening",
    "good night", "good afternoon", "how are you", "how r you",
    "how's it going", "how you doing", "how are things",
    "what's up", "whats up", "could you help", "can you help",
    "please help", "help me", "i need help", "thank you",
    "thanks", "bye", "goodbye", "see you", "take care"
]


# =====================================================
# INTENT CLASSIFIER
# Returns: "smalltalk" | "kb_query" | "out_of_scope"
# =====================================================
def classify_intent(query: str) -> str:
    normalized = query.strip().lower()

    # Fast path: obvious smalltalk via keyword match
    for kw in SMALLTALK_KEYWORDS:
        if kw in normalized:
            return "smalltalk"

    classification_prompt = f"""You are an intent classifier for an IT support chatbot.

Classify the user message into EXACTLY one of these three categories:
1. smalltalk   - greetings, pleasantries, "can you help me?", thank-you messages
2. kb_query    - questions about IT, software, hardware, network, accounts, HR policies, work from home, leave, payroll, reimbursement, facilities, or anything that could be in a company knowledge base
3. out_of_scope - questions completely unrelated to company support (e.g. cooking, sports, weather, entertainment, or current events)

Rules:
- Reply with ONLY the single word: smalltalk, kb_query, or out_of_scope
- No explanation, no punctuation, no extra words

User message: "{query}"

Category:"""

    try:
        response = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[{"role": "user", "content": classification_prompt}],
            temperature=0.0,
            max_tokens=10
        )
        intent = response.choices[0].message.content.strip().lower()

        if "smalltalk" in intent:
            return "smalltalk"
        elif "out_of_scope" in intent or "out of scope" in intent:
            return "out_of_scope"
        else:
            return "kb_query"

    except Exception as e:
        print("Intent classification error:", str(e))
        return "kb_query"


# =====================================================
# SMALLTALK RESPONDER
# =====================================================
def handle_smalltalk(query: str) -> str:
    smalltalk_prompt = f"""You are a friendly IT support assistant called Smart Service Desk.

The user has sent a greeting or pleasantry. Respond warmly and briefly.
- Do NOT answer any IT or technical questions here.
- Do NOT make up any information.
- Keep it to 1-2 sentences maximum.
- Invite them to ask their IT-related question.

User: "{query}"
Assistant:"""

    try:
        response = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[{"role": "user", "content": smalltalk_prompt}],
            temperature=0.5,
            max_tokens=80
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        print("Smalltalk handler error:", str(e))
        return "Hello! I'm Smart Service Desk. How can I help you with your IT queries today?"


# =====================================================
# INDEX KB DOCUMENT  (called from admin upload)
# =====================================================
def index_kb_document(kb_id: int, content: str):
    chunks = text_splitter.split_text(content)
    embeddings = generate_embeddings(chunks)
    ids = [f"{kb_id}_{i}" for i in range(len(chunks))]
    metadatas = [{"kb_id": kb_id, "chunk_index": i} for i in range(len(chunks))]
    add_documents(ids, embeddings, chunks, metadatas)


# =====================================================
# RAG SEARCH  (strict — no general LLM fallback)
# Returns: {"answer": str, "sources": list[str]}
# =====================================================
def rag_search(query: str) -> dict:
    """
    Full pipeline:
      1. Classify intent
      2. Smalltalk  → warm greeting, no vector DB
      3. Out-of-scope → polite refusal, no hallucination
      4. KB query   → embed → retrieve → similarity filter
                     → active-doc filter → LLM answer grounded in context
    """

    # STEP 1 — Intent classification
    intent = classify_intent(query)

    # STEP 2 — Handle smalltalk
    if intent == "smalltalk":
        return {"answer": handle_smalltalk(query), "sources": []}

    # STEP 3 — Reject out-of-scope queries
    if intent == "out_of_scope":
        return {
            "answer": (
                "I'm Smart Service Desk, your company support assistant. "
                "I can help with questions about IT, HR, Facilities, and Payroll. "
                "Please feel free to ask anything in those areas!"
            ),
            "sources": [],
        }

    # STEP 4 — KB query: vector search + grounded answer
    try:
        # 4a. Generate query embedding
        query_embedding = generate_embedding(query)

        # 4b. Retrieve from ChromaDB
        results = query_collection(query_embedding, top_k=TOP_K)

        if not results or "documents" not in results:
            return {"answer": "I couldn't find relevant information in the knowledge base for your query.", "sources": []}

        documents = results.get("documents", [[]])
        metadatas = results.get("metadatas", [[]])
        distances = results.get("distances", [[]])

        if not documents or not documents[0]:
            return {"answer": "I couldn't find relevant information in the knowledge base for your query.", "sources": []}

        documents = documents[0]
        metadatas = metadatas[0] if metadatas else [{} for _ in documents]
        distances = distances[0] if distances else []

        # 4c. Convert cosine distance → similarity score
        scored_chunks = []
        for doc, meta, distance in zip(documents, metadatas, distances):
            similarity = 1 - distance
            scored_chunks.append((similarity, doc, meta))

        if not scored_chunks:
            return {"answer": "I couldn't find relevant information in the knowledge base for your query.", "sources": []}

        # 4d. Sort by similarity (highest first)
        scored_chunks.sort(key=lambda x: x[0], reverse=True)
        best_similarity = scored_chunks[0][0]

        # No general LLM fallback — low similarity → politely refuse
        if best_similarity < SIMILARITY_CUTOFF:
            return {
                "answer": (
                    "I don't have specific information about that in the knowledge base. "
                    "Please contact your IT support team directly, or ask your administrator "
                    "to add relevant documentation."
                ),
                "sources": [],
            }

        # 4e. Take top 3 most relevant chunks
        top_chunks = scored_chunks[:3]

        # 4f. Filter to active KB documents only; collect source titles
        db = SessionLocal()
        active_chunks = []
        source_titles = []

        for _sim, chunk_text, meta in top_chunks:
            kb_id = meta.get("kb_id")
            kb_doc = db.query(KBDocument).filter(
                KBDocument.kb_id == kb_id,
                KBDocument.is_active == True
            ).first()
            if kb_doc:
                active_chunks.append(chunk_text)
                if kb_doc.title not in source_titles:
                    source_titles.append(kb_doc.title)

        db.close()

        if not active_chunks:
            return {
                "answer": (
                    "The related knowledge base document is currently inactive. "
                    "Please contact your IT administrator for assistance."
                ),
                "sources": [],
            }

        # 4g. Build grounded prompt
        context = "\n\n".join(active_chunks)

        prompt = f"""You are Smart Service Desk, an internal IT support assistant.

STRICT RULES:
- Answer ONLY using the CONTEXT provided below.
- If the answer is not explicitly in the CONTEXT, respond with exactly:
  "I don't have specific information about that in the knowledge base."
- Do NOT make up, infer, or guess any information beyond what is in the CONTEXT.
- Be concise and helpful.

-------------------------
CONTEXT:
{context}
-------------------------

Question: {query}

Answer:"""

        # 4h. Call Groq LLM in strict RAG mode
        response = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2
        )

        answer = response.choices[0].message.content.strip()
        return {"answer": answer, "sources": source_titles}

    except Exception as e:
        print("RAG ERROR:", str(e))
        return {"answer": "Something went wrong while searching the knowledge base. Please try again.", "sources": []}
