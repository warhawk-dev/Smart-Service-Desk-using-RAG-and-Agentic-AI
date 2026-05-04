import os
from pypdf import PdfReader

def extract_text_from_file(file_path: str, file_type: str):

    try:
        if file_type == "txt":
            with open(file_path, "r", encoding="utf-8") as f:
                return f.read()

        elif file_type == "pdf":
            reader = PdfReader(file_path)
            text = ""
            for page in reader.pages:
                text += page.extract_text() or ""
            return text

    except Exception as e:
        print("Text extraction failed:", e)
        return None