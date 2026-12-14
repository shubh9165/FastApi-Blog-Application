from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import SecretStr


class Settings(BaseSettings):
    model_config=SettingsConfigDict(
        env_file=Path(__file__).resolve().parent / ".env",
        env_file_encoding="utf-8"
    )

    database_url:str
    secret_key:SecretStr
    algorithm:str='HS256'
    access_token_expire_minutes:int=30

    max_upload_size_byts:int=5*1024*1024
    posts_per_page:int=5

    reset_token_expire_minutes:int=60

    mail_server:str="localhost"
    mail_port:int=578
    mail_from:str="no_reply@gmail.com"
    mail_username:str=""
    mail_password:SecretStr=SecretStr("")
    mail_use_tls:bool=True

    frontend_url:str="http://localhost:5173"

setting=Settings()