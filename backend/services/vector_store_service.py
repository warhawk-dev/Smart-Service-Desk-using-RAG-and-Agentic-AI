# services/vector_store_service.py

import chromadb
from chromadb.config import Settings
import os

# ----------------------------------------------------
# CHROMA PERSISTENCE PATH
# ----------------------------------------------------
CHROMA_PATH = "vector_db"

if not os.path.exists(CHROMA_PATH):
    os.makedirs(CHROMA_PATH)

# ----------------------------------------------------
# PERSISTENT CLIENT (IMPORTANT)
# ----------------------------------------------------
client = chromadb.PersistentClient(
    path=CHROMA_PATH,
    settings=Settings(anonymized_telemetry=False)
)

# ----------------------------------------------------
# COLLECTION
# ----------------------------------------------------
collection = client.get_or_create_collection(
    name="kb_collection",
    metadata={"hnsw:space": "cosine"}
)

# ----------------------------------------------------
# ADD DOCUMENTS (Indexing)
# ----------------------------------------------------
def add_documents(ids, embeddings, documents, metadatas):
    """
    Store chunk embeddings into ChromaDB.
    Returns True on success, False on failure.
    """
    try:
        collection.add(
            ids=ids,
            embeddings=embeddings,
            documents=documents,
            metadatas=metadatas
        )
        return True
    except Exception as e:
        print(f"ChromaDB add_documents ERROR: {e}")
        return False


# ----------------------------------------------------
# QUERY COLLECTION (Retrieval)
# ----------------------------------------------------
def query_collection(query_embedding, top_k=5):
    """
    Retrieve most relevant chunks.
    Returns results dict on success, empty dict on failure.
    """
    try:
        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=top_k,
            include=["documents", "metadatas", "distances"]
        )
        return results
    except Exception as e:
        print(f"ChromaDB query_collection ERROR: {e}")
        return {}


# ----------------------------------------------------
# DEBUG FUNCTION (Optional)
# ----------------------------------------------------
def get_vector_count():
    try:
        return collection.count()
    except Exception:
        return 0
