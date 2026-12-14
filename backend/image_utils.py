import uuid
from io import BytesIO
from pathlib import Path
from PIL import Image,ImageOps

PROFILE_PIC_DIR=Path(__file__).resolve().parent / "media" / "profile_pics"

def process_profile_pic(content:bytes)->str:

    with Image.open(BytesIO(content)) as original:

        img=ImageOps.exif_transpose(original)

        img=ImageOps.fit(img,(300,300),method=Image.Resampling.LANCZOS)

        if img.mode in ("RGBA", "LA", "P"):
            img = img.convert("RGB")

        filename=f"{uuid.uuid4().hex}.jpg"
        filePath=PROFILE_PIC_DIR / filename

        PROFILE_PIC_DIR.mkdir(parents=True,exist_ok=True)

        img.save(filePath,"JPEG",quality=85,optimize=True)

        return filename
    
def delete_profile_image(filename:str|None)->None:

    if filename is None:
        return None
    
    filepath=PROFILE_PIC_DIR / Path(filename).name

    if filepath.exists():
        filepath.unlink()