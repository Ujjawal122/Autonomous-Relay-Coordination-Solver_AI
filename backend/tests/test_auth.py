import jwt
from app.core.security import hash_password, verify_password, create_access_token, decode_access_token

def test_password_hashing():
    password = "SuperSecretPassword123"
    hashed = hash_password(password)
    assert hashed != password
    assert verify_password(password, hashed) is True
    assert verify_password("WrongPassword", hashed) is False

def test_jwt_generation_and_decode():
    data = {"sub": "user_12345", "username": "grid_admin", "role": "admin"}
    token = create_access_token(data)
    decoded = decode_access_token(token)
    assert decoded["sub"] == "user_12345"
    assert decoded["username"] == "grid_admin"
    assert decoded["role"] == "admin"
    assert "exp" in decoded

def test_jwt_invalid_token():
    try:
        decode_access_token("invalid.token.string")
        assert False, "Should have raised PyJWTError"
    except jwt.PyJWTError:
        pass
