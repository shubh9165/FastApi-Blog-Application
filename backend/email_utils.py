
from pathlib import Path
from jinja2 import Template
from email.message import EmailMessage
import aiosmtplib

from config import setting


async def send_email(
    to_email: str,
    plain_text: str,
    subject: str,
    html_content: str | None = None
):
    message = EmailMessage()
    message["From"] = setting.mail_from
    message["To"] = to_email
    message["Subject"] = subject

    message.set_content(plain_text)

    if html_content:
        message.add_alternative(html_content, subtype="html")

    try:
        print(f"Connecting to SMTP: {setting.mail_server}:{setting.mail_port}")

        response = await aiosmtplib.send(
            message,
            hostname=setting.mail_server,
            port=setting.mail_port,
            username=setting.mail_username,
            password=setting.mail_password.get_secret_value(),
            start_tls=setting.mail_use_tls,
        )

        print("EMAIL SENT SUCCESSFULLY")
        print("SMTP RESPONSE:", response)

    except Exception as e:
        print("EMAIL SENDING FAILED:", repr(e))
        raise


async def send_reset_password_email(
    to_email: str,
    token: str,
    username: str
) -> None:

    reset_url = f"{setting.frontend_url}/reset-password?token={token}"

    template_path = (
        Path(__file__).resolve().parent
        / "Templates"
        / "email"
        / "password_reset.html"
    )

    html_content = Template(
        template_path.read_text(encoding="utf-8")
    ).render(
        reset_url=reset_url,
        username=username,
        reset_token_expire_minutes=setting.reset_token_expire_minutes,
    )

    plain_text = f"""Hi {username},

You requested to reset your password.

Reset link:
{reset_url}

This link will expire in {setting.reset_token_expire_minutes} minutes.

If you didn't request this, ignore this email.

Best regards,
The FastAPI Blog Team
"""

    await send_email(
        to_email=to_email,
        plain_text=plain_text,
        subject="Reset Your Password - FastAPI Blog",
        html_content=html_content,
    )
