from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, status, Depends
from bson import ObjectId

from app.config.db import get_database
from app.models.user import UserRegister, UserLogin, UserResponse, Token
from app.core.security import hash_password, verify_password, create_access_token
from app.core.dependencies import get_current_user

router = APIRouter()

@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register_user(user_in: UserRegister):
    """
    Registers a new user account with hashed password stored in MongoDB.
    """
    db = get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is not available."
        )

    # Check for existing email or username (case-insensitive)
    existing_user = await db["users"].find_one({
        "$or": [
            {"email": user_in.email.lower()},
            {"username": user_in.username.lower()},
        ]
    })
    if existing_user:
        if existing_user.get("email") == user_in.email.lower():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A user with this email address already exists."
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this username already exists."
        )

    hashed_pw = hash_password(user_in.password)
    now = datetime.now(timezone.utc)
    user_doc = {
        "email": user_in.email.lower(),
        "username": user_in.username.lower(),
        "hashed_password": hashed_pw,
        "full_name": user_in.full_name,
        "role": user_in.role or "engineer",
        "is_active": True,
        "created_at": now,
    }

    result = await db["users"].insert_one(user_doc)
    user_id = str(result.inserted_id)

    return UserResponse(
        id=user_id,
        email=user_doc["email"],
        username=user_doc["username"],
        full_name=user_doc["full_name"],
        role=user_doc["role"],
        is_active=True,
        created_at=now,
    )

@router.post("/login", response_model=Token)
async def login(credentials: UserLogin):
    """
    Authenticates user credentials and issues a JWT Bearer token.
    """
    db = get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is not available."
        )

    identifier = credentials.username_or_email.lower().strip()
    user_doc = await db["users"].find_one({
        "$or": [
            {"email": identifier},
            {"username": identifier},
        ]
    })

    if not user_doc or not verify_password(credentials.password, user_doc["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username/email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user_doc.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account has been disabled. Please contact an administrator.",
        )

    token_data = {
        "sub": str(user_doc["_id"]),
        "username": user_doc["username"],
        "email": user_doc["email"],
        "role": user_doc.get("role", "engineer"),
    }
    access_token = create_access_token(data=token_data)

    return Token(access_token=access_token, token_type="bearer")

@router.get("/me", response_model=UserResponse)
async def read_current_user_profile(current_user: UserResponse = Depends(get_current_user)):
    """
    Returns the currently authenticated user's profile.
    """
    return current_user
