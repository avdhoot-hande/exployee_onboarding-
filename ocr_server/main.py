"""
Standalone FastAPI RapidOCR Microservice for Production Employee Onboarding.

Runs completely outside Frappe/Gunicorn in its own Python environment and listens
on 127.0.0.1:8005. Exposes GET /health and POST /ocr.
"""

from __future__ import annotations

import os
import statistics
from contextlib import asynccontextmanager
from typing import Any

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from rapidocr_onnxruntime import RapidOCR

DEFAULT_THREADS = max(2, min(8, os.cpu_count() or 4))
OCR_THREADS = int(os.getenv("OCR_INTRA_OP_THREADS", str(DEFAULT_THREADS)))

_ocr_engine: RapidOCR | None = None


def build_ocr_engine() -> RapidOCR:
	"""Initializes RapidOCR with multi-core ONNX Runtime CPU thread configuration."""
	try:
		return RapidOCR(
			intra_op_num_threads=OCR_THREADS,
			inter_op_num_threads=1,
		)
	except TypeError:
		return RapidOCR()


@asynccontextmanager
async def lifespan(app: FastAPI):
	global _ocr_engine
	_ocr_engine = build_ocr_engine()
	yield
	_ocr_engine = None


app = FastAPI(
	title="Employee Onboarding Local OCR Service",
	version="1.0.0",
	lifespan=lifespan,
)


def sort_rapidocr_results(result: list[Any] | None, min_score: float = 0.40) -> tuple[str, list[str], float]:
	"""
	Sorts RapidOCR detections ([box, text, score]) into top-to-bottom, left-to-right
	reading order and computes mean confidence percentage.
	"""
	if not result:
		return "", [], 0.0

	items: list[dict[str, Any]] = []
	heights: list[float] = []

	for entry in result:
		if not isinstance(entry, (list, tuple)) or len(entry) < 3:
			continue
		box, text, score = entry[0], str(entry[1] or "").strip(), float(entry[2] or 0.0)
		if not text or score < min_score:
			continue
		xs = [float(pt[0]) for pt in box]
		ys = [float(pt[1]) for pt in box]
		ymin, ymax = min(ys), max(ys)
		heights.append(max(1.0, ymax - ymin))
		items.append({
			"text": text,
			"score": score,
			"xmin": min(xs),
			"yc": (ymin + ymax) / 2.0,
		})

	if not items:
		return "", [], 0.0

	line_tol = max(10.0, statistics.median(heights) * 0.55)
	items.sort(key=lambda it: it["yc"])

	grouped_lines: list[list[dict[str, Any]]] = []
	for item in items:
		if not grouped_lines or abs(item["yc"] - statistics.mean(x["yc"] for x in grouped_lines[-1])) > line_tol:
			grouped_lines.append([item])
		else:
			grouped_lines[-1].append(item)

	lines: list[str] = []
	for line in grouped_lines:
		line.sort(key=lambda it: it["xmin"])
		lines.append(" ".join(it["text"] for it in line))

	avg_conf = round(statistics.mean(it["score"] for it in items) * 100.0, 2)
	return "\n".join(lines), lines, avg_conf


@app.get("/health")
def health() -> dict[str, Any]:
	return {
		"status": "ok" if _ocr_engine is not None else "initializing",
		"engine": "rapidocr_onnxruntime",
		"intra_op_num_threads": OCR_THREADS,
	}


@app.post("/ocr")
async def ocr_extract(
	file: UploadFile = File(...),
	lang: str = Form("eng"),
) -> dict[str, Any]:
	if _ocr_engine is None:
		raise HTTPException(status_code=503, detail="OCR engine is not initialized yet.")

	raw_bytes = await file.read()
	if not raw_bytes:
		raise HTTPException(status_code=400, detail="Uploaded file is empty.")

	arr = np.frombuffer(raw_bytes, dtype=np.uint8)
	img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
	if img is None:
		raise HTTPException(status_code=400, detail="Could not decode uploaded image.")

	result, _elapse = _ocr_engine(img)
	text, lines, confidence = sort_rapidocr_results(result)

	return {
		"text": text,
		"lines": lines,
		"provider": "local_server",
		"confidence": confidence,
		"lang": lang,
	}
