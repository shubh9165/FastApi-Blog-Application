from sqlalchemy.ext.asyncio import async_sessionmaker,AsyncSession,create_async_engine
from sqlalchemy.orm import DeclarativeBase

from config import setting


engine=create_async_engine(setting.database_url)

sessionlocal=async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False
)

class Base(DeclarativeBase):
    pass

async def get_db():
    async with sessionlocal() as session:
        yield session