from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

logger = logging.getLogger(__name__)


class DomainError(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        status: int = 400,
        errors: list[dict[str, Any]] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
        self.errors = errors or []
        self.headers = headers or {}


def _trace_id(request: Request) -> str:
    return getattr(request.state, "trace_id", "unknown")


def _problem(
    request: Request,
    status: int,
    title: str,
    detail: str,
    code: str,
    errors: list[dict[str, Any]] | None = None,
) -> JSONResponse:
    body = {
        "type": f"https://healthtrace.local/errors/{code.lower().replace('_', '-')}",
        "title": title,
        "status": status,
        "detail": detail,
        "instance": request.url.path,
        "code": code,
        "traceId": _trace_id(request),
        "errors": errors or [],
    }
    headers = {"X-Trace-Id": body["traceId"]}
    if status == 401:
        headers["WWW-Authenticate"] = "Bearer"
    return JSONResponse(status_code=status, content=body, headers=headers,
                        media_type="application/problem+json")


_TITLES = {
    400: "请求参数有误",
    401: "未登录或登录已过期",
    403: "没有访问权限",
    404: "资源不存在",
    409: "操作与当前状态冲突",
    413: "文件过大",
    415: "文件类型不支持",
    422: "数据校验未通过",
    423: "账号已锁定",
    429: "操作过于频繁",
    500: "服务器内部错误",
    503: "服务暂不可用",
    504: "处理超时",
}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(DomainError)
    async def domain_error_handler(request: Request, exc: DomainError) -> JSONResponse:
        response = _problem(
            request, exc.status, _TITLES.get(exc.status, "请求失败"),
            exc.message, exc.code, exc.errors,
        )
        if exc.headers:
            response.headers.update(exc.headers)
        return response

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        errors = []
        for item in exc.errors():
            loc = [str(part) for part in item.get("loc", []) if part not in ("body", "query")]
            errors.append({"field": ".".join(loc), "message": item.get("msg", "格式不正确")})
        return _problem(request, 400, _TITLES[400], "请检查填写内容。", "VALIDATION_ERROR", errors)

    @app.exception_handler(Exception)
    async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("unhandled error trace=%s", _trace_id(request), exc_info=exc)
        return _problem(request, 500, _TITLES[500], "服务器处理失败，请稍后重试。", "INTERNAL_ERROR")
