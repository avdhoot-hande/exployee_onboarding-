# Copyright (c) 2026, Avdhoot Hande and contributors
# For license information, please see license.txt

from __future__ import annotations

import os
import tempfile
from typing import Any

import cv2
import frappe
import numpy as np
import requests
from PIL import Image, ImageOps


DEFAULT_OCR_PROVIDER = "tesseract"
DEFAULT_OCR_SERVICE_URL = "http://127.0.0.1:8005/ocr"
DEFAULT_OCR_TIMEOUT = 30


class OCRProviderError(Exception):
	"""Raised when the configured OCR backend fails to process an image."""


def get_ocr_config() -> dict[str, Any]:
	"""
	Reads OCR backend settings from frappe.conf (site_config.json / common_site_config.json).
	Defaults to local Tesseract when unset.
	"""
	conf = getattr(frappe, "conf", None) or {}
	provider = str(conf.get("ocr_provider") or DEFAULT_OCR_PROVIDER).strip().lower()
	if provider not in ("tesseract", "local_server"):
		provider = DEFAULT_OCR_PROVIDER

	service_url = str(conf.get("ocr_service_url") or DEFAULT_OCR_SERVICE_URL).strip()
	try:
		timeout = float(conf.get("ocr_timeout") or DEFAULT_OCR_TIMEOUT)
	except (TypeError, ValueError):
		timeout = float(DEFAULT_OCR_TIMEOUT)

	return {
		"ocr_provider": provider,
		"ocr_service_url": service_url,
		"ocr_timeout": max(1.0, timeout),
	}


def _safe_log_error(title: str, message: str) -> None:
	"""Logs to Frappe Error Log when DB is available, falling back to frappe.logger."""
	try:
		if getattr(frappe, "db", None):
			frappe.log_error(title=title, message=message)
			return
	except Exception:
		pass
	try:
		frappe.logger("employee_onboarding.ocr").error(f"{title}: {message}")
	except Exception:
		pass


class BaseOCRProvider:
	name: str = "base"

	def extract_text(self, image_path: str, lang: str = "eng", **kwargs) -> dict[str, Any]:
		raise NotImplementedError


class TesseractProvider(BaseOCRProvider):
	"""Local Tesseract OCR backend using pytesseract."""

	name = "tesseract"

	def extract_text(
		self,
		image_path: str,
		lang: str = "eng",
		psm: int = 6,
		include_confidence: bool = True,
		**kwargs,
	) -> dict[str, Any]:
		import pytesseract

		config = kwargs.get("config") or f"--psm {int(psm)}"
		with Image.open(image_path) as pil_img:
			img = ImageOps.exif_transpose(pil_img)
			if img.mode not in ("RGB", "L"):
				img = img.convert("RGB")
			raw_text = pytesseract.image_to_string(img, config=config, lang=lang).strip()

			confidence = 0.0
			if include_confidence and raw_text:
				try:
					data = pytesseract.image_to_data(
						img,
						config=config,
						lang=lang,
						output_type=pytesseract.Output.DICT,
					)
					confs = [float(c) for c in data.get("conf", []) if str(c).lstrip("-").isdigit() and float(c) >= 0]
					if confs:
						confidence = round(sum(confs) / len(confs), 2)
				except Exception:
					confidence = 0.0

		lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
		return {
			"text": raw_text,
			"lines": lines,
			"provider": self.name,
			"confidence": confidence,
		}


class LocalServerOCRProvider(BaseOCRProvider):
	"""Production OCR backend that delegates inference to a local FastAPI RapidOCR server."""

	name = "local_server"

	def __init__(self, service_url: str | None = None, timeout: float | None = None):
		cfg = get_ocr_config()
		self.service_url = service_url or cfg["ocr_service_url"]
		self.timeout = float(timeout if timeout is not None else cfg["ocr_timeout"])

	def extract_text(self, image_path: str, lang: str = "eng", **kwargs) -> dict[str, Any]:
		filename = os.path.basename(image_path) or "document.png"
		try:
			with open(image_path, "rb") as fh:
				resp = requests.post(
					self.service_url,
					files={"file": (filename, fh, "application/octet-stream")},
					data={"lang": lang},
					timeout=self.timeout,
				)
			resp.raise_for_status()
			payload = resp.json()
		except requests.RequestException as exc:
			_safe_log_error(
				"Local OCR Service Connection Error",
				f"URL={self.service_url}, error={exc}\n{frappe.get_traceback()}",
			)
			raise OCRProviderError(f"Local OCR service request failed: {exc}") from exc
		except ValueError as exc:
			_safe_log_error(
				"Local OCR Service Invalid JSON",
				f"URL={self.service_url}, error={exc}\n{frappe.get_traceback()}",
			)
			raise OCRProviderError(f"Invalid JSON from local OCR service: {exc}") from exc

		text = str(payload.get("text") or "").strip()
		lines = payload.get("lines")
		if not isinstance(lines, list):
			lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
		try:
			confidence = round(float(payload.get("confidence") or 0.0), 2)
		except (TypeError, ValueError):
			confidence = 0.0

		return {
			"text": text,
			"lines": lines,
			"provider": self.name,
			"confidence": confidence,
		}


def get_ocr_provider() -> BaseOCRProvider:
	"""Returns the active OCR provider instance based on frappe.conf."""
	cfg = get_ocr_config()
	if cfg["ocr_provider"] == "local_server":
		return LocalServerOCRProvider(
			service_url=cfg["ocr_service_url"],
			timeout=cfg["ocr_timeout"],
		)
	return TesseractProvider()


def extract_text(image_path: str, lang: str = "eng", **kwargs) -> dict[str, Any]:
	"""
	Unified OCR entry point returning:
	{"text": str, "lines": list, "provider": str, "confidence": float}
	"""
	provider = get_ocr_provider()
	return provider.extract_text(image_path, lang=lang, **kwargs)


def extract_text_from_array(img_np: np.ndarray, lang: str = "eng", **kwargs) -> dict[str, Any]:
	"""
	Writes an in-memory OpenCV/NumPy image to a temporary PNG and routes through extract_text().
	"""
	if img_np is None or getattr(img_np, "size", 0) == 0:
		provider_name = get_ocr_config()["ocr_provider"]
		return {"text": "", "lines": [], "provider": provider_name, "confidence": 0.0}

	# Convert RGB numpy array (PIL/decode convention) to BGR for cv2.imencode/imwrite
	encode_img = cv2.cvtColor(img_np, cv2.COLOR_RGB2BGR) if len(img_np.shape) == 3 else img_np

	tmp_path = None
	try:
		with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
			tmp_path = tmp.name
		cv2.imwrite(tmp_path, encode_img)
		return extract_text(tmp_path, lang=lang, **kwargs)
	finally:
		if tmp_path and os.path.exists(tmp_path):
			try:
				os.remove(tmp_path)
			except OSError:
				pass
