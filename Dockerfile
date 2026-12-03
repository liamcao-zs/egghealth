# Docker Engine 29 asks for an fs.read entitlement when the remote
# docker/dockerfile:1 frontend is used; the builtin frontend is enough here.
FROM node:20-alpine AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.11-slim AS runtime
ARG INSTALL_OCR=false
# Optional Debian mirror host. Some networks cannot reach deb.debian.org from
# BuildKit even though normal containers can; pass e.g. mirrors.tuna.tsinghua.edu.cn.
ARG APT_MIRROR=deb.debian.org
# Optional PyPI index for slow/unreachable networks, e.g.
# https://pypi.tuna.tsinghua.edu.cn/simple
ARG PIP_INDEX_URL=
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HOME=/app \
    TZ=Asia/Shanghai
WORKDIR /app

RUN set -eu; \
    if [ -n "$APT_MIRROR" ] && [ "$APT_MIRROR" != "deb.debian.org" ]; then \
      for f in /etc/apt/sources.list /etc/apt/sources.list.d/*; do \
        [ -e "$f" ] && sed -i "s|deb.debian.org|$APT_MIRROR|g" "$f"; \
      done; \
    fi; \
    apt-get -o Acquire::Retries=5 update; \
    apt-get -o Acquire::Retries=5 install -y --no-install-recommends curl; \
    if [ "$INSTALL_OCR" = "true" ]; then \
      apt-get -o Acquire::Retries=5 install -y --no-install-recommends \
        libgl1 libglib2.0-0 libgomp1; \
    fi; \
    rm -rf /var/lib/apt/lists/*

COPY requirements.txt requirements-ocr.txt ./
RUN pip install --no-cache-dir ${PIP_INDEX_URL:+--index-url $PIP_INDEX_URL} -r requirements.txt \
    && if [ "$INSTALL_OCR" = "true" ]; then \
         pip install --no-cache-dir ${PIP_INDEX_URL:+--index-url $PIP_INDEX_URL} -r requirements-ocr.txt; \
       fi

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
