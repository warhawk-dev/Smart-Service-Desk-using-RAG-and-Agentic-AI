from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database import get_db
from models.faq import FAQ

router = APIRouter(prefix="/faqs", tags=["FAQs"])

@router.get("/")
def get_default_faqs(db: Session = Depends(get_db)):
    results = (
        db.query(FAQ)
        .filter(FAQ.is_active == True)
        .limit(5)
        .all()
    )
    return [{"question": faq.question, "answer": faq.answer} for faq in results]

@router.get("/search")
def search_faqs(
    q: str = Query(..., min_length=1),
    db: Session = Depends(get_db)
):
    results = (
        db.query(FAQ)
        .filter(
            FAQ.is_active == True,
            FAQ.question.ilike(f"%{q}%")
        )
        .limit(5)
        .all()
    )

    return [
        {
            "question": faq.question,
            "answer": faq.answer
        }
        for faq in results
    ]
