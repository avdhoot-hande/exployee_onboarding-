# Copyright (c) 2026, Avdhoot Hande and contributors
# For license information, please see license.txt

import os
import unittest
from unittest.mock import MagicMock, patch

import numpy as np
import requests

import frappe
from employee_onboarding.api.ocr import evaluate_pan_extraction, run_multi_rotation_ocr
from employee_onboarding.services import ocr_provider


SAMPLE_PAN = "/home/vistaralap/frappe/frappe-bench/sites/onboarding.local/private/files/pan.jpeg"


class TestOCRProvider(unittest.TestCase):
	def test_default_config_is_tesseract(self):
		with patch.object(frappe, "conf", {}, create=True):
			cfg = ocr_provider.get_ocr_config()
			self.assertEqual(cfg["ocr_provider"], "tesseract")
			self.assertEqual(cfg["ocr_service_url"], "http://127.0.0.1:8005/ocr")
			self.assertEqual(cfg["ocr_timeout"], 30.0)
			self.assertIsInstance(ocr_provider.get_ocr_provider(), ocr_provider.TesseractProvider)

	def test_local_server_config_selection(self):
		conf = {
			"ocr_provider": "local_server",
			"ocr_service_url": "http://127.0.0.1:8005/ocr",
			"ocr_timeout": 15,
		}
		with patch.object(frappe, "conf", conf, create=True):
			cfg = ocr_provider.get_ocr_config()
			self.assertEqual(cfg["ocr_provider"], "local_server")
			self.assertEqual(cfg["ocr_timeout"], 15.0)
			provider = ocr_provider.get_ocr_provider()
			self.assertIsInstance(provider, ocr_provider.LocalServerOCRProvider)

	def test_tesseract_provider_extract_text_and_downstream_pan(self):
		if not os.path.exists(SAMPLE_PAN):
			self.skipTest("Sample PAN image not present")

		with patch.object(frappe, "conf", {"ocr_provider": "tesseract"}, create=True):
			res = ocr_provider.extract_text(SAMPLE_PAN, lang="eng")
			self.assertEqual(res["provider"], "tesseract")
			self.assertIsInstance(res["text"], str)
			self.assertIsInstance(res["lines"], list)
			self.assertIsInstance(res["confidence"], float)
			self.assertTrue(len(res["text"]) > 0)

	def test_local_server_provider_http_dispatch_and_pipeline(self):
		mock_resp = MagicMock()
		mock_resp.raise_for_status.return_value = None
		mock_resp.json.return_value = {
			"text": "INCOME TAX DEPARTMENT\nGOVT. OF INDIA\nBSYPH2043H\nName\nAVDHOOT SUDHIR HANDE\nFather's Name\nSUDHIR VASANT HANDE\nDate of Birth\n03/03/2005",
			"lines": [
				"INCOME TAX DEPARTMENT",
				"GOVT. OF INDIA",
				"BSYPH2043H",
				"Name",
				"AVDHOOT SUDHIR HANDE",
				"Father's Name",
				"SUDHIR VASANT HANDE",
				"Date of Birth",
				"03/03/2005",
			],
			"provider": "local_server",
			"confidence": 94.5,
		}

		conf = {
			"ocr_provider": "local_server",
			"ocr_service_url": "http://127.0.0.1:8005/ocr",
			"ocr_timeout": 12,
		}
		img_arr = np.zeros((600, 900, 3), dtype=np.uint8)

		with patch.object(frappe, "conf", conf, create=True), patch(
			"employee_onboarding.services.ocr_provider.requests.post", return_value=mock_resp
		) as mock_post:
			raw_text, conf_score = run_multi_rotation_ocr(img_arr, doc_type="PAN", lang="eng")

			mock_post.assert_called_once()
			_, kwargs = mock_post.call_args
			self.assertEqual(kwargs["timeout"], 12.0)
			self.assertEqual(conf_score, 94.5)

			ok, fields, _ = evaluate_pan_extraction(raw_text)
			self.assertTrue(ok)
			self.assertEqual(fields.get("pan_id"), "BSYPH2043H")
			self.assertEqual(fields.get("name"), "AVDHOOT SUDHIR HANDE")
			self.assertEqual(fields.get("dob"), "03/03/2005")

	def test_local_server_provider_logs_error_on_failure(self):
		conf = {"ocr_provider": "local_server", "ocr_service_url": "http://127.0.0.1:8005/ocr", "ocr_timeout": 5}
		img_arr = np.zeros((100, 100, 3), dtype=np.uint8)

		with patch.object(frappe, "conf", conf, create=True), patch(
			"employee_onboarding.services.ocr_provider.requests.post",
			side_effect=requests.ConnectionError("connection refused"),
		), patch("employee_onboarding.services.ocr_provider._safe_log_error") as mock_log:
			with self.assertRaises(ocr_provider.OCRProviderError):
				ocr_provider.extract_text_from_array(img_arr, lang="eng")
			mock_log.assert_called_once()


if __name__ == "__main__":
	unittest.main()
