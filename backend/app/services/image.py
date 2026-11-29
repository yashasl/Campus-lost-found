"""Secure local image upload handling powered by Pillow."""
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from ..config import settings

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_DIMENSION = 1600
Image.MAX_IMAGE_PIXELS = 30_000_000  # Guard against decompression bombs


def _upload_dir() -> Path:
    directory = Path(settings.upload_dir)
    directory.mkdir(parents=True, exist_ok=True)
    return directory


def save_item_image(upload: UploadFile) -> str:
    """Validate, re-encode and store an uploaded image. Returns a public URL path."""
    if upload.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image type. Please upload a JPG, PNG, WebP or GIF file.",
        )

    raw = upload.file.read(settings.max_upload_size_bytes + 1)
    if not raw:
        raise HTTPException(status_code=400, detail="The uploaded image is empty.")
    if len(raw) > settings.max_upload_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image is too large. Maximum size is {settings.max_upload_size_mb} MB.",
        )

    try:
        with Image.open(BytesIO(raw)) as probe:
            probe.verify()
        with Image.open(BytesIO(raw)) as image:
            image = ImageOps.exif_transpose(image)
            image = image.convert("RGB")
            image.thumbnail((MAX_DIMENSION, MAX_DIMENSION), Image.Resampling.LANCZOS)
            filename = f"{uuid4().hex}.webp"
            destination = _upload_dir() / filename
            image.save(destination, format="WEBP", quality=86, method=4)
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(status_code=400, detail="The file is not a valid image.")

    return f"/uploads/{filename}"


def delete_item_image(image_path: str | None) -> None:
    """Remove a stored upload. Never allows paths outside the upload directory."""
    if not image_path:
        return
    filename = Path(image_path).name
    if not filename or filename != image_path.split("/")[-1]:
        return
    candidate = (_upload_dir() / filename).resolve()
    upload_root = _upload_dir().resolve()
    if candidate.parent != upload_root:
        return
    try:
        candidate.unlink(missing_ok=True)
    except OSError:
        pass
