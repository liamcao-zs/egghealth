# syntax=docker/dockerfile:1
FROM node:20-alpine AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.11-slim AS runtime
ARG INSTALL_OCR=false
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HOME=/app \
    TZ=Asia/Shanghai
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 libglib2.0-0 libgomp1 curl && rm -rf /var/lib/apt/lists/*

COPY requirements.txt requirements-ocr.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && if [ "$INSTALL_OCR" = "true" ]; then pip install --no-cache-dir -r requirements-ocr.txt; fi

# Bake the OCR models into the image so a demo machine can run offline.
RUN if [ "$INSTALL_OCR" = "true" ]; then \
      python -c "from paddleocr import PaddleOCR; PaddleOCR(lang='ch')"; \
    fi

COPY app ./app
COPY --from=web /web/dist ./frontend/dist

RUN useradd --create-home --uid 10001 app \
    && mkdir -p /app/data/uploads \
    && chown -R app:app /app/data \
    && chmod -R a+rX /app
USER app
EXPOSE 8080
HEALTHCHECK --interval=20s --timeout=5s --start-period=40s --retries=10 \
  CMD curl -fsS http://localhost:8080/api/v1/health || exit 1
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "1"]
