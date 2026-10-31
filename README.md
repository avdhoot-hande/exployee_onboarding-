# Employee Onboarding (`employee_onboarding`)

A standalone, multilingual, automated onboarding application built on Frappe Framework v17.

---

## 1. Overview & Workflow

The app provides a seamless, mobile-friendly onboarding experience for candidates:
1. **Language Selection:** Candidates select their preferred language (English, Marathi, Hindi, Gujarati, Bengali).
2. **Mobile OTP Authentication:** Cryptographic 6-digit OTP verification with server-secret HMAC storage, atomic Redis rate limiting, and session isolation. (DigiLocker is clearly designated as a future integration).
3. **Primary Document Intake:** Candidates upload identity documents (Income Tax PAN Card, Aadhaar Card) first.
4. **Quality Gates & OCR:**
   - Enforces byte-size ($\le 15$ MB), pixel dimension ($\ge 500\times 500$ px), and PDF page limits ($\le 2$ pages).
   - Multi-orientation OCR (0°, 90°, 180°, 270°) with OpenCV CLAHE preprocessing.
   - Syntactic format validation: PAN regex (`^[A-Z]{5}[0-9]{4}[A-Z]$`) and Aadhaar 12-digit Verhoeff checksum validation.
   - Multi-field completeness requirement: requires Document ID, Name, and DOB/Gender before marking `Extracted`.
   - Multi-layer Aadhaar redaction: raw OCR text is redacted (`[AADHAAR REDACTED]`), and only masked numbers (`XXXX-XXXX-1234`) are persisted or returned in APIs.
   - Immediate retry feedback on failure; manual entry fallback after retries.
   - Unconfirmed document invariant: unconfirmed values can never populate the final application.
5. **Voice-Guided Questionnaire:**
   - Dynamic sequence driven by `onboarding_questions` DocType.
   - Text-to-Speech (TTS) speaks questions aloud in the candidate's selected language.
   - Speech-to-Text (STT) records spoken answers with live typing/correction fallback.
   - Intelligent deduplication: skips document upload and demographic questions if already confirmed.
   - Proactive discrepancy detection modal comparing document values with spoken answers.
6. **Canonical Data Merge:**
   - Non-destructive candidate name mapping preserving the exact confirmed string in `candidate_name` with `@property def full_name(self)` resolution and legacy report compatibility.
   - Transactional, atomic database write to `employee_details`.

---

## 2. System Prerequisites (Production Linux)

The underlying OCR engine requires OS-level binaries and language training models:

```bash
sudo apt-get update && sudo apt-get install -y \
  tesseract-ocr \
  tesseract-ocr-eng \
  tesseract-ocr-hin \
  tesseract-ocr-mar \
  tesseract-ocr-guj \
  tesseract-ocr-ben \
  poppler-utils \
  libgl1 \
  libglib2.0-0
```

---

## 3. Installation & Setup

```bash
cd <path-to-bench>
bench get-app https://github.com/avdhoot-hande/exployee_onboarding-.git --branch main
bench --site <your-site> install-app employee_onboarding
bench --site <your-site> migrate
bench build --app employee_onboarding
```

Access the candidate onboarding portal at:
`https://<your-site>/onboarding`

---

## 4. Configuration

Open Desk -> Search for **Employee Onboarding Settings**:
- **SMS Provider:** Configure `Mock / Console`, `Twilio`, or `Custom Webhook`.
- **Blur Threshold:** Configure Laplacian variance sensitivity (default: `40.0`).
- **Max Retries:** Configure retry attempts before manual entry fallback is offered (default: `3`).
- **Ollama Entity Extraction:** Optional local LLM endpoint (default: `http://localhost:11434`).

---

## 5. Running Automated Tests

Run the complete test suite:
```bash
bench --site <your-site> execute employee_onboarding.tests.test_onboarding_flow.run_all_tests
```

Coverage includes:
- Mathematical Verhoeff synthetic fixtures and tampered check digits.
- Server-keyed HMAC OTP generation, single-use burning, and lockout.
- Atomic Redis Lua script rate-limiting.
- Transparent, idempotent status migration (`pending` -> `Draft`, `Suceseded` -> `Submitted`).
- Multi-layer Aadhaar redaction and masking.
- Safe candidate name mapping and virtual `full_name` property getter.
- Unconfirmed document invariant enforcement.
- Session authorization and candidate isolation.

---

## 6. Production Rollback Procedure

If a deployment needs to be rolled back:
1. **Enable Maintenance Mode:**
   ```bash
   bench --site <production-site> set-maintenance-mode on
   ```
2. **Restore Pre-Deployment Backup:**
   ```bash
   bench --site <production-site> restore <backup_database.sql.gz> \
     --with-public-files <backup_files.tar> \
     --with-private-files <backup_private_files.tar>
   ```
3. **Revert Application Repository:**
   ```bash
   cd apps/employee_onboarding
   git checkout <previous_stable_release_tag>
   ```
4. **Re-align Schema & Rebuild Assets:**
   ```bash
   bench --site <production-site> migrate
   bench --site <production-site> clear-cache
   bench build --app employee_onboarding
   bench --site <production-site> set-maintenance-mode off
   ```

---

## 7. License

MIT
