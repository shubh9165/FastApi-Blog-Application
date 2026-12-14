from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status,Query
from sqlalchemy import select,func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

import models
from database import get_db
from schemas import PostCreate, PostResponse, PostUpdate,PaginatedPostsResponse
from auth import CurrentUser

router=APIRouter()

@router.get("",response_model=PaginatedPostsResponse)
async def get_posts(db:Annotated[AsyncSession,Depends(get_db)],
                    skip:Annotated[int,Query(ge=0)]=0,
                    limit:Annotated[int,Query(ge=1,le=100)]=10):

    result=await db.execute(
        select(func.count()).select_from(models.Post)
    )

    total=result.scalar() or 0

    result=await db.execute(
        select(models.Post).
        options(selectinload(models.Post.author)).
        order_by(models.Post.date_posted.desc()).
        offset(skip).
        limit(limit)
    )


    posts=result.scalars().all()

    has_moree=skip+len(posts)<total

    return PaginatedPostsResponse(
        posts=[PostResponse.model_validate(post) for post in posts],
        skip=skip,
        limit=limit,
        total=total,
        has_more=has_moree
    )


@router.post("",status_code=status.HTTP_201_CREATED,response_model=PostResponse)
async def create_post(post:PostCreate,currentUser:CurrentUser,db:Annotated[AsyncSession,Depends(get_db)]):
    new_post=models.Post(
        title=post.title,
        content=post.content,
        user_id=currentUser.id
    )

    db.add(new_post)
    await db.commit()
    await db.refresh(new_post, attribute_names=["author"])

    return new_post

@router.get("/{post_id}",response_model=PostResponse)
async def get_post(post_id:int,db:Annotated[AsyncSession,Depends(get_db)]):
    result=await db.execute(select(models.Post).options(selectinload(models.Post.author)).where(models.Post.id==post_id))
    post=result.scalars().first()
    
    if post:
        return post
    raise HTTPException(detail="user not found",status_code=status.HTTP_404_NOT_FOUND)


@router.patch('/{post_id}',response_model=PostResponse)
async def update_posts_partial(post_id:int,post_data:PostUpdate,currentUser:CurrentUser,db:Annotated[AsyncSession,Depends(get_db)]):
    result=await db.execute(
        select(models.Post).options(selectinload(models.Post.author)).where(models.Post.id==post_id)
    )
    post=result.scalars().first()

    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,
                            detail="Post Not found")
    
    if post.user_id != currentUser.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not Authorized for update this post"
        )
    
    updated_post=post_data.model_dump(exclude_unset=True)

    for key ,value in updated_post.items():
        setattr(post,key,value)



    await db.commit()
    await db.refresh(post, attribute_names=["author"])
    return post


@router.delete('/{post_id}',status_code=status.HTTP_204_NO_CONTENT)
async def delete_post(post_id:int,currentUser:CurrentUser,db:Annotated[AsyncSession,Depends(get_db)]):
    result=await db.execute(
        select(models.Post).options(selectinload(models.Post.author)).where(models.Post.id==post_id)
    )
    post=result.scalars().first()

    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,
                            detail="Post Not found")
    if post.user_id != currentUser.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not Authorized for update this post"
        )

    
    await db.delete(post)
    await db.commit()


@router.put('/{post_id}',response_model=PostResponse)
async def update_posts_full(post_id:int,post_data:PostCreate,currentUser:CurrentUser,db:Annotated[AsyncSession,Depends(get_db)]):
    result=await db.execute(
        select(models.Post).options(selectinload(models.Post.author)).where(models.Post.id==post_id)
    )
    post=result.scalars().first()

    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,
                            detail="Post Not found")
    
    if post.user_id != currentUser.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not Authorized for update this post"
        )
        
    post.title=post_data.title
    post.content=post_data.content

    await db.commit()
    await db.refresh(post, attribute_names=["author"])
    return post