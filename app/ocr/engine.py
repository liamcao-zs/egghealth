from __future__ import annotations

import importlib.util
import io
import logging
import threading
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from PIL import Image, ImageOps

from app.ocr.blocks import OcrExtraction, TextBlock
from app.ocr.layout import classify
from app.ocr.validate import pdf_text_blocks, render_pdf_pages

logger = logging.getLogger(__name__)


class OcrUnavailable(RuntimeError):
    pass


class OcrEngine:
    """Process-local lazy PaddleOCR adapter. Failure is always catchable by callers."""

    def __init__(self) -> None:
        self._engine: Any | None = None
        self._lock = threading.Lock()
        self._version = "unavailable"
        self._load_error: str | None = None
        # PaddleOCR 3.x predictors are not thread-safe: concurrent use or even
        # reuse from different threads segfaults. FastAPI BackgroundTasks runs
        # jobs on arbitrary pool threads, so keep load+inference on one thread.
        self._runner = ThreadPoolExecutor(max_workers=1, thread_name_prefix="ocr-engine")

    def status(self) -> str:
        if self._engine is not None:
            return "ready"
        if importlib.util.find_spec("paddleocr") is None:
            return "unavailable"
        return "lazy"

    def _load(self):
        if self._engine is not None:
            return self._engine
        with self._lock:
            if self._engine is not None:
                return self._engine
            if importlib.util.find_spec("paddleocr") is None:
                self._load_error = "paddleocr is not installed"
                raise OcrUnavailable(
                    "识别服务暂不可用，可先手工录入。"
                )
            try:
                import paddleocr  # type: ignore

                try:
                    engine = paddleocr.PaddleOCR(
                        lang="ch", use_angle_cls=True, show_log=False
                    )
                except (TypeError, ValueError):
                    # PaddleOCR 3.x removed use_angle_cls/show_log and raises
                    # ValueError("Unknown argument: ..."), not TypeError.
                    # Its UVDoc unwarping model crashes (RuntimeError: std::exception)
                    # on flat scanned reports, so skip orientation/unwarping.
                    engine = paddleocr.PaddleOCR(
                        lang="ch",
                        use_doc_orientation_classify=False,
                        use_doc_unwarping=False,
                    )
                self._engine = engine
                self._version = f"paddleocr-{getattr(paddleocr, '__version__', 'unknown')}"
                logger.info("PaddleOCR loaded version=%s", self._version)
            except Exception as exc:
                self._load_error = str(exc)
                logger.warning("PaddleOCR load failed: %s", exc)
                raise OcrUnavailable(
                    "识别服务暂不可用，可先手工录入。"
                ) from exc
        return self._engine

    @staticmethod
    def _prepare_image(data: bytes) -> Any:
        image = Image.open(io.BytesIO(data))
        image = ImageOps.exif_transpose(image).convert("RGB")
        width, height = image.size
        short_side = min(width, height)
        if 0 < short_side < 1200:
            scale = 1600 / short_side
            image = image.resize(
                (min(10000, int(width * scale)), min(10000, int(height * scale))),
                Image.Resampling.LANCZOS,
            )
        try:
            import numpy as np  # type: ignore

            # PaddleOCR's numpy path expects BGR (same as OpenCV); the PIL
            # image is RGB. Passing RGB drops low-contrast header rows.
            return np.ascontiguousarray(np.array(image)[:, :, ::-1])
        except ImportError:
            return image

    @staticmethod
    def _walk_result(node: Any, page: int, blocks: list[TextBlock]) -> None:
        if node is None:
            return
        if isinstance(node, dict):
            texts = node.get("rec_texts") or node.get("texts")
            scores = node.get("rec_scores") or node.get("scores")
            boxes = node.get("rec_polys") or node.get("dt_polys") or node.get("boxes")
            if texts and scores and boxes:
                for text, score, box in zip(texts, scores, boxes):
                    blocks.append(
                        TextBlock(
                            text=str(text),
                            bbox=_box_to_tuple(box),
                            confidence=float(score),
                            page=page,
                        )
                    )
                return
            for value in node.values():
                OcrEngine._walk_result(value, page, blocks)
            return
        if hasattr(node, "json") and not isinstance(node, (list, tuple)):
            try:
                payload = node.json
                OcrEngine._walk_result(
                    payload.get("res", payload) if isinstance(payload, dict) else payload,
                    page,
                    blocks,
                )
                return
            except Exception:
                pass
        if hasattr(node, "rec_texts"):
            OcrEngine._walk_result(
                {
                    "rec_texts": getattr(node, "rec_texts", None),
                    "rec_scores": getattr(node, "rec_scores", None),
                    "rec_polys": getattr(node, "rec_polys", None),
                },
                page,
                blocks,
            )
            return
        if isinstance(node, (list, tuple)):
            if (
                len(node) == 2
                and isinstance(node[1], (list, tuple))
                and len(node[1]) == 2
                and isinstance(node[1][0], str)
            ):
                blocks.append(
                    TextBlock(
                        text=node[1][0],
                        bbox=_box_to_tuple(node[0]),
                        confidence=float(node[1][1]),
                        page=page,
                    )
                )
                return
            for child in node:
                OcrEngine._walk_result(child, page, blocks)

    def _ocr_numpy(self, image: Any, page: int) -> list[TextBlock]:
        engine = self._load()
        blocks: list[TextBlock] = []
        result = None
        # PaddleOCR 3.x deprecates .ocr(); prefer .predict() and fall back to
        # the 2.x call shape. A failed inference must degrade to the manual
        # entry path, not crash the job runner.
        if hasattr(engine, "predict"):
            try:
                result = engine.predict(image)
            except Exception as exc:  # pragma: no cover - engine dependent
                logger.warning("PaddleOCR predict failed: %s", exc)
                result = None
        if result is None and hasattr(engine, "ocr"):
            try:
                result = engine.ocr(image, cls=True)
            except TypeError:
                result = engine.ocr(image)
        self._walk_result(result, page, blocks)
        blocks.sort(
            key=lambda block: (
                block.bbox[1] if block.bbox else 0,
                block.bbox[0] if block.bbox else 0,
            )
        )
        return [block for block in blocks if block.text.strip()]

    def recognize_image(self, data: bytes, page: int = 1) -> list[TextBlock]:
        def _run() -> list[TextBlock]:
            return self._ocr_numpy(self._prepare_image(data), page)

        return self._runner.submit(_run).result()

    def extract(self, data: bytes, mime: str, page_count: int = 1) -> OcrExtraction:
        warnings: list[str] = []
        blocks: list[TextBlock] = []
        pages = page_count
        if mime == "application/pdf":
            text_blocks, text_warnings = pdf_text_blocks(data)
            warnings.extend(text_warnings)
            if text_blocks:
                blocks = text_blocks
            else:
                try:
                    images = render_pdf_pages(data)
                except Exception as exc:
                    if isinstance(exc, OcrUnavailable):
                        raise
                    raise OcrUnavailable(
                        "PDF 文本层不可提取，可上传图片或手工录入。"
                    ) from exc
                pages = len(images)
                for index, image_bytes in enumerate(images, start=1):
                    blocks.extend(self.recognize_image(image_bytes, page=index))
        else:
            blocks = self.recognize_image(data, page=1)
        layout, layout_confidence = classify(blocks)
        if not blocks:
            warnings.append("没有识别到文本，请换一张清晰图片或手工录入。")
        return OcrExtraction(
            layout_type=layout,
            layout_confidence=layout_confidence,
            page_count=pages,
            blocks=blocks,
            engine_version=self._version,
            warnings=warnings,
        )


def _box_to_tuple(box: Any) -> tuple[float, float, float, float] | None:
    try:
        if hasattr(box, "tolist"):
            box = box.tolist()
        if isinstance(box, (list, tuple)) and len(box) == 4 and isinstance(box[0], (int, float)):
            return (float(box[0]), float(box[1]), float(box[2]), float(box[3]))
        xs = [float(point[0]) for point in box]
        ys = [float(point[1]) for point in box]
        return (min(xs), min(ys), max(xs), max(ys))
    except Exception:
        return None


_ENGINE: OcrEngine | None = None
_ENGINE_LOCK = threading.Lock()


def get_ocr_engine() -> OcrEngine:
    global _ENGINE
    if _ENGINE is None:
        with _ENGINE_LOCK:
            if _ENGINE is None:
                _ENGINE = OcrEngine()
    return _ENGINE
