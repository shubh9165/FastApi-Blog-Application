from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status,UploadFile,Query,BackgroundTasks
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

import models
from database import get_db
from schemas import PostResponse, UserCreate,UserPublic,UserPrivate, UserUpdate,token,PaginatedPostsResponse,ForgotPasswordRequest,ChangePasswordRequest,ResetPasswordRequest
from sqlalchemy import func
from sqlalchemy import delete as sql_delete
from datetime import UTC,timedelta,datetime
import jwt
from auth import verfiy_access_token,verfiy_password,hash_password,create_access_token,oauth2_schema,CurrentUser,create_reset_tokens,hash_reset_token
from fastapi.security import OAuth2PasswordRequestForm
from config import setting

from image_utils import process_profile_pic,delete_profile_image
from starlette.concurrency import run_in_threadpool
from PIL import Image, UnidentifiedImageError
from config import setting
from email_utils import send_reset_password_email


router=APIRouter()

@router.post('',response_model=UserPrivate,status_code=status.HTTP_201_CREATED)
async def create_user(user:UserCreate,db:Annotated[AsyncSession,Depends(get_db)]):
    result=await db.execute(
        select(models.User).where(func.lower(models.User.username)==user.username.lower())
    )
    existing_user=result.scalars().first()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="user already exist"
        )
    
    result=await db.execute(
        select(models.User).where(func.lower(models.User.gmail)==user.gmail.lower())
    )
    existing_gmail=result.scalars().first()

    if existing_gmail:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Gmail already exist"
        )

    new_user=models.User(
        username=user.username,
        gmail=user.gmail.lower(),
        password_hash=hash_password(user.password) 
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)
    return new_user

@router.post("/token",response_model=token)
async def login_for_access_token(form_data:Annotated[OAuth2PasswordRequestForm,Depends()],
                                 db:Annotated[AsyncSession,Depends(get_db)]):
    result=await db.execute(
        select(models.User).where(func.lower(models.User.gmail)==form_data.username.lower())
    )

    user=result.scalars().first()

    if not user or not verfiy_password(form_data.password,user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="UserName and password are wrong",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token_expires=timedelta(minutes=setting.access_token_expire_minutes)
    access_token=create_access_token(
        data={"sub":str(user.id)},
        expires_time=access_token_expires
    )

    return token(access_token=access_token,token_type="bearer")


@router.get('/me',response_model=UserPrivate)
async def get_current_user(currentUser:CurrentUser):
    
    return currentUser


@router.post('/forgot-password',status_code=status.HTTP_202_ACCEPTED)
async def forgot_password(db:Annotated[AsyncSession,Depends(get_db)],background_task:BackgroundTasks,request_data:ForgotPasswordRequest):
     result=await db.execute(
          select(models.User).where(func.lower(models.User.gmail)==request_data.gmail.lower())
     )

     user=result.scalars().first()

     if user:

          await db.execute(
               sql_delete(models.PasswordResetToken).
               where(models.PasswordResetToken.user_id==user.id)
          )

          token=create_reset_tokens()
          token_hash=hash_reset_token(token)
          token_expire=datetime.now(UTC)+timedelta(
               minutes=setting.reset_token_expire_minutes
          )

          new_reset_token=models.PasswordResetToken(
               user_id=user.id,
               token_hash=token_hash,
               expire_at=token_expire
          )

          db.add(new_reset_token)
          await db.commit()

          background_task.add_task(
               send_reset_password_email,
               to_email=user.gmail,
               username=user.username,
               token=token
          )
     return{
          "message": "If an account exists with this email, you will receive password reset instructions."
     }

          

@router.post('/reset-password',status_code=status.HTTP_200_OK)
async def reset_password(db:Annotated[AsyncSession,Depends(get_db)],request_data:ResetPasswordRequest):

    token_hash=hash_reset_token(request_data.token)

    result=await db.execute(
         select(models.PasswordResetToken).
         where(models.PasswordResetToken.token_hash==token_hash)
    )

    reset_password_token=result.scalars().first()

    if not reset_password_token:
         raise HTTPException(
              status_code=status.HTTP_400_BAD_REQUEST,
              detail="Invaid and expire token"
         )

    expires_at = reset_password_token.expire_at
    if expires_at.tzinfo is None:
         expires_at = expires_at.replace(tzinfo=UTC)
    if expires_at < datetime.now(UTC):
         raise HTTPException(
              status_code=status.HTTP_400_BAD_REQUEST,
              detail="Invalid or expired reset token"
         )

    result=await db.execute(
         select(models.User).
         where(models.User.id==reset_password_token.user_id)
    )

    user=result.scalars().first()

    if not user:
        raise HTTPException(
              status_code=status.HTTP_400_BAD_REQUEST,
              detail="Invalid or expire Token"
        )

    user.password_hash=hash_password(request_data.new_password)

    await db.execute(
         sql_delete(models.PasswordResetToken).
         where(models.PasswordResetToken.user_id==user.id)
    )

    await db.commit()

    return{
         "message":"Password Reset Successfully,Now you can log in with new password"
    }


@router.patch('/me/password',status_code=status.HTTP_200_OK)
async def ChangePassword(request_data:ChangePasswordRequest,db:Annotated[AsyncSession,Depends(get_db)],current_user:CurrentUser):

    if not verfiy_password(request_data.current_password,current_user.password_hash):
          raise HTTPException(
               status_code=status.HTTP_400_BAD_REQUEST,
               detail="Wrong Current password"
          )
    current_user.password_hash=hash_password(request_data.new_password)

    await db.execute(
         sql_delete(models.PasswordResetToken).
         where(models.PasswordResetToken.user_id==current_user.id)
    )

    await db.commit()

    return{
         "message":"Password Reset SuccessFully"
    }

    


@router.get('/{user_id}',response_model=UserPublic)
async def get_user(user_id:int,db:Annotated[AsyncSession,Depends(get_db)]):
    result=await db.execute(
        select(models.User).where(models.User.id==user_id)
    )
    user=result.scalars().first()

    if user:
        return user
    
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,detail="User Not found")



