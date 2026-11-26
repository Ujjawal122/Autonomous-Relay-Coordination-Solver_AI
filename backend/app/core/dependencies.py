from datetime import datetime, timezone
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import jwt
from bson import ObjectId

from app.config.db import get_database
from app.core.security import decode_access_token
from app.models.user import UserResponse

security_scheme = HTTPBearer(auto_error=False)

async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security_scheme)
) -> UserResponse:
    """
    FastAPI dependency that validates the Bearer JWT token from the Authorization header
    and retrieves the authenticated user from MongoDB.
    """
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication credentials. Please include 'Authorization: Bearer <token>'",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials
    try:
        payload = decode_access_token(token)
        user_id = payload.get("sub")
        username = payload.get("username")
        if not user_id and not username:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token payload.",
                headers={"WWW-Authenticate": "Bearer"},
            )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired. Please login again to obtain a new token.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    db = get_database()
    # Offline or mock fallback if DB is not connected
    if db is None:
        return UserResponse(
            id=user_id or "offline-user-id",
            email=payload.get("email", f"{username or 'user'}@gridguard.ai"),
            username=username or "offline_engineer",
            full_name=payload.get("full_name"),
            role=payload.get("role", "engineer"),
            is_active=True,
            created_at=datetime.now(timezone.utc),
        )

    query = {}
    if user_id and ObjectId.is_valid(user_id):
        query = {"_id": ObjectId(user_id)}
    elif username:
        query = {"username": username}
    else:
        query = {"_id": user_id}

    user_doc = await db["users"].find_one(query)
    if not user_doc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user no longer exists in the system.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user_doc.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated.",
        )

    created_at = user_doc.get("created_at")
    if isinstance(created_at, str):
        try:
            created_at = datetime.fromisoformat(created_at)
        except Exception:
            created_at = datetime.now(timezone.utc)
    elif not isinstance(created_at, datetime):
        created_at = datetime.now(timezone.utc)

    return UserResponse(
        id=str(user_doc["_id"]),
        email=user_doc["email"],
        username=user_doc["username"],
        full_name=user_doc.get("full_name"),
        role=user_doc.get("role", "engineer"),
        is_active=user_doc.get("is_active", True),
        created_at=created_at,
    )

def require_role(allowed_roles: list[str]):
    """Authorization dependency to restrict endpoints by role."""
    async def role_checker(current_user: UserResponse = Depends(get_current_user)) -> UserResponse:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission denied. Required role in {allowed_roles}, but user is '{current_user.role}'."
            )
        return current_user
    return role_checker
