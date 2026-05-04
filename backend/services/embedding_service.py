from sentence_transformers import SentenceTransformer

# Load once globally (important for performance)
embedding_model = SentenceTransformer("all-MiniLM-L6-v2")


def generate_embedding(text: str):
    return embedding_model.encode(text).tolist()


def generate_embeddings(texts: list):
    return embedding_model.encode(texts).tolist()