@router.get("/{user_id}/posts", response_model=PaginatedPostsResponse)
async def get_user_posts(
    user_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = setting.posts_per_page,
):
    result = await db.execute(select(models.User).where(models.User.id == user_id))
    user = result.scalars().first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    count_result = await db.execute(
        select(func.count())
        .select_from(models.Post)
        .where(models.Post.user_id == user_id),
    )
    
    total = count_result.scalar() or 0

    result = await db.execute(
        select(models.Post)
        .options(selectinload(models.Post.author))
        .where(models.Post.user_id == user_id)
        .order_by(models.Post.date_posted.desc())
        .offset(skip)
        .limit(limit),
    )
    posts = result.scalars().all()

    has_more = skip + len(posts) < total

    return PaginatedPostsResponse(
        posts=[PostResponse.model_validate(post) for post in posts],
        total=total,
        skip=skip,
        limit=limit,
        has_more=has_more,
    )



@router.patch('/{user_id}',response_model=UserPrivate)
async def update_user(user_id:int,user_data:UserUpdate,currentUser:CurrentUser,db:Annotated[AsyncSession,Depends(get_db)]):
    result=await db.execute(
        select(models.User).where(models.User.id==user_id)
    )

    user=result.scalars().first()

    if user_id != currentUser.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not Authorized for update this post"
        )

    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,
                            detail="User not found")
    if user_data.username is not None and user_data.username.lower() != user.username.lower():
            result =await db.execute(
                select(models.User).where(func.lower(models.User.username) == user_data.username.lower())
            )
            existing_user = result.scalars().first()
            if existing_user:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Username already exists",
            )

    if user_data.gmail is not None and user_data.gmail.lower() != user.gmail.lower():
        result = await db.execute(
            select(models.User).where(func.lower(models.User.gmail) == user_data.gmail.lower())
        )
        existing_email = result.scalars().first()
        if existing_email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered",
            )
    if user_data.username is not None:
        user.username = user_data.username
    if user_data.gmail is not None:
        user.gmail = user_data.gmail.lower()

    await db.commit()
    await db.refresh(user)
    return user

@router.delete('/{user_id}',status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(user_id:int,currentUser:CurrentUser,db:Annotated[AsyncSession,Depends(get_db)]):

    if user_id != currentUser.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not Authorized for update this post"
        )
    
    result=await db.execute(
        select(models.User).where(models.User.id==user_id)
    )

    user=result.scalars().first()

    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,
                            detail="User not found")
    
    await db.delete(user)
    await db.commit()


@router.patch('/{user_id}/picture',response_model=UserPrivate)
async def update_user_profile(user_id:int,
                              file:UploadFile,
                              db:Annotated[AsyncSession,Depends(get_db)],
                              currentUser:CurrentUser):
    
    if currentUser.id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not Autharized to update this profile picture"
        )
    
    content=await file.read(setting.max_upload_size_byts + 1)

    if len(content)>setting.max_upload_size_byts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File to large,Maximum size is {setting.max_upload_size_byts}"
        )
    
    try:

        new_filename=await run_in_threadpool(process_profile_pic,content)
    
    except (UnidentifiedImageError, Image.DecompressionBombError) as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image file. Please upload a valid image (JPEG, PNG, GIF, WebP).",
        ) from err


    old_filename=currentUser.image_file

    currentUser.image_file=new_filename
    await db.commit()
    await db.refresh(currentUser)

    if old_filename:
        delete_profile_image(old_filename)

    return currentUser

@router.delete('/{user_id}/picture',response_model=UserPrivate)
async def delete_user_profile(user_id:int,
                              currentUser:CurrentUser,
                              db:Annotated[AsyncSession,Depends(get_db)]):
    
        if currentUser.id != user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not Autharized to update this profile picture"
            )
        
        old_filename=currentUser.image_file

        if old_filename is None:
             raise HTTPException(
                  status_code=status.HTTP_400_BAD_REQUEST,
                  detail="No profile pic for delete"
             )

        currentUser.image_file=None

        await db.commit()
        await db.refresh(currentUser)

        delete_profile_image(old_filename)

        return currentUser
        

