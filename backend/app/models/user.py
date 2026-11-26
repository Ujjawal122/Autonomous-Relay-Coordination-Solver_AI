from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field, EmailStr, ConfigDict

class UserRegister(BaseModel):
    email: EmailStr
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6, description="Plaintext password to be hashed")
    full_name: Optional[str] = None
    role: str = Field(default="engineer", description="Role: e.g. engineer, operator, admin")

class UserLogin(BaseModel):
    username_or_email: str
    password: str

class UserResponse(BaseModel):
    id: str
    email: EmailStr
    username: str
    full_name: Optional[str] = None
    role: str = "engineer"
    is_active: bool = True
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class UserInDB(BaseModel):
    email: EmailStr
    username: str
    hashed_password: str
    full_name: Optional[str] = None
    role: str = "engineer"
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class TokenPayload(BaseModel):
    sub: Optional[str] = None
    username: Optional[str] = None
    role: Optional[str] = None
    exp: Optional[int] = None
