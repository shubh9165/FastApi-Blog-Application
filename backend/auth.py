import jwt
import hashlib
import secrets
from config import setting
from fastapi.security import OAuth2PasswordBearer
from pwdlib import PasswordHash
from datetime import UTC,datetime,timedelta

import models
from database import get_db
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Annotated
from fastapi import Depends,HTTPException,status
from sqlalchemy import select


password_hash=PasswordHash.recommended()

oauth2_schema=OAuth2PasswordBearer(tokenUrl="api/users/token")

def hash_password(password:str)->str:
    return password_hash.hash(password)

def verfiy_password(plain_password:str,hash_password:str)->bool:
    return password_hash.verify(plain_password,hash_password)

def create_reset_tokens()->str:
    return secrets.token_urlsafe(32)

#we can use argon for hashing which we used in password hash but we make it simple beause it's just a token we don't want much secutrity which provide by the aorgon that's why we using haslib.sha256
def hash_reset_token(token:str)->str:
    return hashlib.sha256(token.encode()).hexdigest()

def create_access_token(data:dict,expires_time:timedelta|None=None)->str:
    to_encoded=data.copy()

    if expires_time:
        expire=datetime.now(UTC)+expires_time
    else:
        expire=datetime.now(UTC)+timedelta(
            minutes=setting.access_token_expire_minutes
        )

    to_encoded.update({"exp":expire})

    encoded_jwt=jwt.encode(
        to_encoded,
        setting.secret_key.get_secret_value(),
        algorithm=setting.algorithm,
    )

    return encoded_jwt

def verfiy_access_token(token:str)->str|None:
    try:    
        payload=jwt.decode(
            token,
            setting.secret_key.get_secret_value(),
            algorithms=[setting.algorithm],
            options={"require":["exp","sub"]}
        )

    except jwt.InvalidTokenError:
        return None
    else:
        return payload.get("sub")
    


async def get_current_user(token:Annotated[str,Depends(oauth2_schema)],db:Annotated[AsyncSession,Depends(get_db)]):

    user_id=verfiy_access_token(token)
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    try:
        user_id_int=int(user_id)
    except(TypeError,ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate":"Bearer"}
        )

    result=await db.execute(
        select(models.User).where(models.User.id==user_id_int)
    )

    user=result.scalars().first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    return user


CurrentUser=Annotated[models.User,Depends(get_current_user)]

