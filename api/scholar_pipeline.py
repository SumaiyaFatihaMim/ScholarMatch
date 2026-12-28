"""Vercel Python Serverless Function for the ScholarMatch 4-step Scholar pipeline."""

from __future__ import annotations

import hmac
import json
import os
import sys
from http.server import BaseHTTPRequestHandler
from typing import Any

# Ensure repo root is importable when bundled as an isolated Vercel function.
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from python.scholar_pipeline import run_pipeline  # noqa: E402

MAX_BODY_BYTES = 64 * 1024


def _clamp_float(value: Any, default: float, low: float, high: float) -> float:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return max(low, min(high, float(value)))
    return default


def _clamp_int(value: Any, default: int, low: int, high: int) -> int:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return max(low, min(high, int(round(value))))
    return default


def _is_authorized(provided_secret: str) -> tuple[bool, int, str]:
    expected_secret = os.environ.get("INTERNAL_API_SECRET", "").strip()
    if not expected_secret:
        return False, 503, "INTERNAL_API_SECRET is not configured on the server."
    if not provided_secret or not hmac.compare_digest(
        provided_secret.encode("utf-8"),
        expected_secret.encode("utf-8"),
    ):
        return False, 401, "Unauthorized."
    return True, 200, ""


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, payload: dict[str, Any]) -> None:
        encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(encoded)

    def do_GET(self) -> None:
        self._send_json(405, {"error": "Method not allowed. Use POST."})

    def do_POST(self) -> None:
        ok, status, err_msg = _is_authorized((self.headers.get("x-internal-secret") or "").strip())
        if not ok:
            self._send_json(status, {"error": err_msg})
            return

        raw_length = self.headers.get("Content-Length") or "0"
        try:
            content_length = int(raw_length)
        except ValueError:
            self._send_json(400, {"error": "Invalid Content-Length header."})
            return

        if content_length <= 0:
            self._send_json(400, {"error": "Request body is required."})
            return
        if content_length > MAX_BODY_BYTES:
            self._send_json(413, {"error": "Request body is too large."})
            return

        try:
            raw_body = self.rfile.read(content_length)
            body = json.loads(raw_body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._send_json(400, {"error": "Request body must be valid JSON."})
            return

        if not isinstance(body, dict):
            self._send_json(400, {"error": "Invalid request payload."})
            return

        scholar_url = str(body.get("scholarUrl") or "").strip()
        if not scholar_url or len(scholar_url) > 500:
            self._send_json(400, {"error": "Enter a valid Google Scholar profile URL or ID."})
            return

        mode = "profile" if body.get("mode") == "profile" else "match"
        sort_mode = "peer" if body.get("sortMode") == "peer" else "highest"
        limit = _clamp_int(body.get("limit"), 12, 1, 15)
        per_tag = _clamp_int(body.get("perTag"), 25, 5, 30)
        sleep_min = _clamp_float(body.get("sleepMin"), 5.0, 0.0, 10.0)
        sleep_max = _clamp_float(body.get("sleepMax"), 8.0, sleep_min, 10.0)
        country = str(body.get("country") or "").strip()

        try:
            result = run_pipeline(
                scholar_url=scholar_url,
                mode=mode,
                sort_mode=sort_mode,
                limit=limit,
                per_tag=per_tag,
                sleep_min=sleep_min,
                sleep_max=sleep_max,
                country=country,
            )
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
            return
        except Exception as exc:
            self._send_json(502, {"error": str(exc)})
            return

        self._send_json(200, result)

    def log_message(self, format: str, *args: object) -> None:
        return
