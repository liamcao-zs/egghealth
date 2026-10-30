from __future__ import annotations

import io
from dataclasses import dataclass, field

from PIL import Image
from pypdf import PdfReader

from app.core.config import get_settings
from app.core.errors import DomainError

JPEG_MAGIC = b"\xff\xd8\xff"
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
PDF_MAGIC = b"%PDF-"


@dataclass
class UploadValidation:
    mime: str
    suffix: str
    page_count: int
    width: int | None = None
    height: int | None = None
    warnings: list[str] = field(default_factory=list)


def validate_upload(data: bytes) -> UploadValidation:
    settings = get_settings()
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise DomainError(
            "FILE_TOO_LARGE",
            f"文件不能超过 {settings.max_upload_mb}MB。请压缩后重试。",
            413,
        )
    if data.startswith(JPEG_MAGIC):
        mime, suffix = "image/jpeg", ".jpg"
    elif data.startswith(PNG_MAGIC):
        mime, suffix = "image/png", ".png"
    elif data.startswith(PDF_MAGIC):
        mime, suffix = "application/pdf", ".pdf"
    else:
        raise DomainError(
            "FILE_TYPE_UNSUPPORTED", "仅支持 JPG、PNG 或 PDF 文件。", 415
        )

    if mime == "application/pdf":
        try:
            reader = PdfReader(io.BytesIO(data))
            if reader.is_encrypted:
                raise DomainError(
                    "PDF_ENCRYPTED", "PDF 受密码保护，无法读取。请截图或手工录入。", 422
                )
            page_count = len(reader.pages)
        except DomainError:
            raise
        except Exception as exc:
            raise DomainError("FILE_INVALID", "PDF 无法读取，请换一份文件。", 422) from exc
        if page_count > settings.ocr_max_pages:
            raise DomainError(
                "PDF_TOO_MANY_PAGES",
                f"PDF 不能超过 {settings.ocr_max_pages} 页。",
                422,
            )
        return UploadValidation(mime=mime, suffix=suffix, page_count=page_count)

    try:
        image = Image.open(io.BytesIO(data))
        image.verify()
        image = Image.open(io.BytesIO(data))
        width, height = image.size
    except Exception as exc:
        raise DomainError("FILE_INVALID", "图片无法读取，请换一张清晰图片。", 422) from exc
    if width > 10000 or height > 10000:
        raise DomainError("IMAGE_TOO_LARGE", "图片尺寸不能超过 10000×10000。", 422)
    warnings = []
    if width < 600 or height < 600:
        warnings.append("图片分辨率较低，识别结果可能需要重点校对。")
    return UploadValidation(
        mime=mime,
        suffix=suffix,
        page_count=1,
        width=width,
        height=height,
        warnings=warnings,
    )


def pdf_text_blocks(data: bytes) -> tuple[list, list[str]]:
    """Return (blocks, warnings); empty blocks means no usable text layer."""
    from app.ocr.blocks import TextBlock

    reader = PdfReader(io.BytesIO(data))
    blocks: list[TextBlock] = []
    warnings: list[str] = []
    for page_no, page in enumerate(reader.pages, start=1):
        try:
            text = page.extract_text() or ""
        except Exception:
            text = ""
        if len(text.strip()) < 50:
            return [], warnings
        for line in text.splitlines():
            line = line.strip()
            if len(line) >= 4:
                blocks.append(
                    TextBlock(text=line, bbox=None, confidence=0.99, page=page_no)
                )
    if not blocks:
        warnings.append("PDF 文本层为空，已尝试按扫描件识别。")
    return blocks, warnings


def render_pdf_pages(data: bytes) -> list[bytes]:
    try:
        import fitz  # type: ignore
    except ImportError as exc:
        raise DomainError(
            "OCR_UNAVAILABLE",
            "PDF 文本层不可提取，且当前环境未安装页面渲染组件。请上传图片或手工录入。",
            503,
        ) from exc
    document = fitz.open(stream=data, filetype="pdf")
    images = []
    for page in document:
        pixmap = page.get_pixmap(dpi=220)
        images.append(pixmap.tobytes("png"))
    return images
