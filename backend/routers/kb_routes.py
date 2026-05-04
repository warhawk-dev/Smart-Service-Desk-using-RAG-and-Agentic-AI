from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from services.rag_service import rag_search

router = APIRouter(prefix="/kb", tags=["Knowledge Base"])


@router.post("/search")
def search_kb(payload: dict, db: Session = Depends(get_db)):

    raw_query = (payload.get("query") or "").strip()

    if not raw_query:
        return {"answer": None, "sources": []}

    result = rag_search(raw_query)

    answer = result.get("answer", "")
    sources = result.get("sources", [])

    if not answer:
        return {"answer": None, "sources": []}

    normalized = answer.strip().lower()

    if "information not available in knowledge base" in normalized:
        return {"answer": None, "sources": []}

    if "no relevant information found" in normalized:
        return {"answer": None, "sources": []}

    return {"answer": answer, "sources": sources}
