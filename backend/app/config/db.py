import os
from pathlib import Path
import certifi
from dotenv import load_dotenv
from pymongo import AsyncMongoClient

# Ensure environment variables are loaded
_env_path = Path(__file__).resolve().parent.parent.parent / ".env"
if _env_path.is_file():
    load_dotenv(dotenv_path=_env_path)
load_dotenv()

MONGO_URI = os.getenv("MONGO_URL") or os.getenv("MONGODB_URL")
DB_NAME = os.getenv("DB_NAME", "fault_user")

class Database:
    client: AsyncMongoClient | None = None
    db = None

db_instance = Database()

async def connect_to_mongo():
    """Connects to MongoDB Atlas."""
    if not MONGO_URI:
        print("[WARNING] MONGO_URL/MONGODB_URL is not set. Database connection skipped.")
        return

    try:
        db_instance.client = AsyncMongoClient(
            MONGO_URI,
            tlsCAFile=certifi.where(),
            serverSelectionTimeoutMS=5000,
        )
        db_instance.db = db_instance.client[DB_NAME]
        
        # Verify Atlas connection
        await db_instance.client.admin.command("ping")
        print(f"Connected to MongoDB Atlas! Database: {DB_NAME}")
    except Exception as e:
        print(f"[ERROR] Failed to connect to MongoDB Atlas: {e}")
        # Keep db_instance.client/db as is or None so offline mode / tests still work

async def close_mongo_connection():
    """Closes MongoDB connection."""
    if db_instance.client:
        await db_instance.client.close()
        print("Closed MongoDB Atlas connection.")

def get_database():
    """Returns the active MongoDB database instance."""
    return db_instance.db
