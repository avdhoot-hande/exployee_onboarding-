# OCR Backend Switchover Guide (`Tesseract` vs. `Local RapidOCR Server`)

The `employee_onboarding` app reads its OCR backend configuration dynamically from `frappe.conf` (`site_config.json` or `common_site_config.json`) via `employee_onboarding/services/ocr_provider.py`.

---

## Configuration Keys (`frappe.conf`)

| Key | Default | Description |
| :--- | :--- | :--- |
| `ocr_provider` | `"tesseract"` | `"tesseract"` (local dev) or `"local_server"` (production FastAPI microservice) |
| `ocr_service_url` | `"http://127.0.0.1:8005/ocr"` | Endpoint URL for `LocalServerOCRProvider` |
| `ocr_timeout` | `30` | HTTP request timeout in seconds for `LocalServerOCRProvider` |

---

## 1. Local Development Setup (`tesseract`)

By default (if `ocr_provider` is unset), the app uses `TesseractProvider`. To set it explicitly on your local site (`onboarding.local`):

```bash
cd /home/vistaralap/frappe/frappe-bench
bench --site onboarding.local set-config ocr_provider tesseract
bench restart
```

---

## 2. Production Server Setup (`local_server` with RapidOCR)

### A. Install & Start the Standalone OCR Microservice
Install `ocr_server/` into an isolated virtual environment outside Frappe's Python `env`:

```bash
sudo mkdir -p /opt/ocr_server
sudo cp -r /home/frappe/frappe-bench/apps/employee_onboarding/ocr_server/* /opt/ocr_server/
sudo chown -R frappe:frappe /opt/ocr_server

python3 -m venv /opt/ocr_server/.venv
/opt/ocr_server/.venv/bin/pip install --upgrade pip
/opt/ocr_server/.venv/bin/pip install -r /opt/ocr_server/requirements.txt

sudo cp /opt/ocr_server/ocr-service.service /etc/systemd/system/ocr-service.service
sudo systemctl daemon-reload
sudo systemctl enable --now ocr-service
```

Verify the service is healthy:
```bash
curl -s http://127.0.0.1:8005/health
```

### B. Switch Frappe to `local_server`
Run `bench set-config` on your production site (replace `<site>` with your site name, e.g., `onboarding.yourcompany.com`):

```bash
cd /home/frappe/frappe-bench
bench --site <site> set-config ocr_provider local_server
bench --site <site> set-config ocr_service_url "http://127.0.0.1:8005/ocr"
bench --site <site> set-config ocr_timeout 30 --parse
bench restart
```

---

## 3. Instant Rollback to Tesseract

If you ever need to revert to in-process Tesseract without touching application code:

```bash
bench --site <site> set-config ocr_provider tesseract
bench restart
```
