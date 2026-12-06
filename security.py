"""Application JWT authentication, password hashing, and role checks."""
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import os
import jwt
from config import get_settings
from models import User

class APIError(Exception):
    def __init__(self, status: int, detail: str):
        self.status = status
        self.detail = detail
        super().__init__(detail)

def hash_password(password: str) -> str:
    salt = os.urandom(16)
    iterations = 260_000
    digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, iterations)
    return f'pbkdf2_sha256${iterations}${salt.hex()}${digest.hex()}'

def verify_password(password: str, stored: str) -> bool:
    try:
        method, iters, salt, expected = stored.split('$')
        if method != 'pbkdf2_sha256':
            return False
        digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), bytes.fromhex(salt), int(iters))
        return hmac.compare_digest(digest, bytes.fromhex(expected))
    except (ValueError, TypeError):
        return False

def issue_token(user: User) -> str:
    s = get_settings()
    expires = datetime.now(timezone.utc) + timedelta(minutes=s.token_expire_minutes)
    return jwt.encode({'sub': str(user.id), 'institution_id': user.institution_id, 'role': user.role, 'exp': expires}, s.jwt_secret, algorithm=s.jwt_algorithm)

def authenticate(db, authorization: str) -> User:
    if not authorization.startswith('Bearer '):
        raise APIError(401, 'Please sign in')
    token = authorization[7:].strip()
    try:
        s = get_settings()
        payload = jwt.decode(token, s.jwt_secret, algorithms=[s.jwt_algorithm])
        user = db.get(User, int(payload['sub']))
    except (jwt.PyJWTError, ValueError, TypeError, KeyError):
        raise APIError(401, 'Invalid or expired session')
    if not user or payload.get('institution_id') != user.institution_id or payload.get('role') != user.role:
        raise APIError(401, 'Account not found or permission changed')
    return user

def require_admin(user: User):
    if user.role != 'admin':
        raise APIError(403, 'Administrator access required')
    return user
