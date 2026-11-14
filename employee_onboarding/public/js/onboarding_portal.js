// Copyright (c) 2026, Avdhoot Hande and contributors
// For license information, please see license.txt

(function () {
  "use strict";

  // Application State
  function getDefaultDocState() {
    return {
      Aadhaar: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      PAN: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      ResidenceProofCurrent: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      ResidenceProofPermanent: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      AppointmentLetter: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      RelievingLetter: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      PaySlip1: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      PaySlip2: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      PaySlip3: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      EducationCert: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      PassportPhoto1: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      PassportPhoto2: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      PassportPhoto3: { status: "pending", data: {}, failureReason: null, retryCount: 0 }
    };
  }

  function ensureDocState(docType) {
    if (!state.documents || typeof state.documents !== "object") {
      state.documents = getDefaultDocState();
    }
    if (docType && !state.documents[docType]) {
      state.documents[docType] = { status: "pending", data: {}, failureReason: null, retryCount: 0 };
    }
    return (docType && state.documents[docType]) ? state.documents[docType] : { status: "pending", data: {}, failureReason: null, retryCount: 0 };
  }

  function hasDocPhoto(docType) {
    if (!state.documents || !docType) return false;
    const doc = state.documents[docType];
    return Boolean(doc && (doc.file_url || doc.pendingFile || doc.hasPhoto));
  }
  window.hasDocPhoto = hasDocPhoto;

  function lockBodyScroll() {
    if (typeof document !== "undefined") {
      document.documentElement.classList.add("modal-open");
      document.body.classList.add("modal-open");
      document.body.style.overflow = "hidden";
    }
  }
  window.lockBodyScroll = lockBodyScroll;

  function unlockBodyScroll() {
    if (typeof document !== "undefined") {
      const anyOpen = Array.from(document.querySelectorAll(".portal-modal-backdrop")).some(m => {
        return m.style.display && m.style.display !== "none";
      });
      if (!anyOpen) {
        document.documentElement.classList.remove("modal-open");
        document.body.classList.remove("modal-open");
        document.body.style.overflow = "";
      }
    }
  }
  window.unlockBodyScroll = unlockBodyScroll;

  function isIdentityConfirmed() {
    if (!state.documents) return false;
    const panStatus = state.documents.PAN?.status;
    const aadhaarStatus = state.documents.Aadhaar?.status;
    const resCurrentStatus = state.documents.ResidenceProofCurrent?.status;
    const resPermStatus = state.documents.ResidenceProofPermanent?.status;

    const panPhoto = hasDocPhoto("PAN");
    const aadhaarPhoto = hasDocPhoto("Aadhaar");
    const resCurrentPhoto = hasDocPhoto("ResidenceProofCurrent");
    const resPermPhoto = state.sameAsCurrentAddress || hasDocPhoto("ResidenceProofPermanent");

    const panOk = ["User Confirmed", "Manually Entered"].includes(panStatus) && panPhoto;
    const aadhaarOk = ["User Confirmed", "Manually Entered"].includes(aadhaarStatus) && aadhaarPhoto;
    const resCurrentOk = ["User Confirmed", "Manually Entered"].includes(resCurrentStatus) && resCurrentPhoto;
    const resPermOk = state.sameAsCurrentAddress || (["User Confirmed", "Manually Entered"].includes(resPermStatus) && resPermPhoto);

    return panOk && aadhaarOk && resCurrentOk && resPermOk;
  }
  window.isIdentityConfirmed = isIdentityConfirmed;

  window.goToEmployment = function () {
    hideGlobalAlert();
    if (!isIdentityConfirmed()) {
      const missing = [];
      const panPhoto = hasDocPhoto("PAN");
      const aadhaarPhoto = hasDocPhoto("Aadhaar");
      const resCurrentPhoto = hasDocPhoto("ResidenceProofCurrent");
      const resPermPhoto = state.sameAsCurrentAddress || hasDocPhoto("ResidenceProofPermanent");

      if (!["User Confirmed", "Manually Entered"].includes(state.documents.PAN?.status) || !panPhoto) missing.push(t("titlePAN"));
      if (!["User Confirmed", "Manually Entered"].includes(state.documents.Aadhaar?.status) || !aadhaarPhoto) missing.push(t("titleAadhaar"));
      if (!["User Confirmed", "Manually Entered"].includes(state.documents.ResidenceProofCurrent?.status) || !resCurrentPhoto) missing.push(t("titleResidenceProofCurrent"));
      if (!state.sameAsCurrentAddress && (!["User Confirmed", "Manually Entered"].includes(state.documents.ResidenceProofPermanent?.status) || !resPermPhoto)) missing.push(t("titleResidenceProofPermanent"));
      showGlobalAlert(t("msgConfirmIdentityDocsFirstWithMissing", { missing: missing.join(", ") }), true);
      switchDocCategory("identity");
      return;
    }
    switchDocCategory("employment");
  };

  function getDocumentTitle(docType) {
    if (!docType) return t("cameraModalTitle");
    const clean = String(docType).trim();
    if (clean === "Aadhaar") return t("titleAadhaar");
    if (clean === "PAN") return t("titlePAN");
    if (clean === "ResidenceProofCurrent") return t("titleResidenceProofCurrent");
    if (clean === "ResidenceProofPermanent") return t("titleResidenceProofPermanent");
    if (clean.includes("Residence") || clean.includes("Address") || clean.includes("Voter") || clean.includes("EPIC")) {
      return t("titleResidenceProofCurrent");
    }
    if (clean === "AppointmentLetter") return t("titleAppointmentLetter");
    if (clean === "RelievingLetter") return t("titleRelievingLetter");
    if (clean === "PaySlip1") return t("titlePaySlip1");
    if (clean === "PaySlip2") return t("titlePaySlip2");
    if (clean === "PaySlip3") return t("titlePaySlip3");
    if (clean === "EducationCert") return t("titleEducationCert");
    if (clean === "PassportPhoto1" || clean.startsWith("PassportPhoto")) return t("titlePassportPhoto1");
    return clean.replace(/([A-Z])/g, " $1").trim();
  }

  function checkNameMismatch(registeredName, ocrName) {
    if (!registeredName || !ocrName) return false;
    const cleanReg = String(registeredName).trim().toLowerCase();
    const cleanOcr = String(ocrName).trim().toLowerCase();

    const ignoreList = ["applicant", "none", "null", "[not detected]", "not provided", "guest", ""];
    if (ignoreList.includes(cleanReg) || ignoreList.includes(cleanOcr)) return false;
    if (cleanReg.length < 2 || cleanOcr.length < 2) return false;

    const normalize = (s) => s
      .replace(/^(mr|ms|mrs|shri|smt|dr|km)\.?\s+/i, "")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();

    const nReg = normalize(cleanReg);
    const nOcr = normalize(cleanOcr);

    if (!nReg || !nOcr) return false;
    if (nReg === nOcr) return false;

    const regTokens = nReg.split(" ").filter(t => t.length > 1);
    const ocrTokens = nOcr.split(" ").filter(t => t.length > 1);

    if (regTokens.length === 0 || ocrTokens.length === 0) return false;

    // Check token intersection
    const common = regTokens.filter(t => ocrTokens.includes(t));
    if (common.length > 0) {
      if (common.some(t => t.length >= 3)) return false;
      if (common.length >= Math.min(regTokens.length, ocrTokens.length) / 2) return false;
    }

    // Check surname matching (last token)
    if (regTokens[regTokens.length - 1] === ocrTokens[ocrTokens.length - 1]) {
      return false;
    }

    return true;
  }

  const state = {
    language: sessionStorage.getItem("onb_lang") || localStorage.getItem("onb_lang") || "en",
    currentStep: 1,
    currentStageId: "stageLanguage",
    currentTitleKey: "step1",
    sessionToken: sessionStorage.getItem("onb_token") || null,
    draftName: sessionStorage.getItem("onb_draft") || null,
    phone: "",
    documents: getDefaultDocState(),
    sameAsCurrentAddress: true,
    references: [],
    activeCameraDoc: null,
    cameraStream: null,
    capturedBlob: null,
    cameraZoom: 1,
    torchOn: false,
    hasHardwareZoom: false,
    activeEditDoc: null,
    questions: [],
    currentQuestionIndex: 0,
    answers: {},
    discrepancies: [],
    recognition: null,
    isRecording: false,
    ttsAvailable: false,
    voicesLoaded: false,
    previousStageBeforeLanguageChange: null,
    _currentDiscrepancy: null,
    currentDocStepIndex: 0,
    _lastSpokenDoc: null,
    _lastSpokenLang: null
  };
  window.state = state;

  const LANG_TAGS = {
    en: "en-IN",
    hi: "hi-IN",
    mr: "mr-IN",
    gu: "gu-IN",
    bn: "bn-IN"
  };

  // Centralized Multilingual Translation Dictionary
  const TRANSLATIONS = {
  "en": {
    "pageTitle": "Employee Onboarding — Sheetal Jewellery",
    "portalBrand": "Sheetal Jewellery",
    "btnChangeLang": "Change Language",
    "ariaChangeLang": "Change language",
    "ariaOnboardingProgress": "Onboarding Progress",
    "ariaCloseAlert": "Close alert",
    "ariaCloseCamera": "Close camera",
    "ariaCloseModal": "Close modal",
    "step1": "Step 1: Language Selection",
    "step2": "Step 2: Sign In",
    "step3": "Step 3: Document Intake",
    "step4": "Step 4: Voice Questionnaire",
    "step5": "Step 5: Review & Submit",
    "stepCount": "of 5",
    "counterOf": "of",
    "langHeading": "Welcome to Sheetal Jewellery",
    "langSubheading": "Let's get you onboarded. Choose your preferred language to continue.",
    "authHeading": "Verify Your Mobile Number",
    "authSubheading": "Enter your mobile number to securely begin your employee onboarding.",
    "lblPhoneInput": "10-Digit Mobile Number",
    "phonePlaceholder": "9876543210",
    "phoneHint": "Enter Indian mobile number without leading zero or +91.",
    "btnSendOtp": "Send Verification Code →",
    "btnSendingOtp": "Sending Code...",
    "tagDevMode": "DEVELOPMENT MODE",
    "devOtpMessage": "Development mode: use test OTP <strong>123456</strong>. No SMS will be sent.",
    "devOtpMessageWithCode": "Development mode: use test OTP <strong>{code}</strong>. No SMS will be sent.",
    "lblOtpInput": "Enter 6-Digit Code",
    "btnChangePhone": "Change Phone",
    "ariaChangePhone": "Change phone number",
    "otpPlaceholder": "• • • • • •",
    "otpHint": "Code expires in 5 minutes. Never share this code with anyone.",
    "btnVerifyOtp": "Verify",
    "btnVerifying": "Verifying...",
    "btnResendOtp": "Resend Code",
    "digilockerTitle": "🔒 DigiLocker Verification",
    "badgeComingSoon": "Available in Phase 2",
    "digilockerDesc": "Direct government credential verification via DigiLocker will be enabled once production API credentials are authorized. Mobile OTP is required for Phase 1.",
    "docHeading": "Identity & Document Verification",
    "docSubheading": "Upload your documents securely. We'll automatically extract and verify information from your identity and residence documents.",
    "docTipPrefix": "Tip:",
    "docTip": "Position documents flat, avoid flash glare, and ensure all corners and text are sharp and readable.",
    "titleAadhaar": "Original Aadhaar Card",
    "descAadhaar": "Front side showing your photo, name, date of birth, gender, and Aadhaar number.",
    "titlePAN": "Original PAN Card",
    "descPAN": "Upload your original PAN card. Our OCR extracts your 10-character PAN number and full name for verification.",
    "docAccepted": "Accepted:",
    "docAcceptedFormats": "Accepted: <strong>JPG, PNG, PDF</strong>",
    "docMaxSize": "Max Size: 15 MB",
    "btnUploadFileText": "Upload File",
    "btnTakePhotoText": "Take Photo",
    "ariaUploadAadhaar": "Upload Aadhaar file from device",
    "ariaCameraAadhaar": "Take Aadhaar photo with camera",
    "ariaUploadPAN": "Upload PAN file from device",
    "ariaCameraPAN": "Take PAN photo with camera",
    "progressUploading": "Uploading & analyzing document...",
    "resultsHeading": "Extracted Information",
    "resultsSubtext": "Please review carefully. A checksum or extraction match is not legal proof of identity.",
    "resultsSubtextPAN": "Please verify that all characters match your physical card.",
    "fieldAadhaarNumber": "Aadhaar Number",
    "fieldPANNumber": "PAN Number",
    "fieldName": "Name on Card",
    "fieldDOB": "Date of Birth",
    "fieldGender": "Gender",
    "fieldFatherName": "Father's Name",
    "tagOCRRead": "OCR Read",
    "tagMissing": "Missing",
    "tagUncertain": "Needs Review",
    "tagConfirmed": "Confirmed",
    "tagUserEdited": "User Edited",
    "tagNotDetected": "[Not Detected]",
    "uncertaintyWarning": "⚠️ Some details could not be detected with full certainty. Please review carefully or use Edit Values to update them before confirming.",
    "btnConfirmDetails": "✔ Confirm These Details",
    "btnEditValues": "✏️ Edit Values",
    "btnReupload": "Re-upload",
    "errorTitleExtraction": "Extraction Incomplete",
    "btnTryAgain": "Try Again",
    "btnEnterManually": "Enter Manually",
    "btnContinueToQuestions": "Continue to Questionnaire →",
    "docCompletionHint": "Both Aadhaar and PAN documents must be confirmed before proceeding.",
    "docCompletionReady": "✓ Both documents confirmed! Ready to continue.",
    "badgeNotUploaded": "Not Uploaded",
    "badgeExtracted": "Extracted",
    "badgeNeedsReupload": "Needs Re-upload",
    "badgeConfirmed": "Confirmed by Candidate",
    "badgeManuallyEntered": "Manually Entered",
    "detailsConfirmedCandidate": "Details Confirmed by Candidate",
    "btnChange": "Change",
    "cameraModalTitle": "Capture Document Photo",
    "takePhotoTitle": "Take Photo — {docType} Card",
    "cameraOverlayText": "Position document within the frame",
    "cameraCroppedPreview": "Cropped Document Photo",
    "cameraFocusHint": "💡 Hold phone 20–25 cm (8–10 in) away. Tap to focus.",
    "cameraErrorText": "Could not access camera.",
    "cameraPermissionDenied": "Camera permission was denied. Please allow camera permissions in your browser or use the 'Upload File' option.",
    "cameraNotFound": "No camera found on your device. Please use the 'Upload File' button.",
    "btnSnapPhoto": "📸 Capture Photo",
    "btnCancel": "Cancel",
    "btnRetake": "🔄 Retake",
    "btnUseSnapshot": "Use This Photo →",
    "manualModalTitle": "Edit Extracted Details",
    "btnSaveConfirm": "Save & Confirm",
    "lblAadhaarNum": "12-Digit Aadhaar Number",
    "lblAadhaarHint": "Must pass the Verhoeff mathematical check digit algorithm.",
    "lblPANNum": "10-Character PAN Number",
    "lblPANHint": "Format: 5 letters, 4 numbers, 1 letter.",
    "lblName": "Full Name",
    "lblNameAadhaarHint": "As written on Aadhaar",
    "lblNamePANHint": "As written on PAN card",
    "lblDOB": "Date of Birth (DD/MM/YYYY)",
    "lblGender": "Gender",
    "lblFatherName": "Father's Name",
    "optSelect": "-- Select --",
    "optMale": "Male",
    "optFemale": "Female",
    "optOther": "Other",
    "questionHeading": "Missing Information",
    "questionSubheading": "We only ask for information not found on your identity documents. You can speak into your microphone or type your answer.",
    "lblRepeatQuestion": "Repeat Question",
    "ariaRepeatQuestion": "Listen to question aloud",
    "ariaMicButton": "Start voice input",
    "micTapToSpeak": "Tap mic to speak",
    "micListening": "Listening... Speak now.",
    "audioPlaying": "🔊 Playing audio...",
    "speechUnsupported": "Speech recognition is not supported in this browser. Please type your answer.",
    "micHeard": "Heard: {text}",
    "micErrorRetry": "Could not hear clearly. Try again or type.",
    "answerPlaceholder": "Speak into mic or type answer here...",
    "lblYourAnswer": "Your Answer",
    "loadingQuestion": "Loading question...",
    "btnPrev": "← Back",
    "btnNext": "Next →",
    "discrepancyTitle": "⚠️ Difference Detected",
    "discrepancyDesc": "Your spoken/typed response differs from what was found on your verified document. Which value would you like us to record?",
    "discrepancyDocLabel": "DOCUMENT VALUE:",
    "discrepancyCandidateLabel": "YOUR SPOKEN/ENTERED VALUE:",
    "discrepancyReasonLabel": "Reason for Difference (Optional):",
    "discrepancyReasonPlaceholder": "e.g. Typo in old identity card",
    "reviewHeading": "Review Your Application",
    "reviewSubheading": "Please verify that your identity details and answered questions are correct before final submission.",
    "secIdentityDocs": "🪪 Identity Documents",
    "secResponses": "📋 Onboarding Responses",
    "personalDetails": "👤 Personal Details",
    "candidateName": "Candidate Name",
    "contactInfo": "📞 Contact & Additional Information",
    "mobileNumber": "Mobile Number",
    "btnEdit": "Edit",
    "btnFinalSubmit": "✔ Submit Application",
    "btnFinalSubmitting": "Submitting...",
    "statusPendingBadge": "Status: Application Submitted",
    "successHeading": "Application Submitted Successfully!",
    "successSubheading": "Welcome to Sheetal Jewellery! Your onboarding documents and responses have been successfully submitted.",
    "empIdLabel": "Application Reference:",
    "successNote": "Please retain your reference number for your records. Your application details and documents have been recorded.",
    "ttsUnsupported": "⚠️ Audio voice narration is not installed in this browser for English. Text questions are displayed.",
    "ttsSupported": "🔊 Voice narration enabled.",
    "invalidFileType": "Please upload a valid image (JPG, PNG) or PDF document.",
    "fileTooLarge": "File exceeds maximum size limit of 15 MB.",
    "docProcessSuccess": "Document processed successfully.",
    "docProcessFail": "Document extraction incomplete. Please review details or retry.",
    "bothDocsRequired": "Both Aadhaar and PAN documents must be confirmed before proceeding.",
    "sessionExpired": "Your session has expired or is invalid. Please sign in again.",
    "cameraDenied": "Camera permission was denied. Please allow camera access in browser settings.",
    "msgValidPhone": "Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.",
    "msgValidOtp": "Please enter the complete 6-digit numeric verification code.",
    "msgInvalidOtp": "Invalid verification code. Please check and retry.",
    "msgSendOtpFail": "Failed to send verification code.",
    "msgNetError": "Network connection error: {error}",
    "msgVerifyError": "Verification error: {error}",
    "msgNoDocData": "No document data found to confirm. Please upload or edit details first.",
    "msgEnterAadhaar": "Please enter Aadhaar number.",
    "msgEnterValidPAN": "Please enter a valid 10-character PAN number (e.g. ABCDE1234F).",
    "msgAnswerRequired": "Please provide an answer by speaking or typing before advancing.",
    "msgInvalidEmail": "Please provide a valid email address (e.g. name@example.com).",
    "msgQuestionsLoadFail": "Could not load questionnaire questions.",
    "msgSubmissionFail": "Submission failed.",
    "msgDocBlurry": "The image was not sharp enough to reliably read all fields.",
    "msgDocConfirmNetworkError": "Network error while confirming document: {error}",
    "msgDocSaveError": "Error saving document: {error}",
    "msgDocValidationFail": "Validation failed on entered document fields.",
    "msgRateLimitWait": "Too many attempts. For security, please wait 15 minutes before retrying.",
    "msgAccountLocked": "Account temporarily locked due to repeated failed attempts. Please try again later.",
    "msgReviewLoadFail": "Could not load candidate profile details.",
    "field_full_name": "Full Name",
    "field_date_of_birth": "Date of Birth",
    "field_gender": "Gender",
    "field_address": "Residential Address",
    "field_city": "City",
    "field_state": "State",
    "field_zip_code": "PIN / Postal Code",
    "field_emergency_contact": "Emergency Contact Number",
    "field_marital_status": "Marital Status",
    "field_blood_group": "Blood Group",
    "field_email_id": "Email Address",
    "portalSubbrand": "Employee Onboarding Portal",
    "portalSecurityBadge": "256-Bit SSL Encrypted",
    "stepNodeLang": "Language",
    "stepNodeAuth": "Verification",
    "stepNodeDocs": "Documents",
    "stepNodeQuestions": "Questions",
    "stepNodeReview": "Review",
    "questionSectionPill": "Missing Details",
    "copyReference": "Copy Reference",
    "referenceCopied": "Copied!",
    "resendInSeconds": "Resend code in {seconds}s",
    "dragDropText": "Drag & drop files here, or",
    "dropToUpload": "Drop file to upload",
    "secIdentityResidence": "Identity & Residence Proof (Automated OCR)",
    "titleResidenceProofCurrent": "Current Residence Proof",
    "descResidenceProofCurrent": "Electricity bill, Gas bill, Water bill, Bank statement, or Voter ID showing your current residential address.",
    "chkSameAsCurrent": "Permanent address is the same as current residential address",
    "titleResidenceProofPermanent": "Permanent Residence Proof",
    "descResidenceProofPermanent": "Government document, Voter ID, or utility bill showing your permanent residence address.",
    "resultsSubtextResidence": "Please verify that the address, city, state, and 6-digit PIN code are correct.",
    "fieldHolderName": "Document Holder Name",
    "fieldAddress": "Street / Premises Address",
    "fieldCity": "City / District",
    "fieldState": "State",
    "fieldPinCode": "PIN Code",
    "secEmploymentDocs": "Previous Employment Documents",
    "secEmploymentDesc": "Appointment letter, relieving letter, and last 3 months pay slips from your previous employer.",
    "titleAppointmentLetter": "Appointment Letter",
    "descAppointmentLetter": "Appointment or offer letter issued by previous organization.",
    "titleRelievingLetter": "Relieving Letter",
    "descRelievingLetter": "Relieving or experience letter issued upon exit by previous employer.",
    "secPaySlips": "Pay Slips (Last 3 Months)",
    "descPaySlips": "Monthly salary slips from the last 3 months of previous employment.",
    "titlePaySlip1": "Pay Slip — Month 1",
    "titlePaySlip2": "Pay Slip — Month 2",
    "titlePaySlip3": "Pay Slip — Month 3",
    "secEducationPhotos": "Educational Certificates & Photographs",
    "secEducationPhotosDesc": "Educational mark sheets and 3 passport-size photographs.",
    "titleEducationCert": "Educational Certificates & Mark Sheets",
    "descEducationCert": "Highest qualification degree certificate, diploma, or mark sheets.",
    "secPassportPhotos": "Passport-size Photograph",
    "descPassportPhotos": "One recent front-facing passport-size photograph with light background.",
    "titlePassportPhoto1": "Employee Photograph",
    "titlePassportPhoto2": "Photograph 2",
    "titlePassportPhoto3": "Photograph 3",
    "badgeUploaded": "Uploaded",
    "uploadedSuccess": "File uploaded successfully",
    "btnReplaceFile": "Replace Document",
    "secReferences": "Professional References",
    "secReferencesDesc": "Contact details of reporting managers from previous organizations.",
    "secReferenceItem": "Reporting Manager",
    "lblManagerName": "Reporting Manager Name",
    "lblCompany": "Organization / Company",
    "lblDesignation": "Manager's Designation",
    "lblPhone": "Phone Number",
    "lblEmail": "Email Address",
    "lblRelationship": "Reporting Relationship",
    "btnAddReference": "+ Add Reference",
    "btnRemoveReference": "Remove",
    "noReferencesYet": "No professional references added yet. Click '+ Add Reference' to add a reporting manager.",
    "secResidenceAddress": "Residence Addresses",
    "lblCurrentAddress": "Current Residential Address",
    "lblPermanentAddress": "Permanent Residential Address",
    "secPreviousEmployment": "Previous Employment Records",
    "secEducationAndPhotos": "Education & Photographs",
    "msgEnterAddress": "Please enter a valid residential address.",
    "catIdentity": "Identity Documents",
    "catEmployment": "Employment Documents",
    "catEducation": "Education & Qualifications",
    "catReferences": "References",
    "paneIdentityTitle": "Identity & Residence Documents (Automated OCR)",
    "paneIdentityDesc": "Original PAN card, Aadhaar card, and Residence Proof are required for your onboarding application. Our automated OCR extracts and verifies your information.",
    "paneEmploymentTitle": "Previous Employment Records (Optional)",
    "paneEmploymentDesc": "Appointment letter, relieving letter, and last 3 months pay slips from your previous employer.",
    "paneEducationTitle": "Education & Qualifications (Optional)",
    "paneEducationDesc": "Educational mark sheets and 3 passport-size photographs for your employee file.",
    "paneReferencesTitle": "Professional References",
    "paneReferencesDesc": "Provide contact details of reporting managers from previous organizations for verification.",
    "btnNextEmployment": "Next: Employment Documents →",
    "btnBackIdentity": "← Back: Identity Documents",
    "btnNextEducation": "Next: Education & Qualifications →",
    "btnBackEmployment": "← Back: Employment Documents",
    "btnNextReferences": "Next: References",
    "btnBackEducation": "← Back: Education & Qualifications",
    "secPaySlipsDesc": "Monthly salary slips from the last 3 months of previous employment.",
    "descPaySlip1": "Most recent monthly salary slip",
    "descPaySlip2": "Second month salary slip",
    "descPaySlip3": "Third month salary slip",
    "btnUpload": "Upload",
    "btnCamera": "Camera",
    "tagAutomatedOCR": "Automated OCR",
    "tagDirectUpload": "Direct File Upload",
    "tagDirectPhoto": "Direct Photo Upload",
    "guideAcceptedDocs": "Accepted: <strong>JPG, PNG, PDF</strong>",
    "guideMaxSize": "Max Size: 15 MB",
    "guideAcceptedDocsWithMax": "Accepted: <strong>JPG, PNG, PDF</strong> &bull; Max Size: 15 MB",
    "btnUploadDoc": "Upload Document",
    "btnTakePhoto": "Take Photo",
    "btnUploadCert": "Upload Certificate",
    "btnManualPAN": "✏️ Enter PAN Details Manually",
    "btnManualAadhaar": "✏️ Enter Aadhaar Details Manually",
    "btnManualResidence": "✏️ Enter Address Manually",
    "btnUploadShort": "Upload",
    "btnPhotoShort": "Photo",
    "btnCameraShort": "Camera",
    "btnRetry": "Retry",
    "btnReuploadRetake": "🔄 Re-upload / Retake",
    "errorTitleIncomplete": "Extraction Incomplete",
    "resultsHeadingPAN": "Extracted PAN Information",
    "resultsHeadingAadhaar": "Extracted Aadhaar Information",
    "resultsHeadingResidence": "Extracted Residence Details",
    "resultsHeadingPermResidence": "Extracted Permanent Residence Details",
    "subtextAadhaar": "Please review carefully. Full Aadhaar digits are masked according to privacy guidelines.",
    "subtextResidence": "Please verify that the address, city, state, and 6-digit PIN code are correct.",
    "subtextPermResidence": "Please verify that permanent address lines and PIN code are correct.",
    "labelSameAsCurrent": "Permanent address is the same as current residential address",
    "badgeSameAsCurrent": "✓ Matches Current Address",
    "headingPermanentSamePreview": "Current Address Used for Permanent Address",
    "msgPermanentWillMatchCurrent": "Your permanent address will automatically match your verified current address once confirmed.",
    "tagSameAsCurrent": "Same as Current",
    "secPaySlipsTitle": "Pay Slips (Last 3 Months)",
    "paneAdditionalTitle": "Additional Details: Employee Photograph",
    "paneAdditionalDesc": "Please upload one recent passport-size photograph with a light background for your employee record before proceeding to the questionnaire.",
    "secPassportPhotoTitle": "Passport-Size Photograph (1 Required)",
    "descPassportPhotoStudio": "One recent front-facing passport-size photograph with light background.",
    "docCompletionPhotoHint": "Please upload your photograph before proceeding to the questionnaire.",
    "btnAddEducationCert": "+ Upload Additional Certificate",
    "btnNextAdditional": "Next: Additional Details →",
    "docProcessing": "Uploading & analyzing document with OCR...",
    "docUploading": "Uploading document...",
    "certUploading": "Uploading certificate...",
    "btnZoom1x": "1x",
    "btnZoom2x": "2x (Close-Up)",
    "btnTorch": "⚡ Torch",
    "btnTorchOn": "⚡ Torch On",
    "btnBack": "Back",
    "msgConfirmIdentityDocsFirst": "Please upload and confirm all required identity documents before proceeding.",
    "msgConfirmIdentityDocsFirstWithMissing": "Please upload and confirm all required identity documents before proceeding: {missing}.",
    "msgUploadPhotoFirst": "Please upload your photograph before proceeding to the questionnaire.",
    "msgUploadCertFail": "Failed to upload certificate. Please try again.",
    "fieldAddressLines": "Address Lines",
    "fieldVoterId": "Voter ID / EPIC No",
    "badgeExtractedReview": "Extracted — Review Details",
    "badgeMismatch": "Information Mismatch",
    "badgeVerified": "Verified",
    "badgeOcrFailed": "OCR Failed",
    "mismatchDetectedTitle": "Information Mismatch Detected",
    "mismatchDetectedSub": "Please review carefully. You may edit these values manually or confirm if the document is accurate.",
    "btnRestorePrevious": "Keep Previous Details",
    "btnChangeReplace": "🔄 Change / Replace",
    "fileAttachedSuccess": "✓ Uploaded & Attached to Onboarding Application",
    "btnViewFile": "👁️ View",
    "overallDocsCompletion": "Overall Document Completion",
    "overallDocsCount": "{uploaded} documents uploaded ({done}/{total} required completed)",
    "overallDocsPill": "{pct}% Completed",
    "overallDocsReady": "Required Documents Ready ✓",
    "overallDocsHint": "Identity Verification: Aadhaar, PAN, and Residence Proof undergo automated OCR verification.",
    "badgeOptionalEmp": "{done}/5 (Optional)",
    "badgeUploadedOptional": "{count} Uploaded (Optional)",
    "badgePhotoCount": "{done}/1 Photo",
    "badgeAllPhotosStatus": "{done} of 1 Uploaded",
    "msgIdAndPhotoDone": "✓ Required identity documents and photograph completed. You can proceed to the questionnaire.",
    "msgIdRequiredBeforeProceed": "Identity documents must be uploaded and confirmed before proceeding.",
    "btnBackDocs": "Back: Documents",
    "placeholderAnswer": "Type or speak your answer...",
    "certAdditionalSaved": "✓ Additional Qualification Saved",
    "btnRemove": "Remove",
    "mismatchNameDetail": "Candidate name on application (\"{profName}\") differs from name on {cardTitle} (\"{docName}\").",
    "mismatchPinDetail": "PIN code extracted from document ({docZip}) differs from registered PIN code ({profZip}).",
    "placeholderHolderName": "e.g. Rahul Sharma",
    "placeholderAddress": "Flat No., Building, Street Name",
    "placeholderCity": "City / District",
    "placeholderState": "State",
    "placeholderPinCode": "6-digit PIN code",
    "uploadedFileDefault": "Uploaded File",
    "badgeAllPhotosInitial": "0 of 1 Uploaded",
    "errNotPanCard": "Image does not appear to be an Income Tax PAN Card.",
    "errPanUnreadable": "PAN card detected, but the PAN number could not be read clearly. Please retake photo with better lighting or less glare.",
    "errNotAadhaarCard": "Image does not appear to be a Government of India Aadhaar Card.",
    "errAadhaarUnreadable": "Aadhaar card detected, but Aadhaar number could not be read. Please retake photo with clear text and less glare.",
    "errNotResidenceProof": "Image does not appear to be a valid residence proof document (electricity bill, water bill, gas bill, rent agreement, bank statement, or address document).",
    "errResidenceUnreadable": "Residence proof detected, but address and PIN code could not be read clearly. Please retake photo with clear text.",
    "errConfirmDocFields": "Could not confirm document fields.",
    "cameraStreamFail": "Unable to obtain camera stream.",
    "msgNetRequestFailed": "Network request failed. Please check your internet connection.",
    "tagMasked": "[Masked]",
    "catAdditional": "Additional Details",
    "tagRequired": "Required",
    "tagOptional": "Optional",
    "tagCompleted": "Completed",
    "tagPending": "Pending",
    "tagPhoto": "Photo",
    "tagDocsReady": "Documents Ready",
    "badgeProcessing": "Processing...",
    "uploadFailed": "Upload Failed",
    "uploadSuccessful": "Upload Successful",
    "btnReplaceDoc": "Replace Document",
    "btnRemoveDoc": "Remove Document",
    "btnContinue": "Continue",
    "btnPrevious": "Previous",
    "btnSaveContinue": "Save and Continue",
    "ariaUploadResidenceCurrent": "Upload Current Residence Proof from device",
    "ariaCameraResidenceCurrent": "Take Residence Proof photo with camera",
    "ariaUploadResidencePerm": "Upload Permanent Residence Proof from device",
    "ariaCameraResidencePerm": "Take photo with camera",
    "docWizardStep": "Document {current} of {total}",
    "docWizardProgress": "Document wizard progress",
    "btnListenAgain": "Listen",
    "ariaListenAgain": "Listen to instruction aloud",
    "msgConfirmDocToContinue": "Please complete and confirm the details for this document before proceeding.",
    "msgConfirmPermAddressFirst": "Please verify and confirm your permanent residence proof before continuing.",
    "msgPermanentAddressSameNote": "Your permanent address will match your verified current residential address. No separate document upload is required.",
    "tagDocStepMandatory": "Mandatory",
    "tagDocStepOptional": "Optional",
    "tagDocStepConfirmed": "Confirmed",
    "catResidence": "Residence Verification",
    "voice_Aadhaar": "Please upload your Aadhaar Card. Take a clear photo or upload a file.",
    "voice_PAN": "Please upload your PAN Card. Make sure the details are clearly visible.",
    "voice_ResidenceProofCurrent": "Please upload your Current Residence Proof, such as an electricity bill or voter card.",
    "voice_ResidenceProofPermanent": "Please upload your Permanent Residence Proof, or confirm if it is the same as your current address.",
    "voice_AppointmentLetter": "Please upload your previous Appointment Letter, if available. This step is optional.",
    "voice_RelievingLetter": "Please upload your previous Relieving Letter, if available. This step is optional.",
    "voice_PaySlip1": "Please upload your most recent monthly Pay Slip, if available. This step is optional.",
    "voice_PaySlip2": "Please upload your second month's Pay Slip, if available. This step is optional.",
    "voice_PaySlip3": "Please upload your third month's Pay Slip, if available. This step is optional.",
    "voice_EducationCert": "Please upload your Educational Certificates or mark sheets, if available. This step is optional.",
    "voice_PassportPhoto1": "Please upload your passport-size photograph with a light background.",
    "ariaCameraPreview": "Camera live preview",
    "lblDocPhotoCompulsory": "Document Photo (Compulsory)",
    "hintDocPhotoCompulsory": "A clear photo of your document must be uploaded even when entering details manually.",
    "msgPhotoCompulsory": "Photo upload is compulsory for {doc}. Please upload or capture a photo.",
    "badgePhotoAttached": "✓ Photo Attached",
    "badgePhotoMissing": "⚠️ Photo Required",
    "btnConfirmPhoto": "✓ Confirm Photograph",
    "btnRetakePhoto": "🔄 Retake / Change",
    "btnUploadPhoto": "Upload Photo",
    "badgePendingConfirm": "Photo Ready — Confirm Below",
    "photoReadyToUpload": "Photo ready — will be uploaded when you confirm."
  },
  "mr": {
    "pageTitle": "कर्मचारी ऑनबोर्डिंग — शीतल ज्वेलरी",
    "portalBrand": "शीतल ज्वेलरी",
    "btnChangeLang": "भाषा बदला",
    "ariaChangeLang": "भाषा बदला",
    "ariaOnboardingProgress": "ऑनबोर्डिंग प्रगती",
    "ariaCloseAlert": "सूचना बंद करा",
    "ariaCloseCamera": "कॅमेरा बंद करा",
    "ariaCloseModal": "पॉपअप बंद करा",
    "step1": "पायरी १: भाषा निवड",
    "step2": "पायरी २: साइन इन",
    "step3": "पायरी ३: कागदपत्रे अपलोड",
    "step4": "पायरी ४: व्हॉइस प्रश्नावली",
    "step5": "पायरी ५: पुनरावलोकन आणि सबमिट",
    "stepCount": "पैकी ५",
    "counterOf": "पैकी",
    "langHeading": "शीतल ज्वेलरी मध्ये आपले स्वागत आहे",
    "langSubheading": "आपली ऑनबोर्डिंग प्रक्रिया सुरू करूया. पुढे जाण्यासाठी आपली पसंतीची भाषा निवडा.",
    "authHeading": "आपला मोबाईल क्रमांक सत्यापित करा",
    "authSubheading": "आपली कर्मचारी ऑनबोर्डिंग सुरक्षितपणे सुरू करण्यासाठी आपला मोबाईल क्रमांक प्रविष्ट करा.",
    "lblPhoneInput": "१०-अंकी मोबाइल क्रमांक",
    "phonePlaceholder": "9876543210",
    "phoneHint": "शून्य किंवा +९१ शिवाय भारतीय मोबाइल नंबर टाका.",
    "btnSendOtp": "पडताळणी कोड पाठवा →",
    "btnSendingOtp": "कोड पाठवत आहे...",
    "tagDevMode": "डेव्हलपमेंट मोड",
    "devOtpMessage": "डेव्हलपमेंट मोड: चाचणी OTP <strong>123456</strong> वापरा. कोणताही SMS पाठवला जाणार नाही.",
    "devOtpMessageWithCode": "डेव्हलपमेंट मोड: चाचणी OTP <strong>{code}</strong> वापरा. कोणताही SMS पाठवला जाणार नाही.",
    "lblOtpInput": "६-अंकी कोड प्रविष्ट करा",
    "btnChangePhone": "फोन बदला",
    "ariaChangePhone": "फोन नंबर बदला",
    "otpPlaceholder": "• • • • • •",
    "otpHint": "कोड ५ मिनिटांत कालबाह्य होईल. हा कोड कोणाशीही शेअर करू नका.",
    "btnVerifyOtp": "पडताळणी करा",
    "btnVerifying": "पडताळणी चालू आहे...",
    "btnResendOtp": "कोड पुन्हा पाठवा",
    "digilockerTitle": "🔒 डिजीलॉकर पडताळणी",
    "badgeComingSoon": "टप्पा २ मध्ये उपलब्ध",
    "digilockerDesc": "डिजीलॉकरद्वारे थेट पडताळणी उत्पादन एपीआय क्रेडेंशियल अधिकृत झाल्यावर सक्षम केली जाईल. टप्पा १ साठी मोबाइल OTP आवश्यक आहे.",
    "docHeading": "ओळख आणि दस्तऐवज पडताळणी",
    "docSubheading": "तुमची कागदपत्रे सुरक्षितपणे अपलोड करा. आम्ही तुमच्या ओळख आणि रहिवासी कागदपत्रांमधून आपोआप माहिती वाचून पडताळू.",
    "docTipPrefix": "टीप:",
    "docTip": "कागदपत्र सपाट ठेवा, प्रकाशाची चमक टाळा आणि सर्व कोपरे व मजकूर स्पष्ट असल्याची खात्री करा.",
    "titleAadhaar": "मूळ आधार कार्ड",
    "descAadhaar": "समोरची बाजू ज्यावर तुमचा फोटो, नाव, जन्मतारीख, लिंग आणि आधार क्रमांक स्पष्ट दिसत असेल.",
    "titlePAN": "मूळ पॅन कार्ड",
    "descPAN": "तुमचे मूळ पॅन कार्ड अपलोड करा. आमचे OCR पडताळणीसाठी तुमचा १०-अक्षरी पॅन क्रमांक आणि पूर्ण नाव वाचून घेते.",
    "docAccepted": "स्वीकार्य फाईल स्वरूप:",
    "docAcceptedFormats": "स्वीकार्य फाईल स्वरूप: <strong>JPG, PNG, PDF</strong>",
    "docMaxSize": "कमाल फाईल आकार: १५ MB",
    "btnUploadFileText": "फाईल निवडा",
    "btnTakePhotoText": "फोटो घ्या",
    "ariaUploadAadhaar": "डिव्हाइसवरून आधार फाईल अपलोड करा",
    "ariaCameraAadhaar": "कॅमेऱ्याने आधार फोटो काढा",
    "ariaUploadPAN": "डिव्हाइसवरून पॅन फाईल अपलोड करा",
    "ariaCameraPAN": "कॅमेऱ्याने पॅन फोटो काढा",
    "progressUploading": "कागदपत्र अपलोड आणि तपासणी सुरू आहे...",
    "resultsHeading": "प्राप्त झालेली माहिती",
    "resultsSubtext": "कृपया माहितीची काळजीपूर्वक खात्री करा.",
    "resultsSubtextPAN": "सर्व अक्षरे तुमच्या प्रत्यक्ष पॅन कार्डशी जुळत असल्याची खात्री करा.",
    "fieldAadhaarNumber": "आधार क्रमांक",
    "fieldPANNumber": "पॅन क्रमांक",
    "fieldName": "कागदपत्रावरील नाव",
    "fieldDOB": "जन्मतारीख",
    "fieldGender": "लिंग",
    "fieldFatherName": "वडिलांचे नाव",
    "tagOCRRead": "OCR वाचले",
    "tagMissing": "अनुपलब्ध",
    "tagUncertain": "तपासणी आवश्यक",
    "tagConfirmed": "पुष्टीकृत",
    "tagUserEdited": "दुरुस्त केलेले",
    "tagNotDetected": "[मिळाले नाही]",
    "uncertaintyWarning": "⚠️ काही तपशील पूर्णपणे वाचता आले नाहीत. कृपया खात्री करा किंवा 'माहिती दुरुस्त करा' वर क्लिक करून अपडेट करा.",
    "btnConfirmDetails": "✔ या तपशीलांची पुष्टी करा",
    "btnEditValues": "✏️ मूल्ये बदला",
    "btnReupload": "पुन्हा अपलोड करा",
    "errorTitleExtraction": "माहिती अपूर्ण वाचली गेली",
    "btnTryAgain": "पुन्हा प्रयत्न करा",
    "btnEnterManually": "स्वतः प्रविष्ट करा",
    "btnContinueToQuestions": "प्रश्नावलीवर पुढे जा →",
    "docCompletionHint": "पुढे जाण्यापूर्वी आधार आणि पॅन दोन्ही कागदपत्रांची खात्री करणे आवश्यक आहे.",
    "docCompletionReady": "✓ दोन्ही कागदपत्रांची खात्री झाली! पुढे जाण्यास सज्ज.",
    "badgeNotUploaded": "अपलोड केले नाही",
    "badgeExtracted": "माहिती प्राप्त",
    "badgeNeedsReupload": "पुन्हा अपलोड करा",
    "badgeConfirmed": "उमेदवाराने पुष्टी केली",
    "badgeManuallyEntered": "स्वतः नोंदवले",
    "detailsConfirmedCandidate": "उमेदवाराने माहितीची खात्री केली",
    "btnChange": "बदला",
    "cameraModalTitle": "कागदपत्राचा फोटो घ्या",
    "takePhotoTitle": "फोटो घ्या — {docType} कार्ड",
    "cameraOverlayText": "कागदपत्र फ्रेममध्ये व्यवस्थित ठेवा",
    "cameraCroppedPreview": "कापलेला दस्तऐवज फोटो",
    "cameraFocusHint": "💡 फोन २०-२५ सेमी दूर धरा. फोकस करण्यासाठी स्क्रीनवर टॅप करा.",
    "cameraErrorText": "कॅमेरा सुरू करता आला नाही.",
    "cameraPermissionDenied": "कॅमेरा परवानगी नाकारली गेली. कृपया ब्राउझरमध्ये परवानगी द्या किंवा 'फाईल निवडा' पर्याय वापरा.",
    "cameraNotFound": "डिव्हाइसवर कॅमेरा सापडला नाही. कृपया 'फाईल निवडा' बटण वापरा.",
    "btnSnapPhoto": "📸 फोटो घ्या",
    "btnCancel": "रद्द करा",
    "btnRetake": "🔄 पुन्हा फोटो घ्या",
    "btnUseSnapshot": "हा फोटो वापरा →",
    "manualModalTitle": "कागदपत्राची माहिती दुरुस्त करा",
    "btnSaveConfirm": "जतन करा आणि खात्री करा",
    "lblAadhaarNum": "१२-अंकी आधार क्रमांक",
    "lblAadhaarHint": "व्हेरहोफ गणितीय चेक डिजिट अल्गोरिदमप्रमाणे वैध असणे आवश्यक आहे.",
    "lblPANNum": "१०-अंकी पॅन क्रमांक",
    "lblPANHint": "स्वरूप: ५ अक्षरे, ४ अंक, १ अक्षर.",
    "lblName": "पूर्ण नाव",
    "lblNameAadhaarHint": "आधारवर असल्याप्रमाणे",
    "lblNamePANHint": "पॅन कार्डवर असल्याप्रमाणे",
    "lblDOB": "जन्मतारीख (DD/MM/YYYY)",
    "lblGender": "लिंग",
    "lblFatherName": "वडिलांचे नाव",
    "optSelect": "-- निवडा --",
    "optMale": "पुरुष",
    "optFemale": "स्त्री",
    "optOther": "इतर",
    "questionHeading": "उर्वरित माहिती",
    "questionSubheading": "आम्ही फक्त कागदपत्रांवर नसलेली माहिती विचारतो. तुम्ही बोलून किंवा टाईप करून उत्तर देऊ शकता.",
    "lblRepeatQuestion": "प्रश्न पुन्हा ऐका",
    "ariaRepeatQuestion": "प्रश्न मोठ्याने ऐका",
    "ariaMicButton": "व्हॉइस इनपुट सुरू करा",
    "micTapToSpeak": "बोलण्यासाठी माइक दाबा",
    "micListening": "ऐकत आहे... आता बोला.",
    "audioPlaying": "🔊 आवाज प्ले होत आहे...",
    "speechUnsupported": "या ब्राउझरमध्ये व्हॉइस ओळख उपलब्ध नाही. कृपया उत्तर टाईप करा.",
    "micHeard": "ऐकले: {text}",
    "micErrorRetry": "स्पष्ट ऐकू आले नाही. पुन्हा प्रयत्न करा किंवा टाईप करा.",
    "answerPlaceholder": "माइकवर बोला किंवा येथे टाईप करा...",
    "lblYourAnswer": "तुमचे उत्तर",
    "loadingQuestion": "प्रश्न लोड होत आहे...",
    "btnPrev": "← मागे",
    "btnNext": "पुढे →",
    "discrepancyTitle": "⚠️ तफावत आढळली",
    "discrepancyDesc": "तुमचे बोललेले/टाईप केलेले उत्तर कागदपत्रातील माहितीपेक्षा वेगळे आहे. आम्ही कोणती नोंद करावी?",
    "discrepancyDocLabel": "कागदपत्रावरील माहिती:",
    "discrepancyCandidateLabel": "तुमचे बोललेले/दिलेले उत्तर:",
    "discrepancyReasonLabel": "तफावतीचे कारण (पर्यायी):",
    "discrepancyReasonPlaceholder": "उदा. जुन्या ओळखपत्रावरील चुकीचे स्पेलिंग",
    "reviewHeading": "अर्जाचे पुनरावलोकन करा",
    "reviewSubheading": "कृपया अंतिम सबमिशन करण्यापूर्वी तुमची सर्व माहिती आणि उत्तरे तपासा.",
    "secIdentityDocs": "🪪 ओळखपत्र कागदपत्रे",
    "secResponses": "📋 प्रश्नावली उत्तरे",
    "personalDetails": "👤 वैयक्तिक तपशील",
    "candidateName": "उमेदवाराचे नाव",
    "contactInfo": "📞 संपर्क आणि अतिरिक्त माहिती",
    "mobileNumber": "मोबाइल नंबर",
    "btnEdit": "बदला",
    "btnFinalSubmit": "✔ अर्ज सबमिट करा",
    "btnFinalSubmitting": "सबमिट होत आहे...",
    "statusPendingBadge": "स्थिती: अर्ज यशस्वीरीत्या सबमिट झाला",
    "successHeading": "अर्ज यशस्वीरीत्या सबमिट झाला!",
    "successSubheading": "शीतल ज्वेलरी मध्ये आपले स्वागत आहे! आपली ऑनबोर्डिंग कागदपत्रे आणि तपशील यशस्वीरीत्या सबमिट झाले आहेत.",
    "empIdLabel": "अर्ज संदर्भ क्रमांक:",
    "successNote": "कृपया तुमचा संदर्भ क्रमांक जपून ठेवा. आपले तपशील आणि कागदपत्रे नोंदवली गेली आहेत.",
    "ttsUnsupported": "⚠️ आपल्या ब्राउझरमध्ये मराठी आवाज (TTS) उपलब्ध नाही. प्रश्न मजकुरात खाली दाखवले आहेत.",
    "ttsSupported": "🔊 व्हॉइस सहाय्य सक्रिय आहे.",
    "invalidFileType": "कृपया वैध फाईल निवडा (JPG, PNG किंवा PDF).",
    "fileTooLarge": "फाईलचा आकार १५ MB पेक्षा जास्त आहे.",
    "docProcessSuccess": "कागदपत्र यशस्वीरीत्या तपासले गेले.",
    "docProcessFail": "कागदपत्र स्पष्ट वाचता आले नाही. कृपया दुरुस्त करा किंवा पुन्हा फोटो घ्या.",
    "bothDocsRequired": "पुढे जाण्यापूर्वी आधार आणि पॅन दोन्ही कागदपत्रांची खात्री करणे आवश्यक आहे.",
    "sessionExpired": "तुमचे सत्र संपले आहे. कृपया पुन्हा साइन इन करा.",
    "cameraDenied": "कॅमेरा परवानगी नाकारली गेली. कृपया ब्राउझर सेटिंग्जमध्ये कॅमेऱ्याची परवानगी द्या.",
    "msgValidPhone": "कृपया ६, ७, ८ किंवा ९ ने सुरू होणारा वैध १० अंकी भारतीय मोबाइल क्रमांक प्रविष्ट करा.",
    "msgValidOtp": "कृपया संपूर्ण ६-अंकी पडताळणी कोड प्रविष्ट करा.",
    "msgInvalidOtp": "अवैध पडताळणी कोड. कृपया तपासून पुन्हा प्रयत्न करा.",
    "msgSendOtpFail": "पडताळणी कोड पाठवणे अयशस्वी झाले.",
    "msgNetError": "नेटवर्क कनेक्शन त्रुटी: {error}",
    "msgVerifyError": "पडताळणी त्रुटी: {error}",
    "msgNoDocData": "खात्री करण्यासाठी माहिती उपलब्ध नाही. कृपया आधी कागदपत्र अपलोड किंवा दुरुस्त करा.",
    "msgEnterAadhaar": "कृपया आधार क्रमांक प्रविष्ट करा.",
    "msgEnterValidPAN": "कृपया वैध १०-अंकी पॅन क्रमांक टाका (उदा. ABCDE1234F).",
    "msgAnswerRequired": "पुढे जाण्यापूर्वी कृपया बोलून किंवा टाईप करून उत्तर द्या.",
    "msgInvalidEmail": "कृपया वैध ईमेल पत्ता प्रविष्ट करा (उदा. name@example.com).",
    "msgQuestionsLoadFail": "प्रश्नावलीचे प्रश्न लोड करता आले नाहीत.",
    "msgSubmissionFail": "अर्ज सबमिट करणे अयशस्वी झाले.",
    "msgDocBlurry": "फोटो स्पष्ट नसल्यामुळे सर्व तपशील वाचता आले नाहीत.",
    "msgDocConfirmNetworkError": "कागदपत्राची खात्री करताना नेटवर्क त्रुटी: {error}",
    "msgDocSaveError": "कागदपत्र जतन करताना त्रुटी: {error}",
    "msgDocValidationFail": "प्रविष्ट केलेल्या कागदपत्राच्या तपशीलांची पडताळणी अयशस्वी झाली.",
    "msgRateLimitWait": "खूप जास्त प्रयत्न केले. सुरक्षेसाठी, कृपया १५ मिनिटे थांबून पुन्हा प्रयत्न करा.",
    "msgAccountLocked": "वारंवार अयशस्वी प्रयत्नांमुळे खाते तात्पुरते लॉक केले आहे. कृपया नंतर पुन्हा प्रयत्न करा.",
    "msgReviewLoadFail": "उमेदवाराचे तपशील लोड करता आले नाहीत.",
    "field_full_name": "पूर्ण नाव",
    "field_date_of_birth": "जन्मतारीख",
    "field_gender": "लिंग",
    "field_address": "राहण्याचा पत्ता",
    "field_city": "शहर",
    "field_state": "राज्य",
    "field_zip_code": "पिन कोड",
    "field_emergency_contact": "आपत्कालीन संपर्क क्रमांक",
    "field_marital_status": "वैवाहिक स्थिती",
    "field_blood_group": "रक्तगट",
    "field_email_id": "ईमेल पत्ता",
    "portalSubbrand": "कर्मचारी ऑनबोर्डिंग पोर्टल",
    "portalSecurityBadge": "256-बिट सुरक्षित एन्क्रिप्शन",
    "stepNodeLang": "भाषा",
    "stepNodeAuth": "सत्यापन",
    "stepNodeDocs": "कागदपत्रे",
    "stepNodeQuestions": "प्रश्नावली",
    "stepNodeReview": "पुनरावलोकन",
    "questionSectionPill": "अपूर्ण माहिती",
    "copyReference": "संदर्भ क्रमांक कॉपी करा",
    "referenceCopied": "कॉपी झाले!",
    "resendInSeconds": "{seconds} सेकंदात कोड पुन्हा पाठवा",
    "dragDropText": "फाइल येथे ड्रॅग आणि ड्रॉप करा, किंवा",
    "dropToUpload": "अपलोड करण्यासाठी फाइल ड्रॉप करा",
    "secIdentityResidence": "ओळख आणि निवास पुरावा (स्वयंचलित OCR)",
    "titleResidenceProofCurrent": "सध्याचा रहिवासी पुरावा",
    "descResidenceProofCurrent": "वीज बिल, गॅस बिल, पाणी बिल, बँक स्टेटमेंट किंवा मतदार ओळखपत्र ज्यावर तुमचा सध्याचा निवासी पत्ता असेल.",
    "chkSameAsCurrent": "कायमचा पत्ता सध्याच्या निवासी पत्त्यासारखाच आहे",
    "titleResidenceProofPermanent": "कायमचा रहिवासी पुरावा",
    "descResidenceProofPermanent": "सरकारी दस्तऐवज, मतदार ओळखपत्र किंवा युटिलिटी बिल ज्यावर तुमचा कायमचा पत्ता असेल.",
    "resultsSubtextResidence": "कृपया पत्ता, शहर, राज्य आणि ६-अंकी पिन कोड तपासा.",
    "fieldHolderName": "कागदपत्र धारकाचे नाव",
    "fieldAddress": "पत्ता / परिसर",
    "fieldCity": "शहर / जिल्हा",
    "fieldState": "राज्य",
    "fieldPinCode": "पिन कोड",
    "secEmploymentDocs": "मागील नोकरीची कागदपत्रे",
    "secEmploymentDesc": "मागील कंपनीचे नियुक्ती पत्र, रिलीव्हिंग पत्र आणि मागील ३ महिन्यांचे पे-स्लिप्स.",
    "titleAppointmentLetter": "नियुक्ती पत्र",
    "descAppointmentLetter": "मागील कंपनीकडून मिळालेले नियुक्ती किंवा ऑफर पत्र.",
    "titleRelievingLetter": "कार्यमुक्ती पत्र",
    "descRelievingLetter": "मागील कंपनी सोडताना मिळालेले अनुभव किंवा रिलीव्हिंग पत्र.",
    "secPaySlips": "पगार स्लिप्स (मागील ३ महिने)",
    "descPaySlips": "मागील नोकरीचे शेवटच्या ३ महिन्यांचे मासिक पगार स्लिप्स.",
    "titlePaySlip1": "पगार स्लिप — महिना १",
    "titlePaySlip2": "पगार स्लिप — महिना २",
    "titlePaySlip3": "पगार स्लिप — महिना ३",
    "secEducationPhotos": "शैक्षणिक प्रमाणपत्रे आणि छायाचित्रे",
    "secEducationPhotosDesc": "शैक्षणिक गुणपत्रिका आणि ३ पासपोर्ट आकाराची छायाचित्रे.",
    "titleEducationCert": "शैक्षणिक प्रमाणपत्रे व गुणपत्रिका",
    "descEducationCert": "उच्चतम पदवी प्रमाणपत्र, डिप्लोमा किंवा गुणपत्रिका.",
    "secPassportPhotos": "पासपोर्ट आकाराचे छायाचित्र",
    "descPassportPhotos": "अलीकडील १ पासपोर्ट आकाराचे छायाचित्र.",
    "titlePassportPhoto1": "कर्मचाऱ्याचे छायाचित्र",
    "titlePassportPhoto2": "छायाचित्र २",
    "titlePassportPhoto3": "छायाचित्र ३",
    "badgeUploaded": "अपलोड केले",
    "uploadedSuccess": "फाइल यशस्वीरित्या अपलोड झाली",
    "btnReplaceFile": "दस्तऐवज बदला",
    "secReferences": "व्यावसायिक संदर्भ",
    "secReferencesDesc": "मागील संस्थांमधील रिपोर्टिंग मॅनेजर्सचे संपर्क तपशील.",
    "secReferenceItem": "रिपोर्टिंग मॅनेजर",
    "lblManagerName": "मॅनेजरचे नाव",
    "lblCompany": "संस्था / कंपनी",
    "lblDesignation": "पद",
    "lblPhone": "फोन नंबर",
    "lblEmail": "ईमेल पत्ता",
    "lblRelationship": "रिपोर्टिंग नाते (उदा. थेट मॅनेजर)",
    "btnAddReference": "+ संदर्भ जोडा",
    "btnRemoveReference": "हटवा",
    "noReferencesYet": "अद्याप संदर्भ जोडलेले नाहीत. रिपोर्टिंग मॅनेजर जोडण्यासाठी '+ संदर्भ जोडा' वर क्लिक करा.",
    "secResidenceAddress": "निवासाचा पत्ता",
    "lblCurrentAddress": "सध्याचा पत्ता",
    "lblPermanentAddress": "कायमचा पत्ता",
    "secPreviousEmployment": "मागील नोकरीचे रेकॉर्ड",
    "secEducationAndPhotos": "शिक्षण आणि छायाचित्रे",
    "msgEnterAddress": "कृपया वैध निवासी पत्ता प्रविष्ट करा.",
    "catIdentity": "ओळख दस्तऐवज",
    "catEmployment": "रोजगार दस्तऐवज",
    "catEducation": "शिक्षण आणि पात्रता",
    "catReferences": "व्यावसायिक संदर्भ",
    "paneIdentityTitle": "ओळख आणि रहिवासी दस्तऐवज (स्वयंचलित OCR)",
    "paneIdentityDesc": "तुमच्या ऑनबोर्डिंग अर्जासाठी मूळ पॅन कार्ड, आधार कार्ड आणि रहिवासी पुरावा आवश्यक आहे. आमची स्वयंचलित OCR प्रणाली तुमची माहिती वाचून पडताळते.",
    "paneEmploymentTitle": "मागील नोकरीचे रेकॉर्ड (पर्यायी)",
    "paneEmploymentDesc": "मागील नियोक्त्याकडून नियुक्ती पत्र, कार्यमुक्त पत्र आणि मागील ३ महिन्यांच्या पगार स्लिप्स.",
    "paneEducationTitle": "शिक्षण आणि पात्रता (पर्यायी)",
    "paneEducationDesc": "कर्मचारी रेकॉर्डसाठी शैक्षणिक गुणपत्रिका आणि ३ पासपोर्ट आकाराची छायाचित्रे.",
    "paneReferencesTitle": "व्यावसायिक संदर्भ",
    "paneReferencesDesc": "पडताळणीसाठी मागील संस्थांमधील रिपोर्टिंग मॅनेजर्सचे संपर्क तपशील प्रदान करा.",
    "btnNextEmployment": "पुढे: रोजगार दस्तऐवज →",
    "btnBackIdentity": "← मागे: ओळख दस्तऐवज",
    "btnNextEducation": "पुढे: शिक्षण आणि पात्रता →",
    "btnBackEmployment": "← मागे: रोजगार दस्तऐवज",
    "btnNextReferences": "पुढे: संदर्भ",
    "btnBackEducation": "← मागे: शिक्षण आणि पात्रता",
    "secPaySlipsDesc": "मागील रोजगाराच्या शेवटच्या ३ महिन्यांच्या मासिक पगार स्लिप्स.",
    "descPaySlip1": "सर्वात अलीकडील महिन्याची पगार स्लिप",
    "descPaySlip2": "दुसऱ्या महिन्याची पगार स्लिप",
    "descPaySlip3": "तिसऱ्या महिन्याची पगार स्लिप",
    "btnUpload": "अपलोड",
    "btnCamera": "कॅमेरा",
    "tagAutomatedOCR": "स्वयंचलित OCR",
    "tagDirectUpload": "थेट फाइल अपलोड",
    "tagDirectPhoto": "थेट फोटो अपलोड",
    "guideAcceptedDocs": "स्वीकार्य फाईल स्वरूप: <strong>JPG, PNG, PDF</strong>",
    "guideMaxSize": "कमाल फाईल आकार: १५ MB",
    "guideAcceptedDocsWithMax": "स्वीकार्य फाईल स्वरूप: <strong>JPG, PNG, PDF</strong> &bull; कमाल फाईल आकार: १५ MB",
    "btnUploadDoc": "दस्तऐवज अपलोड करा",
    "btnTakePhoto": "फोटो काढा",
    "btnUploadCert": "प्रमाणपत्र अपलोड करा",
    "btnManualPAN": "✏️ पॅन तपशील स्वतः प्रविष्ट करा",
    "btnManualAadhaar": "✏️ आधार तपशील स्वतः प्रविष्ट करा",
    "btnManualResidence": "✏️ पत्ता स्वतः प्रविष्ट करा",
    "btnUploadShort": "अपलोड",
    "btnPhotoShort": "फोटो",
    "btnCameraShort": "कॅमेरा",
    "btnRetry": "पुन्हा प्रयत्न करा",
    "btnReuploadRetake": "🔄 पुन्हा अपलोड / पुन्हा फोटो घ्या",
    "errorTitleIncomplete": "माहिती निष्कर्षण अपूर्ण",
    "resultsHeadingPAN": "काढलेली पॅन माहिती",
    "resultsHeadingAadhaar": "काढलेली आधार माहिती",
    "resultsHeadingResidence": "काढलेला निवासी पत्ता तपशील",
    "resultsHeadingPermResidence": "काढलेला कायमचा निवासी पत्ता तपशील",
    "subtextAadhaar": "कृपया काळजीपूर्वक तपासा. गोपनीयता नियमांनुसार संपूर्ण आधार क्रमांक लपवला आहे.",
    "subtextResidence": "कृपया पत्ता, शहर, राज्य आणि ६-अंकी पिन कोड योग्य असल्याची खात्री करा.",
    "subtextPermResidence": "कृपया कायमचा पत्ता आणि पिन कोड योग्य असल्याची खात्री करा.",
    "labelSameAsCurrent": "कायमचा पत्ता सध्याच्या निवासी पत्त्यासारखाच आहे",
    "badgeSameAsCurrent": "✓ सध्याच्या पत्त्याशी जुळते",
    "headingPermanentSamePreview": "कायमच्या पत्त्यासाठी वापरलेला सध्याचा पत्ता",
    "msgPermanentWillMatchCurrent": "पडताळणी झाल्यानंतर तुमचा कायमचा पत्ता आपोआप सध्याच्या पत्त्याशी जुळेल.",
    "tagSameAsCurrent": "सध्याच्या पत्त्यासारखाच",
    "secPaySlipsTitle": "पगार पावत्या (मागील ३ महिने)",
    "paneAdditionalTitle": "अतिरिक्त तपशील: कर्मचारी छायाचित्र",
    "paneAdditionalDesc": "प्रश्नावलीवर जाण्यापूर्वी कृपया कर्मचारी नोंदीसाठी हलक्या पार्श्वभूमीसह एक अलीकडील पासपोर्ट आकाराचा फोटो अपलोड करा.",
    "secPassportPhotoTitle": "पासपोर्ट आकाराचे छायाचित्र (१ आवश्यक)",
    "descPassportPhotoStudio": "हलक्या पार्श्वभूमीसह एक अलीकडील समोरून काढलेला पासपोर्ट आकाराचा फोटो.",
    "docCompletionPhotoHint": "प्रश्नावलीवर जाण्यापूर्वी कृपया तुमचा फोटो अपलोड करा.",
    "btnAddEducationCert": "+ अतिरिक्त प्रमाणपत्र अपलोड करा",
    "btnNextAdditional": "पुढे: अतिरिक्त तपशील →",
    "docProcessing": "दस्तऐवज अपलोड आणि ओसीआरने विश्लेषण होत आहे...",
    "docUploading": "दस्तऐवज अपलोड होत आहे...",
    "certUploading": "प्रमाणपत्र अपलोड होत आहे...",
    "btnZoom1x": "१x",
    "btnZoom2x": "२x (क्लोज-अप)",
    "btnTorch": "⚡ टॉर्च",
    "btnTorchOn": "⚡ टॉर्च सुरू",
    "btnBack": "मागे",
    "msgConfirmIdentityDocsFirst": "कृपया पुढे जाण्यापूर्वी सर्व आवश्यक ओळख दस्तऐवज अपलोड आणि पुष्टी करा.",
    "msgConfirmIdentityDocsFirstWithMissing": "कृपया पुढे जाण्यापूर्वी आवश्यक ओळख दस्तऐवज अपलोड आणि पुष्टी करा: {missing}.",
    "msgUploadPhotoFirst": "कृपया प्रश्नावलीवर जाण्यापूर्वी तुमचा फोटो अपलोड करा.",
    "msgUploadCertFail": "प्रमाणपत्र अपलोड अयशस्वी झाले. कृपया पुन्हा प्रयत्न करा.",
    "fieldAddressLines": "पत्ता ओळी",
    "fieldVoterId": "मतदार ओळखपत्र / ईपीआयसी क्र.",
    "badgeExtractedReview": "काढले — तपशील तपासा",
    "badgeMismatch": "माहितीमध्ये विसंगती",
    "badgeVerified": "पडताळणी झाली",
    "badgeOcrFailed": "ओसीआर अयशस्वी",
    "mismatchDetectedTitle": "माहितीमध्ये तफावत आढळली",
    "mismatchDetectedSub": "कृपया काळजीपूर्वक पुनरावलोकन करा. आपण ही मूल्ये मॅन्युअली संपादित करू शकता किंवा दस्तऐवज अचूक असल्यास पुष्टी करू शकता.",
    "btnRestorePrevious": "मागील तपशील ठेवा",
    "btnChangeReplace": "🔄 बदला / पुनर्स्थित करा",
    "fileAttachedSuccess": "✓ अपलोड केले आणि ऑनबोर्डिंग अर्जासोबत जोडले",
    "btnViewFile": "👁️ पहा",
    "overallDocsCompletion": "एकूण दस्तऐवज पूर्णता",
    "overallDocsCount": "{uploaded} दस्तऐवज अपलोड केले ({done}/{total} आवश्यक पूर्ण)",
    "overallDocsPill": "{pct}% पूर्ण",
    "overallDocsReady": "आवश्यक दस्तऐवज तयार आहेत ✓",
    "overallDocsHint": "ओळख पडताळणी: आधार, पॅन आणि रहिवासी पुराव्याची स्वयंचलित OCR पडताळणी केली जाते.",
    "badgeOptionalEmp": "{done}/5 (पर्यायी)",
    "badgeUploadedOptional": "{count} अपलोड केले (पर्यायी)",
    "badgePhotoCount": "{done}/1 फोटो",
    "badgeAllPhotosStatus": "1 पैकी {done} अपलोड केले",
    "msgIdAndPhotoDone": "✓ आवश्यक ओळख दस्तऐवज आणि छायाचित्र पूर्ण झाले आहेत. आपण प्रश्नावलीकडे जाऊ शकता.",
    "msgIdRequiredBeforeProceed": "पुढे जाण्यापूर्वी ओळख दस्तऐवज अपलोड आणि पुष्टी करणे आवश्यक आहे.",
    "btnBackDocs": "मागे: कागदपत्रे",
    "placeholderAnswer": "तुमचे उत्तर टाइप करा किंवा बोला...",
    "certAdditionalSaved": "✓ अतिरिक्त पात्रता जतन केली",
    "btnRemove": "काढून टाका",
    "mismatchNameDetail": "अर्जावरील उमेदवाराचे नाव (\"{profName}\") {cardTitle} वरील नावापेक्षा (\"{docName}\") वेगळे आहे.",
    "mismatchPinDetail": "दस्तऐवजातून काढलेला पिन कोड ({docZip}) नोंदणीकृत पिन कोडपेक्षा ({profZip}) वेगळा आहे.",
    "placeholderHolderName": "उदा. राहुल शर्मा",
    "placeholderAddress": "फ्लॅट क्र., इमारत, रस्त्याचे नाव",
    "placeholderCity": "शहर / जिल्हा",
    "placeholderState": "राज्य",
    "placeholderPinCode": "६-अंकी पिन कोड",
    "uploadedFileDefault": "अपलोड केलेली फाईल",
    "badgeAllPhotosInitial": "१ पैकी ० अपलोड केले",
    "errNotPanCard": "प्रतिमा आयकर पॅन कार्ड दिसत नाही.",
    "errPanUnreadable": "पॅन कार्ड आढळले, परंतु पॅन क्रमांक स्पष्ट वाचता आला नाही. कृपया चांगल्या प्रकाशात पुन्हा फोटो काढा.",
    "errNotAadhaarCard": "प्रतिमा भारत सरकारचे आधार कार्ड दिसत नाही.",
    "errAadhaarUnreadable": "आधार कार्ड आढळले, परंतु आधार क्रमांक वाचता आला नाही. कृपया स्पष्ट प्रकाशात पुन्हा फोटो काढा.",
    "errNotResidenceProof": "प्रतिमा वैध रहिवासी पुरावा दिसत नाही (वीज बिल, पाणी बिल, गॅस बिल, भाडे करार, बँक स्टेटमेंट, किंवा पत्ता दस्तऐवज).",
    "errResidenceUnreadable": "रहिवासी पुरावा आढळला, परंतु पत्ता आणि पिन कोड स्पष्ट वाचता आला नाही. कृपया स्पष्ट फोटो पुन्हा काढा.",
    "errConfirmDocFields": "दस्तऐवज माहितीची पुष्टी होऊ शकली नाही.",
    "cameraStreamFail": "कॅमेरा सुरू करता आला नाही.",
    "msgNetRequestFailed": "नेटवर्क विनंती अयशस्वी. कृपया तुमचे इंटरनेट कनेक्शन तपासा.",
    "tagMasked": "[लपवलेला]",
    "catAdditional": "अतिरिक्त तपशील",
    "tagRequired": "आवश्यक",
    "tagOptional": "पर्यायी",
    "tagCompleted": "पूर्ण",
    "tagPending": "प्रलंबित",
    "tagPhoto": "फोटो",
    "tagDocsReady": "दस्तऐवज तयार आहेत",
    "badgeProcessing": "प्रक्रिया सुरू आहे...",
    "uploadFailed": "अपलोड अयशस्वी",
    "uploadSuccessful": "अपलोड यशस्वी",
    "btnReplaceDoc": "दस्तऐवज बदला",
    "btnRemoveDoc": "दस्तऐवज काढून टाका",
    "btnContinue": "पुढे जा",
    "btnPrevious": "मागील",
    "btnSaveContinue": "जतन करा आणि पुढे जा",
    "ariaUploadResidenceCurrent": "डिव्हाइसवरून सध्याचा रहिवासी पुरावा अपलोड करा",
    "ariaCameraResidenceCurrent": "कॅमेऱ्याने रहिवासी पुराव्याचा फोटो काढा",
    "ariaUploadResidencePerm": "डिव्हाइसवरून कायमचा रहिवासी पुरावा अपलोड करा",
    "ariaCameraResidencePerm": "कॅमेऱ्याने फोटो काढा",
    "docWizardStep": "दस्तऐवज {current} / {total}",
    "docWizardProgress": "दस्तऐवज विझार्ड प्रगती",
    "btnListenAgain": "पुन्हा ऐका",
    "ariaListenAgain": "सूचना मोठ्याने ऐका",
    "msgConfirmDocToContinue": "कृपया पुढे जाण्यापूर्वी या दस्तऐवजाचे तपशील पूर्ण करा आणि पुष्टी करा.",
    "msgConfirmPermAddressFirst": "कृपया पुढे जाण्यापूर्वी तुमच्या कायमस्वरूपी पत्त्याच्या पुराव्याची पुष्टी करा.",
    "msgPermanentAddressSameNote": "तुमचा कायमचा पत्ता तुमच्या पडताळलेल्या सध्याच्या पत्त्याप्रमाणेच राहील. वेगळा दस्तऐवज आवश्यक नाही.",
    "tagDocStepMandatory": "अनिवार्य",
    "tagDocStepOptional": "ऐच्छिक",
    "tagDocStepConfirmed": "पुष्टी केली",
    "catResidence": "पत्त्याची पडताळणी",
    "voice_Aadhaar": "कृपया तुमचे आधार कार्ड अपलोड करा. स्पष्ट फोटो काढा किंवा फाईल अपलोड करा.",
    "voice_PAN": "कृपया तुमचे पॅन कार्ड अपलोड करा. सर्व माहिती स्पष्ट दिसू द्या.",
    "voice_ResidenceProofCurrent": "कृपया तुमच्या सध्याच्या पत्त्याचा पुरावा अपलोड करा, जसे की वीज बिल किंवा मतदार ओळखपत्र.",
    "voice_ResidenceProofPermanent": "कृपया तुमच्या कायमस्वरूपी पत्त्याचा पुरावा अपलोड करा, किंवा तो सध्याच्या पत्त्यासारखाच असल्यास तसे निवडा.",
    "voice_AppointmentLetter": "कृपया तुमचे मागील नियुक्ती पत्र उपलब्ध असल्यास अपलोड करा. हे ऐच्छिक आहे.",
    "voice_RelievingLetter": "कृपया तुमचे मागील कार्यमुक्ती पत्र उपलब्ध असल्यास अपलोड करा. हे ऐच्छिक आहे.",
    "voice_PaySlip1": "कृपया तुमची सर्वात अलीकडील महिन्याची वेतन पावती उपलब्ध असल्यास अपलोड करा. हे ऐच्छिक आहे.",
    "voice_PaySlip2": "कृपया तुमची दुसऱ्या महिन्याची वेतन पावती उपलब्ध असल्यास अपलोड करा. हे ऐच्छिक आहे.",
    "voice_PaySlip3": "कृपया तुमची तिसऱ्या महिन्याची वेतन पावती उपलब्ध असल्यास अपलोड करा. हे ऐच्छिक आहे.",
    "voice_EducationCert": "कृपया तुमची शैक्षणिक प्रमाणपत्रे किंवा गुणपत्रिका उपलब्ध असल्यास अपलोड करा. हे ऐच्छिक आहे.",
    "voice_PassportPhoto1": "कृपया फिक्या पार्श्वभूमीवर असलेला तुमचा पासपोर्ट आकाराचा फोटो अपलोड करा.",
    "ariaCameraPreview": "कॅमेरा थेट पूर्वावलोकन",
    "lblDocPhotoCompulsory": "कागदपत्राचे छायाचित्र (अनिवार्य)",
    "hintDocPhotoCompulsory": "तपशील स्वतः नोंदवतानाही कागदपत्राचा स्पष्ट फोटो अपलोड करणे अनिवार्य आहे.",
    "msgPhotoCompulsory": "{doc} साठी फोटो अपलोड करणे अनिवार्य आहे. कृपया फोटो अपलोड करा किंवा काढा.",
    "badgePhotoAttached": "✓ फोटो जोडला आहे",
    "badgePhotoMissing": "⚠️ फोटो आवश्यक आहे",
    "btnConfirmPhoto": "✓ छायाचित्र निश्चित करा",
    "btnRetakePhoto": "🔄 पुन्हा घ्या / बदला",
    "btnUploadPhoto": "फोटो अपलोड करा",
    "badgePendingConfirm": "फोटो तयार आहे — खाली निश्चित करा",
    "photoReadyToUpload": "फोटो तयार आहे — तुम्ही निश्चित केल्यावर अपलोड केला जाईल."
  },
  "hi": {
    "pageTitle": "कर्मचारी ऑनबोर्डिंग — शीतल ज्वैलरी",
    "portalBrand": "शीतल ज्वैलरी",
    "btnChangeLang": "भाषा बदलें",
    "ariaChangeLang": "भाषा बदलें",
    "ariaOnboardingProgress": "ऑनबोर्डिंग प्रगति",
    "ariaCloseAlert": "सूचना बंद करें",
    "ariaCloseCamera": "कैमरा बंद करें",
    "ariaCloseModal": "पॉपअप बंद करें",
    "step1": "चरण 1: भाषा चयन",
    "step2": "चरण 2: साइन इन",
    "step3": "चरण 3: दस्तावेज़ अपलोड",
    "step4": "चरण 4: वॉइस प्रश्नोत्तरी",
    "step5": "चरण 5: समीक्षा और जमा करें",
    "stepCount": "/ 5",
    "counterOf": "का",
    "langHeading": "शीतल ज्वैलरी में आपका स्वागत है",
    "langSubheading": "आइए आपकी ऑनबोर्डिंग शुरू करें। जारी रखने के लिए अपनी पसंदीदा भाषा चुनें।",
    "authHeading": "अपना मोबाइल नंबर सत्यापित करें",
    "authSubheading": "अपनी कर्मचारी ऑनबोर्डिंग सुरक्षित रूप से शुरू करने के लिए अपना मोबाइल नंबर दर्ज करें।",
    "lblPhoneInput": "10-अंकों का मोबाइल नंबर",
    "phonePlaceholder": "9876543210",
    "phoneHint": "बिना शून्य या +91 के भारतीय मोबाइल नंबर दर्ज करें।",
    "btnSendOtp": "सत्यापन कोड भेजें →",
    "btnSendingOtp": "कोड भेजा जा रहा है...",
    "tagDevMode": "डेवलपमेंट मोड",
    "devOtpMessage": "डेवलपमेंट मोड: टेस्ट OTP <strong>123456</strong> का उपयोग करें। कोई SMS नहीं भेजा जाएगा।",
    "devOtpMessageWithCode": "डेवलपमेंट मोड: टेस्ट OTP <strong>{code}</strong> का उपयोग करें। कोई SMS नहीं भेजा जाएगा।",
    "lblOtpInput": "6-अंकों का कोड दर्ज करें",
    "btnChangePhone": "फोन बदलें",
    "ariaChangePhone": "फोन नंबर बदलें",
    "otpPlaceholder": "• • • • • •",
    "otpHint": "कोड 5 मिनट में समाप्त हो जाएगा। यह कोड किसी के साथ साझा न करें।",
    "btnVerifyOtp": "सत्यापित करें",
    "btnVerifying": "सत्यापित हो रहा है...",
    "btnResendOtp": "कोड दोबारा भेजें",
    "digilockerTitle": "🔒 डिजिलॉकर सत्यापन",
    "badgeComingSoon": "चरण 2 में उपलब्ध",
    "digilockerDesc": "डिजिलॉकर के माध्यम से सीधा सत्यापन उत्पादन API क्रेडेंशियल अधिकृत होने पर सक्षम किया जाएगा। चरण 1 के लिए मोबाइल OTP आवश्यक है।",
    "docHeading": "पहचान और दस्तावेज़ सत्यापन",
    "docSubheading": "अपने दस्तावेज़ सुरक्षित रूप से अपलोड करें। हम आपके पहचान और निवास दस्तावेज़ों से जानकारी स्वचालित रूप से पढ़कर सत्यापित करेंगे।",
    "docTipPrefix": "सुझाव:",
    "docTip": "दस्तावेज़ को समतल रखें, चकाचौंध से बचें और सुनिश्चित करें कि सभी कोने और पाठ स्पष्ट हैं।",
    "titleAadhaar": "मूल आधार कार्ड",
    "descAadhaar": "सामने का भाग जिसमें आपका फोटो, नाम, जन्म तिथि, लिंग और आधार नंबर दिखाई दे रहा हो।",
    "titlePAN": "मूल पैन कार्ड",
    "descPAN": "अपना मूल पैन कार्ड अपलोड करें। हमारा OCR सत्यापन के लिए आपका 10-वर्णों का पैन नंबर और पूरा नाम निकालता है।",
    "docAccepted": "स्वीकार्य फ़ाइल प्रारूप:",
    "docAcceptedFormats": "स्वीकार्य फ़ाइल प्रारूप: <strong>JPG, PNG, PDF</strong>",
    "docMaxSize": "अधिकतम फ़ाइल आकार: 15 MB",
    "btnUploadFileText": "फ़ाइल चुनें",
    "btnTakePhotoText": "फोटो लें",
    "ariaUploadAadhaar": "डिवाइस से आधार फ़ाइल अपलोड करें",
    "ariaCameraAadhaar": "कैमरे से आधार फोटो लें",
    "ariaUploadPAN": "डिवाइस से पैन फ़ाइल अपलोड करें",
    "ariaCameraPAN": "कैमरे से पैन फोटो लें",
    "progressUploading": "दस्तावेज़ अपलोड और विश्लेषण जारी है...",
    "resultsHeading": "निकाला गया विवरण",
    "resultsSubtext": "कृपया विवरण की सावधानीपूर्वक पुष्टि करें।",
    "resultsSubtextPAN": "कृपया सत्यापित करें कि सभी अक्षर आपके वास्तविक कार्ड से मेल खाते हैं।",
    "fieldAadhaarNumber": "आधार नंबर",
    "fieldPANNumber": "पैन नंबर",
    "fieldName": "कार्ड पर नाम",
    "fieldDOB": "जन्म तिथि",
    "fieldGender": "लिंग",
    "fieldFatherName": "पिता का नाम",
    "tagOCRRead": "पढ़ा गया",
    "tagMissing": "अनुपलब्ध",
    "tagUncertain": "समीक्षा आवश्यक",
    "tagConfirmed": "पुष्टीकृत",
    "tagUserEdited": "संपादित",
    "tagNotDetected": "[प्राप्त नहीं हुआ]",
    "uncertaintyWarning": "⚠️ कुछ विवरण पूरी सटीकता से नहीं पढ़े जा सके। पुष्टि करने से पहले 'मान सुधारें' से जांच लें।",
    "btnConfirmDetails": "✔ इन विवरणों की पुष्टि करें",
    "btnEditValues": "✏️ मान सुधारें",
    "btnReupload": "पुनः अपलोड करें",
    "errorTitleExtraction": "विवरण अधूरा रहा",
    "btnTryAgain": "पुनः प्रयास करें",
    "btnEnterManually": "स्वयं दर्ज करें",
    "btnContinueToQuestions": "प्रश्नावली पर आगे बढ़ें →",
    "docCompletionHint": "आगे बढ़ने से पहले आधार और पैन दोनों दस्तावेज़ों की पुष्टि करना अनिवार्य है।",
    "docCompletionReady": "✓ दोनों दस्तावेज़ पुष्टीकृत हैं! आगे बढ़ने के लिए तैयार।",
    "badgeNotUploaded": "अपलोड नहीं हुआ",
    "badgeExtracted": "निकाला गया",
    "badgeNeedsReupload": "पुनः अपलोड आवश्यक",
    "badgeConfirmed": "उम्मीदवार द्वारा पुष्टीकृत",
    "badgeManuallyEntered": "स्वयं दर्ज किया गया",
    "detailsConfirmedCandidate": "उम्मीदवार द्वारा विवरण पुष्टीकृत",
    "btnChange": "बदलें",
    "cameraModalTitle": "दस्तावेज़ की फोटो लें",
    "takePhotoTitle": "फोटो लें — {docType} कार्ड",
    "cameraOverlayText": "दस्तावेज़ को फ्रेम के अंदर रखें",
    "cameraCroppedPreview": "क्रॉप किया गया दस्तावेज़ फोटो",
    "cameraFocusHint": "💡 फोन को २०-२५ सेमी दूर रखें। फोकस के लिए स्क्रीन पर टैप करें।",
    "cameraErrorText": "कैमरा उपलब्ध नहीं हो सका।",
    "cameraPermissionDenied": "कैमरा अनुमति अस्वीकृत कर दी गई थी। कृपया ब्राउज़र सेटिंग्स में कैमरा एक्सेस की अनुमति दें।",
    "cameraNotFound": "आपके डिवाइस पर कोई कैमरा नहीं मिला। कृपया 'फ़ाइल चुनें' बटन का उपयोग करें।",
    "btnSnapPhoto": "📸 फोटो लें",
    "btnCancel": "रद्द करें",
    "btnRetake": "🔄 दोबारा लें",
    "btnUseSnapshot": "यह फोटो उपयोग करें →",
    "manualModalTitle": "निकाले गए विवरण संपादित करें",
    "btnSaveConfirm": "सहेजें और पुष्टि करें",
    "lblAadhaarNum": "12-अंकों का आधार नंबर",
    "lblAadhaarHint": "वेरहोफ गणितीय चेक डिजिट एल्गोरिथम के अनुसार मान्य होना चाहिए।",
    "lblPANNum": "10-वर्णों का पैन नंबर",
    "lblPANHint": "प्रारूप: 5 अक्षर, 4 अंक, 1 अक्षर।",
    "lblName": "पूरा नाम",
    "lblNameAadhaarHint": "जैसा आधार पर लिखा है",
    "lblNamePANHint": "जैसा पैन कार्ड पर लिखा है",
    "lblDOB": "जन्म तिथि (DD/MM/YYYY)",
    "lblGender": "लिंग",
    "lblFatherName": "पिता का नाम",
    "optSelect": "-- चुनें --",
    "optMale": "पुरुष",
    "optFemale": "महिला",
    "optOther": "अन्य",
    "questionHeading": "अतिरिक्त जानकारी",
    "questionSubheading": "हम केवल वही विवरण पूछते हैं जो आपके दस्तावेज़ों पर उपलब्ध नहीं हैं। आप बोलकर या लिखकर उत्तर दे सकते हैं।",
    "lblRepeatQuestion": "प्रश्न दोहराएं",
    "ariaRepeatQuestion": "प्रश्न जोर से सुनें",
    "ariaMicButton": "वॉइस इनपुट प्रारंभ करें",
    "micTapToSpeak": "बोलने के लिए माइक दबाएं",
    "micListening": "सुन रहे हैं... अब बोलें।",
    "audioPlaying": "🔊 ऑडियो चल रहा है...",
    "speechUnsupported": "इस ब्राउज़र में स्पीच रिकॉग्निशन समर्थित नहीं है। कृपया उत्तर टाइप करें।",
    "micHeard": "सुना: {text}",
    "micErrorRetry": "स्पष्ट नहीं सुना जा सका। पुनः प्रयास करें या टाइप करें।",
    "answerPlaceholder": "माइक में बोलें या यहाँ लिखें...",
    "lblYourAnswer": "आपका उत्तर",
    "loadingQuestion": "प्रश्न लोड हो रहा है...",
    "btnPrev": "← पीछे",
    "btnNext": "आगे बढ़ें →",
    "discrepancyTitle": "⚠️ अंतर पाया गया",
    "discrepancyDesc": "आपका बोला या लिखा गया उत्तर आपके दस्तावेज़ से भिन्न है। हम कौन सा मान दर्ज करें?",
    "discrepancyDocLabel": "दस्तावेज़ का मान:",
    "discrepancyCandidateLabel": "आपका दर्ज किया गया मान:",
    "discrepancyReasonLabel": "अंतर का कारण (वैकल्पिक):",
    "discrepancyReasonPlaceholder": "उदा. पुराने पहचान पत्र में गलती",
    "reviewHeading": "अपने आवेदन की समीक्षा करें",
    "reviewSubheading": "अंतिम रूप से जमा करने से पहले कृपया अपनी पहचान और प्रश्नों के उत्तर जांच लें।",
    "secIdentityDocs": "🪪 पहचान दस्तावेज़",
    "secResponses": "📋 प्रश्नोत्तरी उत्तर",
    "personalDetails": "👤 व्यक्तिगत विवरण",
    "candidateName": "उम्मीदवार का नाम",
    "contactInfo": "📞 संपर्क और अतिरिक्त जानकारी",
    "mobileNumber": "मोबाइल नंबर",
    "btnEdit": "संपादित करें",
    "btnFinalSubmit": "✔ आवेदन जमा करें",
    "btnFinalSubmitting": "जमा हो रहा है...",
    "statusPendingBadge": "स्थिति: आवेदन सफलतापूर्वक जमा हुआ",
    "successHeading": "आवेदन सफलतापूर्वक जमा हुआ!",
    "successSubheading": "शीतल ज्वैलरी में आपका स्वागत है! आपके ऑनबोर्डिंग दस्तावेज और विवरण सफलतापूर्वक जमा कर दिए गए हैं।",
    "empIdLabel": "आवेदन संदर्भ संख्या:",
    "successNote": "कृपया अपनी संदर्भ संख्या संभाल कर रखें। आपके विवरण और दस्तावेज़ दर्ज कर लिए गए हैं।",
    "ttsUnsupported": "⚠️ आपके ब्राउज़र में हिन्दी आवाज़ (TTS) स्थापित नहीं है। प्रश्न स्क्रीन पर लिखे हुए हैं।",
    "ttsSupported": "🔊 वॉइस कथन सक्षम है।",
    "invalidFileType": "कृपया एक मान्य फ़ाइल (JPG, PNG) या PDF दस्तावेज़ अपलोड करें।",
    "fileTooLarge": "फ़ाइल का आकार 15 MB की अधिकतम सीमा से अधिक है।",
    "docProcessSuccess": "दस्तावेज़ सफलतापूर्वक संसाधित हो गया।",
    "docProcessFail": "दस्तावेज़ पढ़ने में असमर्थ। कृपया विवरण सुधारें या दोबारा प्रयास करें।",
    "bothDocsRequired": "आगे बढ़ने से पहले आधार और पैन दोनों दस्तावेज़ों की पुष्टि करना अनिवार्य है।",
    "sessionExpired": "आपका सत्र समाप्त हो गया है। कृपया पुनः साइन इन करें।",
    "cameraDenied": "कैमरा अनुमति अस्वीकृत कर दी गई थी। कृपया ब्राउज़र सेटिंग्स में कैमरा एक्सेस की अनुमति दें।",
    "msgValidPhone": "कृपया 6, 7, 8 या 9 से शुरू होने वाला मान्य 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।",
    "msgValidOtp": "कृपया पूरा 6-अंकों का सत्यापन कोड दर्ज करें।",
    "msgInvalidOtp": "अमान्य सत्यापन कोड। कृपया जांचें और पुनः प्रयास करें।",
    "msgSendOtpFail": "सत्यापन कोड भेजने में विफल।",
    "msgNetError": "नेटवर्क कनेक्शन त्रुटि: {error}",
    "msgVerifyError": "सत्यापन त्रुटि: {error}",
    "msgNoDocData": "पुष्टि के लिए कोई डेटा नहीं मिला। कृपया पहले अपलोड या संपादित करें।",
    "msgEnterAadhaar": "कृपया आधार नंबर दर्ज करें।",
    "msgEnterValidPAN": "कृपया मान्य 10-वर्णों का पैन नंबर दर्ज करें (उदा. ABCDE1234F)।",
    "msgAnswerRequired": "आगे बढ़ने से पहले कृपया बोलकर या लिखकर उत्तर दें।",
    "msgInvalidEmail": "कृपया मान्य ईमेल पता दर्ज करें (उदा. name@example.com)।",
    "msgQuestionsLoadFail": "प्रश्नावली के प्रश्न लोड नहीं किए जा सके।",
    "msgSubmissionFail": "आवेदन जमा करना विफल रहा।",
    "msgDocBlurry": "छवि स्पष्ट न होने के कारण सभी विवरण पढ़े नहीं जा सके।",
    "msgDocConfirmNetworkError": "दस्तावेज़ पुष्टि के दौरान नेटवर्क त्रुटि: {error}",
    "msgDocSaveError": "दस्तावेज़ सहेजने में त्रुटि: {error}",
    "msgDocValidationFail": "दर्ज किए गए दस्तावेज़ विवरणों का सत्यापन विफल रहा।",
    "msgRateLimitWait": "बहुत अधिक प्रयास। सुरक्षा के लिए, कृपया पुनः प्रयास करने से पहले 15 मिनट प्रतीक्षा करें।",
    "msgAccountLocked": "बार-बार असफल प्रयासों के कारण खाता अस्थायी रूप से लॉक कर दिया गया है। कृपया बाद में पुनः प्रयास करें।",
    "msgReviewLoadFail": "उम्मीदवार का विवरण लोड नहीं किया जा सका।",
    "field_full_name": "पूरा नाम",
    "field_date_of_birth": "जन्म तिथि",
    "field_gender": "लिंग",
    "field_address": "निवास का पता",
    "field_city": "शहर",
    "field_state": "राज्य",
    "field_zip_code": "पिन कोड",
    "field_emergency_contact": "आपातकालीन संपर्क नंबर",
    "field_marital_status": "वैवाहिक स्थिति",
    "field_blood_group": "रक्त समूह",
    "field_email_id": "ईमेल पता",
    "portalSubbrand": "कर्मचारी ऑनबोर्डिंग पोर्टल",
    "portalSecurityBadge": "256-बिट सुरक्षित एन्क्रिप्शन",
    "stepNodeLang": "भाषा",
    "stepNodeAuth": "सत्यापन",
    "stepNodeDocs": "दस्तावेज़",
    "stepNodeQuestions": "प्रश्नावली",
    "stepNodeReview": "समीक्षा",
    "questionSectionPill": "अपूर्ण विवरण",
    "copyReference": "संदर्भ कॉपी करें",
    "referenceCopied": "कॉपी हो गया!",
    "resendInSeconds": "{seconds} सेकंड में कोड पुनः भेजें",
    "dragDropText": "फ़ाइल यहाँ खींचें और छोड़ें, या",
    "dropToUpload": "अपलोड करने के लिए फ़ाइल छोड़ें",
    "secIdentityResidence": "पहचान और निवास प्रमाण (स्वचालित ओसीआर)",
    "titleResidenceProofCurrent": "वर्तमान निवास प्रमाण",
    "descResidenceProofCurrent": "बिजली बिल, गैस बिल, पानी बिल, बैंक स्टेटमेंट या मतदाता पहचान पत्र जिसमें आपका वर्तमान आवासीय पता दिखाई दे रहा हो।",
    "chkSameAsCurrent": "स्थायी पता वर्तमान आवासीय पते के समान है",
    "titleResidenceProofPermanent": "स्थायी निवास प्रमाण",
    "descResidenceProofPermanent": "सरकारी दस्तावेज़, मतदाता पहचान पत्र या उपयोगिता बिल जिसमें आपका स्थायी आवासीय पता दिखाई दे रहा हो।",
    "resultsSubtextResidence": "कृपया पता, शहर, राज्य और 6-अंकीय पिन कोड सत्यापित करें।",
    "fieldHolderName": "दस्तावेज़ धारक का नाम",
    "fieldAddress": "सड़क / परिसर का पता",
    "fieldCity": "शहर / ज़िला",
    "fieldState": "राज्य",
    "fieldPinCode": "पिन कोड",
    "secEmploymentDocs": "पूर्व रोज़गार दस्तावेज़",
    "secEmploymentDesc": "पूर्व नियोक्ता से नियुक्ति पत्र, रिलीविंग पत्र और पिछले 3 महीनों की वेतन पर्ची।",
    "titleAppointmentLetter": "नियुक्ति पत्र",
    "descAppointmentLetter": "पूर्व संस्थान द्वारा जारी नियुक्ति या प्रस्ताव पत्र।",
    "titleRelievingLetter": "कार्यमुक्ति पत्र",
    "descRelievingLetter": "पूर्व नियोक्ता द्वारा जारी कार्यमुक्ति या अनुभव पत्र।",
    "secPaySlips": "वेतन पर्चियां (पिछले 3 महीने)",
    "descPaySlips": "पूर्व रोज़गार के पिछले 3 महीनों की वेतन पर्चियां।",
    "titlePaySlip1": "वेतन पर्ची — माह 1",
    "titlePaySlip2": "वेतन पर्ची — माह 2",
    "titlePaySlip3": "वेतन पर्ची — माह 3",
    "secEducationPhotos": "शैक्षणिक प्रमाण पत्र और तस्वीरें",
    "secEducationPhotosDesc": "शैक्षणिक अंक पत्र और 3 पासपोर्ट आकार की तस्वीरें।",
    "titleEducationCert": "शैक्षणिक प्रमाण पत्र और अंकतालिकाएं",
    "descEducationCert": "उच्चतम योग्यता डिग्री, डिप्लोमा या अंक तालिका।",
    "secPassportPhotos": "पासपोर्ट आकार की तस्वीर",
    "descPassportPhotos": "हाल ही की एक पासपोर्ट आकार की तस्वीर।",
    "titlePassportPhoto1": "कर्मचारी का फोटो",
    "titlePassportPhoto2": "तस्वीर 2",
    "titlePassportPhoto3": "तस्वीर 3",
    "badgeUploaded": "अपलोड हुआ",
    "uploadedSuccess": "फ़ाइल सफलतापूर्वक अपलोड हो गई",
    "btnReplaceFile": "दस्तावेज़ बदलें",
    "secReferences": "व्यावसायिक संदर्भ",
    "secReferencesDesc": "पिछले संस्थानों के रिपोर्टिंग प्रबंधकों के संपर्क विवरण।",
    "secReferenceItem": "रिपोर्टिंग प्रबंधक",
    "lblManagerName": "प्रबंधक का नाम",
    "lblCompany": "संस्थान / कंपनी",
    "lblDesignation": "पद",
    "lblPhone": "फ़ोन नंबर",
    "lblEmail": "ईमेल पता",
    "lblRelationship": "रिपोर्टिंग संबंध (जैसे प्रत्यक्ष प्रबंधक)",
    "btnAddReference": "+ संदर्भ जोड़ें",
    "btnRemoveReference": "हटाएं",
    "noReferencesYet": "अभी तक कोई संदर्भ नहीं जोड़ा गया। रिपोर्टिंग प्रबंधक जोड़ने के लिए '+ संदर्भ जोड़ें' पर क्लिक करें।",
    "secResidenceAddress": "निवास का पता",
    "lblCurrentAddress": "वर्तमान पता",
    "lblPermanentAddress": "स्थायी पता",
    "secPreviousEmployment": "पूर्व रोज़गार रिकॉर्ड",
    "secEducationAndPhotos": "शिक्षा और तस्वीरें",
    "msgEnterAddress": "कृपया वैध निवास का पता दर्ज करें।",
    "catIdentity": "पहचान संबंधी दस्तावेज़",
    "catEmployment": "रोजगार संबंधी दस्तावेज़",
    "catEducation": "शिक्षा और योग्यताएँ",
    "catReferences": "व्यावसायिक संदर्भ",
    "paneIdentityTitle": "पहचान और निवास दस्तावेज़ (स्वचालित OCR)",
    "paneIdentityDesc": "मूल पैन कार्ड, आधार कार्ड और निवास प्रमाण आपके ऑनबोर्डिंग आवेदन के लिए अनिवार्य हैं। हमारा स्वचालित OCR आपकी जानकारी को निकालता और सत्यापित करता है।",
    "paneEmploymentTitle": "पूर्व रोज़गार रिकॉर्ड (वैकल्पिक)",
    "paneEmploymentDesc": "पिछले नियोक्ता से नियुक्ति पत्र, कार्यमुक्ति पत्र और पिछले 3 महीनों की वेतन पर्चियां।",
    "paneEducationTitle": "शिक्षा और योग्यताएं (वैकल्पिक)",
    "paneEducationDesc": "कर्मचारी रिकॉर्ड के लिए शैक्षिक अंकतालिका और 3 पासपोर्ट आकार की तस्वीरें।",
    "paneReferencesTitle": "व्यावसायिक संदर्भ",
    "paneReferencesDesc": "सत्यापन के लिए पिछले संगठनों के रिपोर्टिंग प्रबंधकों के संपर्क विवरण प्रदान करें।",
    "btnNextEmployment": "आगे बढ़ें: रोजगार संबंधी दस्तावेज़ →",
    "btnBackIdentity": "← पीछे: पहचान संबंधी दस्तावेज़",
    "btnNextEducation": "आगे बढ़ें: शिक्षा और योग्यताएँ →",
    "btnBackEmployment": "← पीछे: रोजगार संबंधी दस्तावेज़",
    "btnNextReferences": "आगे: संदर्भ",
    "btnBackEducation": "← पीछे: शिक्षा और योग्यताएँ",
    "secPaySlipsDesc": "पिछले रोज़गार के पिछले 3 महीनों की मासिक वेतन पर्चियां।",
    "descPaySlip1": "हाल ही के महीने की वेतन पर्ची",
    "descPaySlip2": "दूसरे महीने की वेतन पर्ची",
    "descPaySlip3": "तीसरे महीने की वेतन पर्ची",
    "btnUpload": "अपलोड",
    "btnCamera": "कैमरा",
    "tagAutomatedOCR": "स्वचालित OCR",
    "tagDirectUpload": "सीधा फ़ाइल अपलोड",
    "tagDirectPhoto": "सीधा फोटो अपलोड",
    "guideAcceptedDocs": "स्वीकार्य फ़ाइल प्रारूप: <strong>JPG, PNG, PDF</strong>",
    "guideMaxSize": "अधिकतम फ़ाइल आकार: 15 MB",
    "guideAcceptedDocsWithMax": "स्वीकार्य फ़ाइल प्रारूप: <strong>JPG, PNG, PDF</strong> &bull; अधिकतम फ़ाइल आकार: 15 MB",
    "btnUploadDoc": "दस्तावेज़ अपलोड करें",
    "btnTakePhoto": "फोटो लें",
    "btnUploadCert": "प्रमाणपत्र अपलोड करें",
    "btnManualPAN": "✏️ पैन विवरण स्वयं दर्ज करें",
    "btnManualAadhaar": "✏️ आधार विवरण स्वयं दर्ज करें",
    "btnManualResidence": "✏️ पता स्वयं दर्ज करें",
    "btnUploadShort": "अपलोड",
    "btnPhotoShort": "फोटो",
    "btnCameraShort": "कैमरा",
    "btnRetry": "पुनः प्रयास करें",
    "btnReuploadRetake": "🔄 पुनः अपलोड / पुनः खींचें",
    "errorTitleIncomplete": "जानकारी निष्कर्षण अधूरा",
    "resultsHeadingPAN": "निकाली गई पैन जानकारी",
    "resultsHeadingAadhaar": "निकाली गई आधार जानकारी",
    "resultsHeadingResidence": "निकाला गया निवास पता विवरण",
    "resultsHeadingPermResidence": "निकाला गया स्थायी पता विवरण",
    "subtextAadhaar": "कृपया ध्यानपूर्वक जांचें। गोपनीयता नियमों के अनुसार आधार संख्या आंशिक रूप से छिपाई गई है।",
    "subtextResidence": "कृपया सत्यापित करें कि पता, शहर, राज्य और 6-अंकीय पिन कोड सही हैं।",
    "subtextPermResidence": "कृपया सत्यापित करें कि स्थायी पता और पिन कोड सही हैं।",
    "labelSameAsCurrent": "स्थायी पता वर्तमान आवासीय पते के समान है",
    "badgeSameAsCurrent": "✓ वर्तमान पते से मेल खाता है",
    "headingPermanentSamePreview": "स्थायी पते के लिए उपयोग किया गया वर्तमान पता",
    "msgPermanentWillMatchCurrent": "सत्यापित होने के बाद आपका स्थायी पता स्वचालित रूप से वर्तमान पते से मेल खाएगा।",
    "tagSameAsCurrent": "वर्तमान पते के समान",
    "secPaySlipsTitle": "वेतन पर्चियां (पिछले 3 माह)",
    "paneAdditionalTitle": "अतिरिक्त विवरण: कर्मचारी का फोटो",
    "paneAdditionalDesc": "प्रश्नावली पर जाने से पहले कृपया कर्मचारी रिकॉर्ड के लिए हल्के बैकग्राउंड वाली एक हालिया पासपोर्ट साइज फोटो अपलोड करें।",
    "secPassportPhotoTitle": "पासपोर्ट आकार का फोटो (1 आवश्यक)",
    "descPassportPhotoStudio": "हल्के बैकग्राउंड वाली सामने से ली गई एक हालिया पासपोर्ट साइज फोटो।",
    "docCompletionPhotoHint": "प्रश्नावली पर जाने से पहले कृपया अपना फोटो अपलोड करें।",
    "btnAddEducationCert": "+ अतिरिक्त प्रमाण पत्र अपलोड करें",
    "btnNextAdditional": "आगे बढ़ें: अतिरिक्त जानकारी →",
    "docProcessing": "दस्तावेज़ अपलोड और ओसीआर विश्लेषण हो रहा है...",
    "docUploading": "दस्तावेज़ अपलोड हो रहा है...",
    "certUploading": "प्रमाणपत्र अपलोड हो रहा है...",
    "btnZoom1x": "1x",
    "btnZoom2x": "2x (क्लोज़-अप)",
    "btnTorch": "⚡ टॉर्च",
    "btnTorchOn": "⚡ टॉर्च चालू",
    "btnBack": "पीछे",
    "msgConfirmIdentityDocsFirst": "कृपया आगे बढ़ने से पहले सभी आवश्यक पहचान दस्तावेज़ अपलोड और पुष्टि करें।",
    "msgConfirmIdentityDocsFirstWithMissing": "कृपया आगे बढ़ने से पहले आवश्यक पहचान दस्तावेज़ अपलोड और पुष्टि करें: {missing}.",
    "msgUploadPhotoFirst": "कृपया प्रश्नावली पर जाने से पहले अपना फोटो अपलोड करें।",
    "msgUploadCertFail": "प्रमाणपत्र अपलोड विफल रहा। कृपया पुनः प्रयास करें।",
    "fieldAddressLines": "पते की पंक्तियां",
    "fieldVoterId": "मतदाता पहचान पत्र / ईपिक संख्या",
    "badgeExtractedReview": "निकाला गया — विवरण जांचें",
    "badgeMismatch": "जानकारी में अंतर",
    "badgeVerified": "सत्यापित",
    "badgeOcrFailed": "ओसीआर विफल",
    "mismatchDetectedTitle": "जानकारी में विसंगति पाई गई",
    "mismatchDetectedSub": "कृपया ध्यानपूर्वक समीक्षा करें। आप इन मानों को मैन्युअल रूप से संपादित कर सकते हैं या दस्तावेज़ सही होने पर पुष्टि कर सकते हैं।",
    "btnRestorePrevious": "पिछला विवरण रखें",
    "btnChangeReplace": "🔄 बदलें / पुनः अपलोड करें",
    "fileAttachedSuccess": "✓ अपलोड किया गया और ऑनबोर्डिंग आवेदन से संलग्न है",
    "btnViewFile": "👁️ देखें",
    "overallDocsCompletion": "दस्तावेज़ अपलोड की कुल स्थिति",
    "overallDocsCount": "{uploaded} दस्तावेज़ अपलोड किए गए ({done}/{total} अनिवार्य पूर्ण)",
    "overallDocsPill": "{pct}% पूर्ण",
    "overallDocsReady": "अनिवार्य दस्तावेज़ तैयार हैं ✓",
    "overallDocsHint": "पहचान सत्यापन: आधार, पैन और निवास प्रमाण का स्वचालित OCR सत्यापन होता है।",
    "badgeOptionalEmp": "{done}/5 (वैकल्पिक)",
    "badgeUploadedOptional": "{count} अपलोड हुआ (वैकल्पिक)",
    "badgePhotoCount": "{done}/1 फोटो",
    "badgeAllPhotosStatus": "1 में से {done} अपलोड हुआ",
    "msgIdAndPhotoDone": "✓ आवश्यक पहचान दस्तावेज़ और फोटो पूर्ण हो चुके हैं। आप प्रश्नावली पर आगे बढ़ सकते हैं।",
    "msgIdRequiredBeforeProceed": "आगे बढ़ने से पहले पहचान दस्तावेज़ अपलोड और पुष्टि किए जाने चाहिए।",
    "btnBackDocs": "पीछे: दस्तावेज़",
    "placeholderAnswer": "अपना उत्तर टाइप करें या बोलें...",
    "certAdditionalSaved": "✓ अतिरिक्त योग्यता सहेजी गई",
    "btnRemove": "दस्तावेज़ हटाएं",
    "mismatchNameDetail": "आवेदन पर उम्मीदवार का नाम (\"{profName}\") {cardTitle} पर दर्ज नाम (\"{docName}\") से भिन्न है।",
    "mismatchPinDetail": "दस्तावेज़ से निकाला गया पिन कोड ({docZip}) पंजीकृत पिन कोड ({profZip}) से भिन्न है।",
    "placeholderHolderName": "उदा. राहुल शर्मा",
    "placeholderAddress": "फ्लैट सं., इमारत, सड़क का नाम",
    "placeholderCity": "शहर / ज़िला",
    "placeholderState": "राज्य",
    "placeholderPinCode": "6-अंकीय पिन कोड",
    "uploadedFileDefault": "अपलोड की गई फ़ाइल",
    "badgeAllPhotosInitial": "1 में से 0 अपलोड हुआ",
    "errNotPanCard": "छवि आयकर पैन कार्ड प्रतीत नहीं होती है।",
    "errPanUnreadable": "पैन कार्ड पहचाना गया, लेकिन पैन नंबर स्पष्ट रूप से नहीं पढ़ा जा सका। कृपया बेहतर प्रकाश में पुनः फोटो लें।",
    "errNotAadhaarCard": "छवि भारत सरकार का आधार कार्ड प्रतीत नहीं होती है।",
    "errAadhaarUnreadable": "आधार कार्ड पहचाना गया, लेकिन आधार नंबर पढ़ा नहीं जा सका। कृपया स्पष्ट प्रकाश में पुनः फोटो लें।",
    "errNotResidenceProof": "छवि एक मान्य निवास प्रमाण दस्तावेज़ प्रतीत नहीं होती है (बिजली बिल, पानी का बिल, गैस बिल, किराया समझौता, बैंक स्टेटमेंट, या पता दस्तावेज़)।",
    "errResidenceUnreadable": "निवास प्रमाण पहचाना गया, लेकिन पता और पिन कोड स्पष्ट रूप से नहीं पढ़ा जा सका। कृपया स्पष्ट फोटो पुनः लें।",
    "errConfirmDocFields": "दस्तावेज़ विवरण की पुष्टि नहीं की जा सकी।",
    "cameraStreamFail": "कैमरा स्ट्रीम प्राप्त करने में असमर्थ।",
    "msgNetRequestFailed": "नेटवर्क अनुरोध विफल रहा। कृपया अपना इंटरनेट कनेक्शन जांचें।",
    "tagMasked": "[छिपाया गया]",
    "catAdditional": "अतिरिक्त जानकारी",
    "tagRequired": "अनिवार्य",
    "tagOptional": "वैकल्पिक",
    "tagCompleted": "पूर्ण",
    "tagPending": "लंबित",
    "tagPhoto": "फोटो",
    "tagDocsReady": "दस्तावेज़ तैयार हैं",
    "badgeProcessing": "प्रोसेसिंग...",
    "uploadFailed": "अपलोड विफल",
    "uploadSuccessful": "अपलोड सफल",
    "btnReplaceDoc": "दस्तावेज़ बदलें",
    "btnRemoveDoc": "दस्तावेज़ हटाएं",
    "btnContinue": "जारी रखें",
    "btnPrevious": "पिछला",
    "btnSaveContinue": "सहेजें और जारी रखें",
    "ariaUploadResidenceCurrent": "डिवाइस से वर्तमान निवास प्रमाण अपलोड करें",
    "ariaCameraResidenceCurrent": "कैमरे से वर्तमान निवास प्रमाण फोटो लें",
    "ariaUploadResidencePerm": "डिवाइस से स्थायी निवास प्रमाण अपलोड करें",
    "ariaCameraResidencePerm": "कैमरे से फोटो लें",
    "docWizardStep": "दस्तावेज़ {current} / {total}",
    "docWizardProgress": "दस्तावेज़ विज़ार्ड प्रगति",
    "btnListenAgain": "पुनः सुनें",
    "ariaListenAgain": "निर्देश को बोलकर सुनें",
    "msgConfirmDocToContinue": "कृपया आगे बढ़ने से पहले इस दस्तावेज़ के विवरण की पुष्टि करें।",
    "msgConfirmPermAddressFirst": "कृपया आगे बढ़ने से पहले अपने स्थायी पते के प्रमाण की पुष्टि करें।",
    "msgPermanentAddressSameNote": "आपका स्थायी पता आपके सत्यापित वर्तमान आवासीय पते के समान रहेगा। अलग दस्तावेज़ की आवश्यकता नहीं है।",
    "tagDocStepMandatory": "अनिवार्य",
    "tagDocStepOptional": "वैकल्पिक",
    "tagDocStepConfirmed": "पुष्टीकृत",
    "catResidence": "निवास सत्यापन",
    "voice_Aadhaar": "कृपया अपना आधार कार्ड अपलोड करें। साफ़ फोटो लें या फ़ाइल अपलोड करें।",
    "voice_PAN": "कृपया अपना पैन कार्ड अपलोड करें। सुनिश्चित करें कि विवरण स्पष्ट दिखाई दे रहे हैं।",
    "voice_ResidenceProofCurrent": "कृपया अपने वर्तमान पते का प्रमाण अपलोड करें, जैसे बिजली बिल या वोटर कार्ड।",
    "voice_ResidenceProofPermanent": "कृपया अपने स्थायी पते का प्रमाण अपलोड करें, या यदि यह वर्तमान पते के समान है तो पुष्टि करें।",
    "voice_AppointmentLetter": "कृपया अपना पिछला नियुक्ति पत्र उपलब्ध होने पर अपलोड करें। यह वैकल्पिक है।",
    "voice_RelievingLetter": "कृपया अपना पिछला कार्यमुक्ति पत्र उपलब्ध होने पर अपलोड करें। यह वैकल्पिक है।",
    "voice_PaySlip1": "कृपया अपनी सबसे हाल की महीने की वेतन पर्ची उपलब्ध होने पर अपलोड करें। यह वैकल्पिक है।",
    "voice_PaySlip2": "कृपया अपने दूसरे महीने की वेतन पर्ची उपलब्ध होने पर अपलोड करें। यह वैकल्पिक है।",
    "voice_PaySlip3": "कृपया अपने तीसरे महीने की वेतन पर्ची उपलब्ध होने पर अपलोड करें। यह वैकल्पिक है।",
    "voice_EducationCert": "कृपया अपने शैक्षणिक प्रमाण पत्र या अंकतालिका उपलब्ध होने पर अपलोड करें। यह वैकल्पिक है।",
    "voice_PassportPhoto1": "कृपया हल्के बैकग्राउंड वाला अपना पासपोर्ट आकार का फोटो अपलोड करें।",
    "ariaCameraPreview": "कैमरा लाइव पूर्वावलोकन",
    "lblDocPhotoCompulsory": "दस्तावेज़ का फोटो (अनिवार्य)",
    "hintDocPhotoCompulsory": "विवरण स्वयं दर्ज करते समय भी दस्तावेज़ का स्पष्ट फोटो अपलोड करना अनिवार्य है।",
    "msgPhotoCompulsory": "{doc} के लिए फोटो अपलोड अनिवार्य है। कृपया फोटो अपलोड करें या खींचें।",
    "badgePhotoAttached": "✓ फोटो संलग्न है",
    "badgePhotoMissing": "⚠️ फोटो आवश्यक है",
    "btnConfirmPhoto": "✓ फोटो की पुष्टि करें",
    "btnRetakePhoto": "🔄 पुनः लें / बदलें",
    "btnUploadPhoto": "फोटो अपलोड करें",
    "badgePendingConfirm": "फोटो तैयार है — नीचे पुष्टि करें",
    "photoReadyToUpload": "फोटो तैयार है — पुष्टि करने पर अपलोड किया जाएगा।"
  },
  "gu": {
    "pageTitle": "કર્મચારી ઓનબોર્ડિંગ — શીતલ જ્વેલરી",
    "portalBrand": "શીતલ જ્વેલરી",
    "btnChangeLang": "ભાષા બદલો",
    "ariaChangeLang": "ભાષા બદલો",
    "ariaOnboardingProgress": "ઓનબોર્ડિંગ પ્રગતિ",
    "ariaCloseAlert": "ચેતવણી બંધ કરો",
    "ariaCloseCamera": "કેમેરા બંધ કરો",
    "ariaCloseModal": "પૉપઅપ બંધ કરો",
    "step1": "પગલું ૧: ભાષા પસંદગી",
    "step2": "પગલું ૨: સાઇન ઇન",
    "step3": "પગલું ૩: દસ્તાવેજ અપલોડ",
    "step4": "પગલું ૪: વૉઇસ પ્રશ્નાવલી",
    "step5": "પગલું ૫: સમીક્ષા અને સબમિટ",
    "stepCount": "/ ૫",
    "counterOf": "માંથી",
    "langHeading": "શીતલ જ્વેલરીમાં આપનું સ્વાગત છે",
    "langSubheading": "ચાલો તમારી ઓનબોર્ડિંગ શરૂ કરીએ. આગળ વધવા માટે તમારી પસંદગીની ભાષા પસંદ કરો.",
    "authHeading": "તમારો મોબાઇલ નંબર ચકાસો",
    "authSubheading": "તમારી કર્મચારી ઓનબોર્ડિંગ સુરક્ષિત રીતે શરૂ કરવા માટે તમારો મોબાઇલ નંબર દાખલ કરો.",
    "lblPhoneInput": "૧૦-અંકનો મોબાઇલ નંબર",
    "phonePlaceholder": "9876543210",
    "phoneHint": "શૂન્ય અથવા +૯૧ વિના ભારતીય મોબાઇલ નંબર દાખલ કરો.",
    "btnSendOtp": "વેરિફિકેશન કોડ મોકલો →",
    "btnSendingOtp": "કોડ મોકલી રહ્યાં છીએ...",
    "tagDevMode": "ડેવલપમેન્ટ મોડ",
    "devOtpMessage": "ડેવલપમેન્ટ મોડ: ટેસ્ટ OTP <strong>123456</strong> નો ઉપયોગ કરો. કોઈ SMS મોકલવામાં આવશે નહીં.",
    "devOtpMessageWithCode": "ડેવલપમેન્ટ મોડ: ટેસ્ટ OTP <strong>{code}</strong> નો ઉપયોગ કરો. કોઈ SMS મોકલવામાં આવશે નહીં.",
    "lblOtpInput": "૬-અંકનો કોડ દાખલ કરો",
    "btnChangePhone": "ફોન બદલો",
    "ariaChangePhone": "ફોન નંબર બદલો",
    "otpPlaceholder": "• • • • • •",
    "otpHint": "કોડ ૫ મિનિટમાં સમાપ્ત થઈ જશે. આ કોડ કોઈની સાથે શેર કરશો નહીં.",
    "btnVerifyOtp": "ચકાસો",
    "btnVerifying": "ચકાસણી ચાલુ છે...",
    "btnResendOtp": "કોડ ફરીથી મોકલો",
    "digilockerTitle": "🔒 ડિજીલોકર વેરિફિકેશન",
    "badgeComingSoon": "તબક્કા ૨ માં ઉપલબ્ધ",
    "digilockerDesc": "ડિજીલોકર દ્વારા સીધી સરકારી ઓળખપત્ર ચકાસણી ઉત્પાદન API ઓળખપત્રો અધિકૃત થયા પછી સક્ષમ થશે. તબક્કા ૧ માટે મોબાઇલ OTP જરૂરી છે.",
    "docHeading": "ઓળખ અને દસ્તાવેજ ચકાસણી",
    "docSubheading": "તમારા દસ્તાવેજો સુરક્ષિત રીતે અપલોડ કરો. અમે તમારા ઓળખ અને રહેઠાણ દસ્તાવેજોમાંથી માહિતી આપમેળે વાંચીને ચકાસીશું.",
    "docTipPrefix": "સૂચના:",
    "docTip": "દસ્તાવેજ સપાટ રાખો, ઝગઝગાટ ટાળો અને તમામ ખૂણાઓ અને લખાણ સ્પષ્ટ છે તેની ખાતરી કરો.",
    "titleAadhaar": "મૂળ આધાર કાર્ડ",
    "descAadhaar": "આગળની બાજુ જેમાં તમારો ફોટો, નામ, જન્મ તારીખ, લિંગ અને આધાર નંબર દેખાતો હોય.",
    "titlePAN": "મૂળ પાન કાર્ડ",
    "descPAN": "તમારું મૂળ પાન કાર્ડ અપલોડ કરો. અમારું OCR ચકાસણી માટે તમારો 10-અક્ષરોનો પાન નંબર અને પૂરું નામ વાંચે છે.",
    "docAccepted": "સ્વીકાર્ય ફાઇલ પ્રકાર:",
    "docAcceptedFormats": "સ્વીકાર્ય ફાઇલ પ્રકાર: <strong>JPG, PNG, PDF</strong>",
    "docMaxSize": "મહત્તમ ફાઇલ કદ: 15 MB",
    "btnUploadFileText": "ફાઇલ પસંદ કરો",
    "btnTakePhotoText": "ફોટો લો",
    "ariaUploadAadhaar": "ડિવાઇસમાંથી આધાર ફાઇલ અપલોડ કરો",
    "ariaCameraAadhaar": "કેમેરાથી આધાર ફોટો લો",
    "ariaUploadPAN": "ડિવાઇસમાંથી પાન ફાઇલ અપલોડ કરો",
    "ariaCameraPAN": "કેમેરાથી પાન ફોટો લો",
    "progressUploading": "દસ્તાવેજ અપલોડ અને ચકાસણી થઈ રહી છે...",
    "resultsHeading": "વાંચવામાં આવેલી વિગતો",
    "resultsSubtext": "કૃપા કરીને વિગતોની કાળજીપૂર્વક ચકાસણી કરો.",
    "resultsSubtextPAN": "ખાતરી કરો કે બધા અક્ષરો તમારા અસલ પાન કાર્ડ સાથે મેળ ખાય છે.",
    "fieldAadhaarNumber": "આધાર નંબર",
    "fieldPANNumber": "પાન નંબર",
    "fieldName": "કાર્ડ પરનું નામ",
    "fieldDOB": "જન્મ તારીખ",
    "fieldGender": "જાતિ",
    "fieldFatherName": "પિતાનું નામ",
    "tagOCRRead": "OCR વાંચેલ",
    "tagMissing": "ગેરહાજર",
    "tagUncertain": "ચકાસણી જરૂરી",
    "tagConfirmed": "પુષ્ટિ થયેલ",
    "tagUserEdited": "સુધારેલ",
    "tagNotDetected": "[મળ્યું નથી]",
    "uncertaintyWarning": "⚠️ કેટલીક વિગતો સંપૂર્ણ સ્પષ્ટતાથી વાંચી શકાઈ નથી. પુષ્ટિ કરતા પહેલાં 'વિગતો સુધારો' નો ઉપયોગ કરો.",
    "btnConfirmDetails": "✔ આ વિગતોની પુષ્ટિ કરો",
    "btnEditValues": "✏️ મૂલ્યો સંપાદિત કરો",
    "btnReupload": "ફરીથી અપલોડ કરો",
    "errorTitleExtraction": "અધૂરી વિગત",
    "btnTryAgain": "ફરી પ્રયાસ કરો",
    "btnEnterManually": "જાતે દાખલ કરો",
    "btnContinueToQuestions": "પ્રશ્નાવલી પર આગળ વધો →",
    "docCompletionHint": "આગળ વધતા પહેલા આધાર અને પાન બંને દસ્તાવેજોની પુષ્ટિ કરવી જરૂરી છે.",
    "docCompletionReady": "✓ બંને દસ્તાવેજોની પુષ્ટિ થઈ ગઈ છે! આગળ વધવા માટે તૈયાર.",
    "badgeNotUploaded": "અપલોડ કરેલ નથી",
    "badgeExtracted": "વિગતો મળી",
    "badgeNeedsReupload": "ફરી અપલોડ જરૂરી",
    "badgeConfirmed": "ઉમેદવાર દ્વારા પુષ્ટિ થયેલ",
    "badgeManuallyEntered": "જાતે દાખલ કરેલ",
    "detailsConfirmedCandidate": "ઉમેદવાર દ્વારા વિગતોની પુષ્ટિ થયેલ",
    "btnChange": "બદલો",
    "cameraModalTitle": "દસ્તાવેજનો ફોટો લો",
    "takePhotoTitle": "ફોટો લો — {docType} કાર્ડ",
    "cameraOverlayText": "દસ્તાવેજને ફ્રેમમાં રાખો",
    "cameraCroppedPreview": "ક્રોપ કરેલ દસ્તાવેજ ફોટો",
    "cameraFocusHint": "💡 ફોનને ૨૦-૨૫ સેમી દૂર રાખો. ફોકસ માટે સ્ક્રીન પર ટેપ કરો.",
    "cameraErrorText": "કેમેરા ઉપલબ્ધ નથી.",
    "cameraPermissionDenied": "કેમેરા પરવાનગી નકારી દેવામાં આવી હતી. કૃપા કરીને બ્રાઉઝરમાં મંજૂરી આપો અથવા 'ફાઇલ પસંદ કરો' વાપરો.",
    "cameraNotFound": "તમારા ઉપકરણ પર કોઈ કેમેરો મળ્યો નથી. કૃપા કરીને 'ફાઇલ પસંદ કરો' બટન વાપરો.",
    "btnSnapPhoto": "📸 ફોટો લો",
    "btnCancel": "રદ કરો",
    "btnRetake": "🔄 ફરી લો",
    "btnUseSnapshot": "આ ફોટો વાપરો →",
    "manualModalTitle": "વિગતો સુધારો",
    "btnSaveConfirm": "સાચવો અને પુષ્ટિ કરો",
    "lblAadhaarNum": "૧૨-અંકનો આધાર નંબર",
    "lblAadhaarHint": "વેરહોફ ગાણિતિક ચેક ડિજિટ અલ્ગોરિધમ અનુસાર માન્ય હોવું જોઈએ.",
    "lblPANNum": "૧૦-અક્ષરનો પાન નંબર",
    "lblPANHint": "ફોર્મેટ: ૫ અક્ષરો, ૪ સંખ્યાઓ, ૧ અક્ષર.",
    "lblName": "પૂરું નામ",
    "lblNameAadhaarHint": "આધાર પર લખ્યા મુજબ",
    "lblNamePANHint": "પાન કાર્ડ પર લખ્યા મુજબ",
    "lblDOB": "જન્મ તારીખ (DD/MM/YYYY)",
    "lblGender": "જાતિ",
    "lblFatherName": "પિતાનું નામ",
    "optSelect": "-- પસંદ કરો --",
    "optMale": "પુરુષ",
    "optFemale": "સ્ત્રી",
    "optOther": "અન્ય",
    "questionHeading": "બાકી રહેલી માહિતી",
    "questionSubheading": "અમે ફક્ત તમારા દસ્તાવેજોમાં ન હોય તેવી માહિતી પૂછીએ છીએ. તમે બોલીને અથવા ટાઈપ કરીને જવાબ આપી શકો છો.",
    "lblRepeatQuestion": "પ્રશ્ન ફરીથી સાંભળો",
    "ariaRepeatQuestion": "પ્રશ્ન મોટેથી સાંભળો",
    "ariaMicButton": "વૉઇસ ઇનપુટ શરૂ કરો",
    "micTapToSpeak": "બોલવા માટે માઇક દબાવો",
    "micListening": "સાંભળી રહ્યા છીએ... હવે બોલો.",
    "audioPlaying": "🔊 ઓડિયો પ્લે થઈ રહ્યો છે...",
    "speechUnsupported": "આ બ્રાઉઝરમાં વૉઇસ રેકગ્નિશન સપોર્ટેડ નથી. કૃપા કરીને ટાઇપ કરો.",
    "micHeard": "સાંભળ્યું: {text}",
    "micErrorRetry": "સ્પષ્ટ સંભળાયું નથી. ફરી પ્રયાસ કરો અથવા ટાઇપ કરો.",
    "answerPlaceholder": "માઇકમાં બોલો અથવા અહીં ટાઇપ કરો...",
    "lblYourAnswer": "તમારો જવાબ",
    "loadingQuestion": "પ્રશ્ન લોડ થઈ રહ્યો છે...",
    "btnPrev": "← પાછળ",
    "btnNext": "આગળ →",
    "discrepancyTitle": "⚠️ તફાવત જણાયો",
    "discrepancyDesc": "તમારો બોલેલો/ટાઇપ કરેલો જવાબ તમારા દસ્તાવેજ કરતા અલગ છે. કઈ વિગત સાચવવી?",
    "discrepancyDocLabel": "દસ્તાવેજની વિગત:",
    "discrepancyCandidateLabel": "તમે દાખલ કરેલી વિગત:",
    "discrepancyReasonLabel": "તફાવતનું કારણ (વૈકલ્પિક):",
    "discrepancyReasonPlaceholder": "દા.ત. જૂના કાર્ડમાં જોડણી ભૂલ",
    "reviewHeading": "તમારી અરજીની સમીક્ષા કરો",
    "reviewSubheading": "આખરી સબમિશન કરતાં પહેલાં તમારી વિગતો અને જવાબો ચકાસી લો.",
    "secIdentityDocs": "🪪 ઓળખ દસ્તાવેજો",
    "secResponses": "📋 પ્રશ્નાવલી જવાબો",
    "personalDetails": "👤 વ્યક્તિગત વિગતો",
    "candidateName": "ઉમેદવારનું નામ",
    "contactInfo": "📞 સંપર્ક અને વધારાની માહિતી",
    "mobileNumber": "મોબાઇલ નંબર",
    "btnEdit": "સુધારો",
    "btnFinalSubmit": "✔ અરજી સબમિટ કરો",
    "btnFinalSubmitting": "સબમિટ થઈ રહ્યું છે...",
    "statusPendingBadge": "સ્થિતિ: અરજી સફળતાપૂર્વક સબમિટ થઈ",
    "successHeading": "અરજી સફળતાપૂર્વક સબમિટ થઈ!",
    "successSubheading": "શીતલ જ્વેલરીમાં આપનું સ્વાગત છે! તમારા ઓનબોર્ડિંગ દસ્તાવેજો અને વિગતો સફળતાપૂર્વક સબમિટ થઈ ગઈ છે.",
    "empIdLabel": "અરજી સંદર્ભ નંબર:",
    "successNote": "કૃપા કરીને તમારો સંદર્ભ નંબર સાચવી રાખો. તમારી વિગતો અને દસ્તાવેજો નોંધાઈ ગયા છે.",
    "ttsUnsupported": "⚠️ તમારા બ્રાઉઝરમાં ગુજરાતી અવાજ ઉપલબ્ધ નથી. પ્રશ્નો લખાણમાં દર્શાવેલા છે.",
    "ttsSupported": "🔊 વૉઇસ સહાય ઉપલબ્ધ છે.",
    "invalidFileType": "કૃપા કરીને માન્ય ફાઇલ (JPG, PNG) અથવા PDF દસ્તાવેજ અપલોડ કરો.",
    "fileTooLarge": "ફાઇલ ૧૫ MB ની મહત્તમ કદ મર્યાદા કરતાં વધી ગઈ છે.",
    "docProcessSuccess": "દસ્તાવેજ સફળતાપૂર્વક વાંચવામાં આવ્યો.",
    "docProcessFail": "દસ્તાવેજ સ્પષ્ટ વાંચી શકાયો નથી. કૃપા કરીને ફરીથી પ્રયાસ કરો.",
    "bothDocsRequired": "આગળ વધતા પહેલા આધાર અને પાન બંને દસ્તાવેજોની પુષ્ટિ કરવી જરૂરી છે.",
    "sessionExpired": "તમારું સત્ર સમાપ્ત થઈ ગયું છે. કૃપા કરીને ફરી સાઇન ઇન કરો.",
    "cameraDenied": "કેમેરા પરવાનગી નકારી દેવામાં આવી હતી. કૃપા કરીને બ્રાઉઝર સેટિંગ્સમાં કેમેરાની મંજૂરી આપો.",
    "msgValidPhone": "કૃપા કરીને 6, 7, 8 અથવા 9 થી શરૂ થતો માન્ય 10 અંકનો ભારતીય મોબાઇલ નંબર દાખલ કરો.",
    "msgValidOtp": "કૃપા કરીને સંપૂર્ણ 6-અંકનો ચકાસણી કોડ દાખલ કરો.",
    "msgInvalidOtp": "અમાન્ય ચકાસણી કોડ. કૃપા કરીને ચકાસો અને ફરી પ્રયાસ કરો.",
    "msgSendOtpFail": "ચકાસણી કોડ મોકલવામાં નિષ્ફળ.",
    "msgNetError": "નેટવર્ક કનેક્શન ભૂલ: {error}",
    "msgVerifyError": "ચકાસણી ભૂલ: {error}",
    "msgNoDocData": "પુષ્ટિ કરવા માટે કોઈ વિગત નથી. કૃપા કરીને પહેલા અપલોડ અથવા સુધારો કરો.",
    "msgEnterAadhaar": "કૃપા કરીને આધાર નંબર દાખલ કરો.",
    "msgEnterValidPAN": "કૃપા કરીને માન્ય 10-અક્ષરનો પાન નંબર દાખલ કરો (દા.ત. ABCDE1234F).",
    "msgAnswerRequired": "આગળ વધતા પહેલા બોલીને અથવા ટાઇપ કરીને જવાબ આપો.",
    "msgInvalidEmail": "કૃપા કરીને માન્ય ઇમેઇલ સરનામું દાખલ કરો (દા.ત. name@example.com).",
    "msgQuestionsLoadFail": "પ્રશ્નાવલીના પ્રશ્નો લોડ થઈ શક્યા નથી.",
    "msgSubmissionFail": "સબમિશન નિષ્ફળ થયું.",
    "msgDocBlurry": "છબી સ્પષ્ટ ન હોવાથી બધી વિગતો વાંચી શકાઈ નથી.",
    "msgDocConfirmNetworkError": "દસ્તાવેજની પુષ્ટિ દરમિયાન નેટવર્ક ભૂલ: {error}",
    "msgDocSaveError": "દસ્તાવેજ સાચવવામાં ભૂલ: {error}",
    "msgDocValidationFail": "દાખલ કરેલ દસ્તાવેજ વિગતોની ચકાસણી નિષ્ફળ રહી.",
    "msgRateLimitWait": "ઘણા બધા પ્રયાસો. સુરક્ષા માટે, કૃપા કરીને ફરી પ્રયાસ કરતા પહેલા 15 મિનિટ રાહ જુઓ.",
    "msgAccountLocked": "વારંવાર નિષ્ફળ પ્રયાસોને કારણે એકાઉન્ટ અસ્થાયી રૂપે લૉક કરવામાં આવ્યું છે. કૃપા કરીને પછીથી ફરી પ્રયાસ કરો.",
    "msgReviewLoadFail": "ઉમેદવારની વિગતો લોડ થઈ શકી નથી.",
    "field_full_name": "પૂરું નામ",
    "field_date_of_birth": "જન્મ તારીખ",
    "field_gender": "જાતિ",
    "field_address": "રહેઠાણનું સરનામું",
    "field_city": "શહેર",
    "field_state": "રાજ્ય",
    "field_zip_code": "પિન કોડ",
    "field_emergency_contact": "કટોકટી સંપર્ક નંબર",
    "field_marital_status": "વૈવાહિક સ્થિતિ",
    "field_blood_group": "રક્ત જૂથ",
    "field_email_id": "ઇમેઇલ સરનામું",
    "portalSubbrand": "કર્મચારી ઓનબોર્ડિંગ પોર્ટલ",
    "portalSecurityBadge": "256-બીટ સુરક્ષિત એન્ક્રિપ્શન",
    "stepNodeLang": "ભાષા",
    "stepNodeAuth": "ચકાસણી",
    "stepNodeDocs": "દસ્તાવેજો",
    "stepNodeQuestions": "પ્રશ્નાવલી",
    "stepNodeReview": "સમીક્ષા",
    "questionSectionPill": "બાકી વિગતો",
    "copyReference": "સંદર્ભ કૉપિ કરો",
    "referenceCopied": "કૉપિ થઈ ગયું!",
    "resendInSeconds": "{seconds} સેકન્ડમાં કોડ ફરી મોકલો",
    "dragDropText": "ફાઇલ અહીં ખેંચો અને મૂકો, અથવા",
    "dropToUpload": "અપલોડ કરવા માટે ફાઇલ મૂકો",
    "secIdentityResidence": "ઓળખ અને રહેઠાણ પુરાવો (ઓટોમેટેડ OCR)",
    "titleResidenceProofCurrent": "હાલનો રહેઠાણ પુરાવો",
    "descResidenceProofCurrent": "લાઇટ બિલ, ગેસ બિલ, પાણીનું બિલ, બેંક સ્ટેટમેન્ટ અથવા મતદાર ઓળખપત્ર જેમાં તમારું હાલનું રહેઠાણનું સરનામું હોય.",
    "chkSameAsCurrent": "કાયમી સરનામું હાલના રહેઠાણના સરનામા જેવું જ છે",
    "titleResidenceProofPermanent": "કાયમી રહેઠાણ પુરાવો",
    "descResidenceProofPermanent": "સરકારી દસ્તાવેજ, મતદાર ઓળખપત્ર અથવા યુટિલિટી બિલ જેમાં તમારું કાયમી રહેઠાણનું સરનામું હોય.",
    "resultsSubtextResidence": "કૃપા કરીને સરનામું, શહેર, રાજ્ય અને ૬-અંકનો પિન કોડ ચકાસો.",
    "fieldHolderName": "દસ્તાવેજ ધારકનું નામ",
    "fieldAddress": "સરનામું",
    "fieldCity": "શહેર / જિલ્લો",
    "fieldState": "રાજ્ય",
    "fieldPinCode": "પિન કોડ",
    "secEmploymentDocs": "અગાઉના રોજગાર દસ્તાવેજો",
    "secEmploymentDesc": "અગાઉના એમ્પ્લોયર તરફથી નિમણૂક પત્ર, મુક્તિ પત્ર અને છેલ્લા ૩ મહિનાની પે-સ્લિપ.",
    "titleAppointmentLetter": "નિમણૂક પત્ર",
    "descAppointmentLetter": "અગાઉની સંસ્થા તરફથી અપાયેલ નિમણૂક અથવા ઑફર લેટર.",
    "titleRelievingLetter": "મુક્તિ પત્ર",
    "descRelievingLetter": "અગાઉના એમ્પ્લોયર તરફથી અપાયેલ અનુભવ અથવા મુક્તિ પત્ર.",
    "secPaySlips": "પગાર સ્લિપ (છેલ્લા ૩ મહિના)",
    "descPaySlips": "છેલ્લા ૩ મહિનાની માસિક પગાર સ્લિપ.",
    "titlePaySlip1": "પગાર સ્લિપ — મહિનો ૧",
    "titlePaySlip2": "પગાર સ્લિપ — મહિનો ૨",
    "titlePaySlip3": "પગાર સ્લિપ — મહિનો ૩",
    "secEducationPhotos": "શૈક્ષણિક પ્રમાણપત્રો અને ફોટોગ્રાફ્સ",
    "secEducationPhotosDesc": "શૈક્ષણિક માર્કશીટ્સ અને ૩ પાસપોર્ટ સાઇઝના ફોટા.",
    "titleEducationCert": "શૈક્ષણિક પ્રમાણપત્રો અને માર્કશીટ",
    "descEducationCert": "સૌથી ઊંચી લાયકાતની ડિગ્રી અથવા માર્કશીટ.",
    "secPassportPhotos": "પાસપોર્ટ સાઇઝનો ફોટો",
    "descPassportPhotos": "તાજેતરનો ૧ પાસપોર્ટ સાઇઝનો ફોટો.",
    "titlePassportPhoto1": "કર્મચારીનો ફોટો",
    "titlePassportPhoto2": "ફોટો ૨",
    "titlePassportPhoto3": "ફોટો ૩",
    "badgeUploaded": "અપલોડ થયું",
    "uploadedSuccess": "ફાઇલ સફળતાપૂર્વક અપલોડ થઈ",
    "btnReplaceFile": "દસ્તાવેજ બદલો",
    "secReferences": "વ્યવસાયિક સંદર્ભો",
    "secReferencesDesc": "અગાઉની સંસ્થાઓના રિપોર્ટિંગ મેનેજરોના સંપર્ક વિગતો.",
    "secReferenceItem": "રિપોર્ટિંગ મેનેજર",
    "lblManagerName": "મેનેજરનું નામ",
    "lblCompany": "સંસ્થા / કંપની",
    "lblDesignation": "હોદ્દો",
    "lblPhone": "ફોન નંબર",
    "lblEmail": "ઇમેઇલ સરનામું",
    "lblRelationship": "સંબંધ (દા.ત. ડાયરેક્ટ મેનેજર)",
    "btnAddReference": "+ સંદર્ભ ઉમેરો",
    "btnRemoveReference": "દૂર કરો",
    "noReferencesYet": "હજી સુધી કોઈ સંદર્ભ ઉમેર્યો નથી. રિપોર્ટિંગ મેનેજર ઉમેરવા માટે '+ સંદર્ભ ઉમેરો' પર ક્લિક કરો.",
    "secResidenceAddress": "રહેઠાણનું સરનામું",
    "lblCurrentAddress": "હાલનું સરનામું",
    "lblPermanentAddress": "કાયમી સરનામું",
    "secPreviousEmployment": "અગાઉના રોજગાર રેકોર્ડ્સ",
    "secEducationAndPhotos": "શિક્ષણ અને ફોટા",
    "msgEnterAddress": "કૃપા કરીને માન્ય રહેઠાણ સરનામું દાખલ કરો.",
    "catIdentity": "ઓળખ દસ્તાવેજો",
    "catEmployment": "રોજગાર દસ્તાવેજો",
    "catEducation": "શિક્ષણ અને લાયકાત",
    "catReferences": "વ્યવસાયિક સંદર્ભ",
    "paneIdentityTitle": "ઓળખ અને રહેઠાણ દસ્તાવેજો (સ્વચાલિત OCR)",
    "paneIdentityDesc": "તમારી ઓનબોર્ડિંગ અરજી માટે મૂળ પાન કાર્ડ, આધાર કાર્ડ અને રહેઠાણનો પુરાવો જરૂરી છે. અમારું ઓટોમેટેડ OCR તમારી માહિતી વાંચીને ચકાસે છે.",
    "paneEmploymentTitle": "અગાઉના રોજગાર રેકોર્ડ્સ (વૈકલ્પિક)",
    "paneEmploymentDesc": "અગાઉના એમ્પ્લોયર તરફથી નિમણૂક પત્ર, મુક્તિ પત્ર અને છેલ્લા 3 મહિનાની પગાર સ્લિપ.",
    "paneEducationTitle": "શિક્ષણ અને લાયકાતો (વૈકલ્પિક)",
    "paneEducationDesc": "કર્મચારી રેકોર્ડ માટે શૈક્ષણિક માર્કશીટ અને 3 પાસપોર્ટ સાઇઝના ફોટોગ્રાફ્સ.",
    "paneReferencesTitle": "વ્યવસાયિક સંદર્ભ",
    "paneReferencesDesc": "ચકાસણી માટે અગાઉના સંગઠનોના રિપોર્ટિંગ મેનેજરોના સંપર્ક વિગતો આપો.",
    "btnNextEmployment": "આગળ: રોજગાર દસ્તાવેજો →",
    "btnBackIdentity": "← પાછળ: ઓળખ દસ્તાવેજો",
    "btnNextEducation": "આગળ: શિક્ષણ અને લાયકાત →",
    "btnBackEmployment": "← પાછળ: રોજગાર દસ્તાવેજો",
    "btnNextReferences": "આગળ: સંદર્ભ",
    "btnBackEducation": "← પાછળ: શિક્ષણ અને લાયકાત",
    "secPaySlipsDesc": "અગાઉની નોકરીના છેલ્લા 3 મહિનાની માસિક પગાર સ્લિપ.",
    "descPaySlip1": "સૌથી તાજેતરના મહિનાની પગાર સ્લિપ",
    "descPaySlip2": "બીજા મહિનાની પગાર સ્લિપ",
    "descPaySlip3": "ત્રીજા મહિનાની પગાર સ્લિપ",
    "btnUpload": "અપલોડ",
    "btnCamera": "કેમેરા",
    "tagAutomatedOCR": "સ્વચાલિત OCR",
    "tagDirectUpload": "સીધી ફાઇલ અપલોડ",
    "tagDirectPhoto": "સીધો ફોટો અપલોડ",
    "guideAcceptedDocs": "સ્વીકાર્ય ફાઇલ પ્રકાર: <strong>JPG, PNG, PDF</strong>",
    "guideMaxSize": "મહત્તમ ફાઇલ કદ: 15 MB",
    "guideAcceptedDocsWithMax": "સ્વીકાર્ય ફાઇલ પ્રકાર: <strong>JPG, PNG, PDF</strong> &bull; મહત્તમ ફાઇલ કદ: 15 MB",
    "btnUploadDoc": "દસ્તાવેજ અપલોડ કરો",
    "btnTakePhoto": "ફોટો લો",
    "btnUploadCert": "પ્રમાણપત્ર અપલોડ કરો",
    "btnManualPAN": "✏️ પાન વિગતો જાતે દાખલ કરો",
    "btnManualAadhaar": "✏️ આધાર વિગતો જાતે દાખલ કરો",
    "btnManualResidence": "✏️ સરનામું જાતે દાખલ કરો",
    "btnUploadShort": "અપલોડ",
    "btnPhotoShort": "ફોટો",
    "btnCameraShort": "કેમેરા",
    "btnRetry": "ફરી પ્રયાસ કરો",
    "btnReuploadRetake": "🔄 ફરીથી અપલોડ / ફરીથી ફોટો લો",
    "errorTitleIncomplete": "માહિતી અપૂર્ણ છે",
    "resultsHeadingPAN": "મેળવેલ પાન માહિતી",
    "resultsHeadingAadhaar": "મેળવેલ આધાર માહિતી",
    "resultsHeadingResidence": "મેળવેલ રહેઠાણ વિગતો",
    "resultsHeadingPermResidence": "મેળવેલ કાયમી સરનામું વિગતો",
    "subtextAadhaar": "કૃપા કરીને કાળજીપૂર્વક ચકાસો. ગોપનીયતા નિયમો અનુસાર આધાર નંબર માસ્ક કરેલ છે.",
    "subtextResidence": "કૃપા કરીને ચકાસો કે સરનામું, શહેર, રાજ્ય અને 6-અંકનો પિન કોડ સાચો છે.",
    "subtextPermResidence": "કૃપા કરીને ચકાસો કે કાયમી સરનામું અને પિન કોડ સાચો છે.",
    "labelSameAsCurrent": "કાયમી સરનામું હાલના રહેઠાણના સરનામા જેવું જ છે",
    "badgeSameAsCurrent": "✓ વર્તમાન સરનામા સાથે મેળ ખાય છે",
    "headingPermanentSamePreview": "કાયમી સરનામા માટે વપરાયેલ વર્તમાન સરનામું",
    "msgPermanentWillMatchCurrent": "ચકાસણી થયા પછી તમારું કાયમી સરનામું આપમેળે વર્તમાન સરનામા સાથે મેળ ખાશે.",
    "tagSameAsCurrent": "વર્તમાન સરનામા જેવું જ",
    "secPaySlipsTitle": "પગાર સ્લિપ (છેલ્લા 3 મહિના)",
    "paneAdditionalTitle": "વધારાની વિગતો: કર્મચારી ફોટોગ્રાફ",
    "paneAdditionalDesc": "પ્રશ્નાવલી પર આગળ વધતા પહેલાં કૃપા કરીને કર્મચારી રેકોર્ડ માટે આછા બેકગ્રાઉન્ડ વાળો તાજેતરનો પાસપોર્ટ સાઇઝ ફોટો અપલોડ કરો.",
    "secPassportPhotoTitle": "પાસપોર્ટ સાઇઝ ફોટોગ્રાફ (1 જરૂરી)",
    "descPassportPhotoStudio": "આછા બેકગ્રાઉન્ડ સાથે સામેથી લીધેલ તાજેતરનો પાસપોર્ટ સાઇઝ ફોટો.",
    "docCompletionPhotoHint": "પ્રશ્નાવલી પર આગળ વધતા પહેલાં કૃપા કરીને તમારો ફોટો અપલોડ કરો.",
    "btnAddEducationCert": "+ વધારાનું પ્રમાણપત્ર અપલોડ કરો",
    "btnNextAdditional": "આગળ: વધારાની વિગતો →",
    "docProcessing": "દસ્તાવેજ અપલોડ અને ઓસીઆર વિશ્લેષણ થઈ રહ્યું છે...",
    "docUploading": "દસ્તાવેજ અપલોડ થઈ રહ્યો છે...",
    "certUploading": "પ્રમાણપત્ર અપલોડ થઈ રહ્યું છે...",
    "btnZoom1x": "1x",
    "btnZoom2x": "2x (ક્લોઝ-અપ)",
    "btnTorch": "⚡ ટોર્ચ",
    "btnTorchOn": "⚡ ટોર્ચ ચાલુ",
    "btnBack": "પાછળ",
    "msgConfirmIdentityDocsFirst": "કૃપા કરીને આગળ વધતા પહેલા તમામ જરૂરી ઓળખ દસ્તાવેજો અપલોડ અને પુષ્ટિ કરો.",
    "msgConfirmIdentityDocsFirstWithMissing": "કૃપા કરીને આગળ વધતા પહેલા જરૂરી ઓળખ દસ્તાવેજો અપલોડ અને પુષ્ટિ કરો: {missing}.",
    "msgUploadPhotoFirst": "કૃપા કરીને પ્રશ્નાવલી પર આગળ વધતા પહેલા તમારો ફોટો અપલોડ કરો.",
    "msgUploadCertFail": "પ્રમાણપત્ર અપલોડ નિષ્ફળ ગયું. કૃપા કરીને ફરી પ્રયાસ કરો.",
    "fieldAddressLines": "સરનામાની વિગતો",
    "fieldVoterId": "મતદાર ઓળખકાર્ડ / EPIC નં.",
    "badgeExtractedReview": "મેળવેલ — વિગતો ચકાસો",
    "badgeMismatch": "માહિતીમાં વિસંગતતા",
    "badgeVerified": "ચકાસાયેલ",
    "badgeOcrFailed": "ઓસીઆર નિષ્ફળ",
    "mismatchDetectedTitle": "માહિતીમાં મેળ ખાતો નથી",
    "mismatchDetectedSub": "કૃપા કરીને કાળજીપૂર્વક સમીક્ષા કરો. તમે આ મૂલ્યો જાતે સંપાદિત કરી શકો છો અથવા જો દસ્તાવેજ સાચો હોય તો પુષ્ટિ કરી શકો છો.",
    "btnRestorePrevious": "અગાઉની વિગતો રાખો",
    "btnChangeReplace": "🔄 બદલો / ફરીથી અપલોડ કરો",
    "fileAttachedSuccess": "✓ અપલોડ કરેલ અને ઓનબોર્ડિંગ અરજી સાથે જોડાયેલ છે",
    "btnViewFile": "👁️ જુઓ",
    "overallDocsCompletion": "કુલ દસ્તાવેજ પૂર્ણતા",
    "overallDocsCount": "{uploaded} દસ્તાવેજો અપલોડ કર્યા ({done}/{total} જરૂરી પૂર્ણ)",
    "overallDocsPill": "{pct}% પૂર્ણ",
    "overallDocsReady": "જરૂરી દસ્તાવેજો તૈયાર છે ✓",
    "overallDocsHint": "ઓળખ ચકાસણી: આધાર, પાન અને રહેઠાણ પુરાવાનું સ્વચાલિત OCR ચકાસણી થાય છે.",
    "badgeOptionalEmp": "{done}/5 (વૈકલ્પિક)",
    "badgeUploadedOptional": "{count} અપલોડ થયેલ (વૈકલ્પિક)",
    "badgePhotoCount": "{done}/1 ફોટો",
    "badgeAllPhotosStatus": "1 માંથી {done} અપલોડ થયેલ",
    "msgIdAndPhotoDone": "✓ જરૂરી ઓળખ દસ્તાવેજો અને ફોટો પૂર્ણ થયા છે. તમે પ્રશ્નાવલી પર આગળ વધી શકો છો.",
    "msgIdRequiredBeforeProceed": "આગળ વધતા પહેલાં ઓળખ દસ્તાવેજો અપલોડ અને પુષ્ટિ કરવા આવશ્યક છે.",
    "btnBackDocs": "પાછળ: દસ્તાવેજો",
    "placeholderAnswer": "તમારો જવાબ લખો અથવા બોલો...",
    "certAdditionalSaved": "✓ વધારાની લાયકાત સાચવી",
    "btnRemove": "દૂર કરો",
    "mismatchNameDetail": "અરજી પર ઉમેદવારનું નામ (\"{profName}\") {cardTitle} પરના નામ (\"{docName}\") કરતાં અલગ છે.",
    "mismatchPinDetail": "દસ્તાવેજમાંથી મેળવેલ પિન કોડ ({docZip}) નોંધાયેલ પિન કોડ ({profZip}) કરતાં અલગ છે.",
    "placeholderHolderName": "દા.ત. રાહુલ શર્મા",
    "placeholderAddress": "ફ્લેટ નં., બિલ્ડિંગ, શેરીનું નામ",
    "placeholderCity": "શહેર / જિલ્લો",
    "placeholderState": "રાજ્ય",
    "placeholderPinCode": "૬-અંકનો પિન કોડ",
    "uploadedFileDefault": "અપલોડ કરેલી ફાઇલ",
    "badgeAllPhotosInitial": "1 માંથી 0 અપલોડ થયેલ",
    "errNotPanCard": "છબી ઇન્કમટેક્સ પાન કાર્ડ જણાતી નથી.",
    "errPanUnreadable": "પાન કાર્ડ મળ્યું, પરંતુ પાન નંબર સ્પષ્ટ વાંચી શકાયો નથી. કૃપા કરીને વધુ સારા પ્રકાશમાં ફરીથી ફોટો લો.",
    "errNotAadhaarCard": "છબી ભારત સરકારનું આધાર કાર્ડ જણાતી નથી.",
    "errAadhaarUnreadable": "આધાર કાર્ડ મળ્યું, પરંતુ આધાર નંબર વાંચી શકાયો નથી. કૃપા કરીને સ્પષ્ટ પ્રકાશમાં ફરીથી ફોટો લો.",
    "errNotResidenceProof": "છબી માન્ય રહેઠાણ પુરાવો જણાતી નથી (વીજળી બિલ, પાણી બિલ, ગેસ બિલ, ભાડા કરાર, બેંક સ્ટેટમેન્ટ, અથવા સરનામું દસ્તાવેજ).",
    "errResidenceUnreadable": "રહેઠાણ પુરાવો મળ્યો, પરંતુ સરનામું અને પિન કોડ સ્પષ્ટ વાંચી શકાયો નથી. કૃપા કરીને ફરીથી સ્પષ્ટ ફોટો લો.",
    "errConfirmDocFields": "દસ્તાવેજ વિગતોની પુષ્ટિ થઈ શકી નથી.",
    "cameraStreamFail": "કેમેરા સ્ટ્રીમ મેળવવામાં અસમર્થ.",
    "msgNetRequestFailed": "નેટવર્ક વિનંતી નિષ્ફળ રહી. કૃપા કરીને તમારું ઇન્ટરનેટ કનેક્શન તપાસો.",
    "tagMasked": "[માસ્ક કરેલ]",
    "catAdditional": "વધારાની વિગતો",
    "tagRequired": "જરૂરી",
    "tagOptional": "વૈકલ્પિક",
    "tagCompleted": "પૂર્ણ",
    "tagPending": "બાકી",
    "tagPhoto": "ફોટો",
    "tagDocsReady": "દસ્તાવેજો તૈયાર છે",
    "badgeProcessing": "પ્રોસેસિંગ...",
    "uploadFailed": "અપલોડ નિષ્ફળ",
    "uploadSuccessful": "અપલોડ સફળ",
    "btnReplaceDoc": "દસ્તાવેજ બદલો",
    "btnRemoveDoc": "દસ્તાવેજ દૂર કરો",
    "btnContinue": "આગળ વધો",
    "btnPrevious": "પાછલું",
    "btnSaveContinue": "સાચવો અને આગળ વધો",
    "ariaUploadResidenceCurrent": "ડિવાઇસમાંથી હાલનો રહેઠાણ પુરાવો અપલોડ કરો",
    "ariaCameraResidenceCurrent": "કેમેરાથી રહેઠાણ પુરાવાનો ફોટો લો",
    "ariaUploadResidencePerm": "ડિવાઇસમાંથી કાયમી રહેઠાણ પુરાવો અપલોડ કરો",
    "ariaCameraResidencePerm": "કેમેરાથી ફોટો લો",
    "docWizardStep": "દસ્તાવેજ {current} / {total}",
    "docWizardProgress": "દસ્તાવેજ વિઝાર્ડ પ્રગતિ",
    "btnListenAgain": "ફરીથી સાંભળો",
    "ariaListenAgain": "સૂચના મોટેથી સાંભળો",
    "msgConfirmDocToContinue": "કૃપા કરીને આગળ વધતા પહેલા આ દસ્તાવેજની વિગતો પૂર્ણ કરો અને પુષ્ટિ કરો.",
    "msgConfirmPermAddressFirst": "કૃપા કરીને આગળ વધતા પહેલા તમારા કાયમી સરનામાના પુરાવાની પુષ્ટિ કરો.",
    "msgPermanentAddressSameNote": "તમારું કાયમી સરનામું તમારા ચકાસાયેલ વર્તમાન સરનામા જેવું જ રહેશે. અલગ દસ્તાવેજની જરૂર નથી.",
    "tagDocStepMandatory": "ફરજિયાત",
    "tagDocStepOptional": "વૈકલ્પિક",
    "tagDocStepConfirmed": "પુષ્ટિ થયેલ",
    "catResidence": "સરનામું ચકાસણી",
    "voice_Aadhaar": "કૃપા કરીને તમારું આધાર કાર્ડ અપલોડ કરો. સ્પષ્ટ ફોટો લો અથવા ફાઇલ અપલોડ કરો.",
    "voice_PAN": "કૃપા કરીને તમારું પાન કાર્ડ અપલોડ કરો. વિગતો સ્પષ્ટ દેખાય તેની ખાતરી કરો.",
    "voice_ResidenceProofCurrent": "કૃપા કરીને તમારા વર્તમાન સરનામાનો પુરાવો અપલોડ કરો, જેમ કે વીજળી બિલ અથવા મતદાર કાર્ડ.",
    "voice_ResidenceProofPermanent": "કૃપા કરીને તમારા કાયમી સરનામાનો પુરાવો અપલોડ કરો, અથવા જો તે વર્તમાન સરનામા જેવો જ હોય તો પુષ્ટિ કરો.",
    "voice_AppointmentLetter": "જો ઉપલબ્ધ હોય તો કૃપા કરીને તમારો અગાઉનો નિમણૂક પત્ર અપલોડ કરો. આ વૈકલ્પિક છે.",
    "voice_RelievingLetter": "જો ઉપલબ્ધ હોય તો કૃપા કરીને તમારો અગાઉનો મુક્તિ પત્ર અપલોડ કરો. આ વૈકલ્પિક છે.",
    "voice_PaySlip1": "જો ઉપલબ્ધ હોય તો કૃપા કરીને તમારી સૌથી તાજેતરની માસિક પગાર સ્લિપ અપલોડ કરો. આ વૈકલ્પિક છે.",
    "voice_PaySlip2": "જો ઉપલબ્ધ હોય તો કૃપા કરીને તમારા બીજા મહિનાની પગાર સ્લિપ અપલોડ કરો. આ વૈકલ્પિક છે.",
    "voice_PaySlip3": "જો ઉપલબ્ધ હોય તો કૃપા કરીને તમારા ત્રીજા મહિનાની પગાર સ્લિપ અપલોડ કરો. આ વૈકલ્પિક છે.",
    "voice_EducationCert": "જો ઉપલબ્ધ હોય તો કૃપા કરીને તમારા શૈક્ષણિક પ્રમાણપત્રો અથવા માર્કશીટ અપલોડ કરો. આ વૈકલ્પિક છે.",
    "voice_PassportPhoto1": "કૃપા કરીને આછા બેકગ્રાઉન્ડ સાથે તમારો પાસપોર્ટ સાઇઝનો ફોટો અપલોડ કરો.",
    "ariaCameraPreview": "કેમેરા લાઇવ પૂર્વાવલોકન",
    "lblDocPhotoCompulsory": "દસ્તાવેજનો ફોટો (ફરજિયાત)",
    "hintDocPhotoCompulsory": "વિગતો જાતે દાખલ કરતી વખતે પણ દસ્તાવેજનો સ્પષ્ટ ફોટો અપલોડ કરવો ફરજિયાત છે.",
    "msgPhotoCompulsory": "{doc} માટે ફોટો અપલોડ ફરજિયાત છે. કૃપા કરીને ફોટો અપલોડ કરો અથવા પાડો.",
    "badgePhotoAttached": "✓ ફોટો જોડાયેલ છે",
    "badgePhotoMissing": "⚠️ ફોટો જરૂરી છે",
    "btnConfirmPhoto": "✓ ફોટો કન્ફર્મ કરો",
    "btnRetakePhoto": "🔄 ફરીથી પાડો / બદલો",
    "btnUploadPhoto": "ફોટો અપલોડ કરો",
    "badgePendingConfirm": "ફોટો તૈયાર છે — નીચે કન્ફર્મ કરો",
    "photoReadyToUpload": "ફોટો તૈયાર છે — કન્ફર્મ કરશો ત્યારે અપલોડ થશે."
  },
  "bn": {
    "pageTitle": "কর্মচারী অনবোর্ডিং — শীতল জুয়েলারি",
    "portalBrand": "শীতল জুয়েলারি",
    "btnChangeLang": "ভাষা পরিবর্তন করুন",
    "ariaChangeLang": "ভাষা পরিবর্তন করুন",
    "ariaOnboardingProgress": "অনবোর্ডিং অগ্রগতি",
    "ariaCloseAlert": "সতর্কতা বন্ধ করুন",
    "ariaCloseCamera": "ক্যামেরা বন্ধ করুন",
    "ariaCloseModal": "পপআপ বন্ধ করুন",
    "step1": "ধাপ ১: ভাষা নির্বাচন",
    "step2": "ধাপ ২: সাইন ইন",
    "step3": "ধাপ ৩: নথি আপলোড",
    "step4": "ধাপ ৪: ভয়েস প্রশ্নাবলী",
    "step5": "ধাপ ৫: পর্যালোচনা ও জমা",
    "stepCount": "/ ৫",
    "counterOf": "এর",
    "langHeading": "শীতল জুয়েলারিতে আপনাকে স্বাগতম",
    "langSubheading": "চলুন আপনার অনবোর্ডিং শুরু করা যাক। চালিয়ে যেতে আপনার পছন্দের ভাষা নির্বাচন করুন।",
    "authHeading": "আপনার মোবাইল নম্বর যাচাই করুন",
    "authSubheading": "আপনার কর্মচারী অনবোর্ডিং নিরাপদে শুরু করতে আপনার মোবাইল নম্বর লিখুন।",
    "lblPhoneInput": "১০-সংখ্যার মোবাইল নম্বর",
    "phonePlaceholder": "9876543210",
    "phoneHint": "শূন্য বা +৯১ ছাড়া ভারতীয় মোবাইল নম্বর লিখুন।",
    "btnSendOtp": "যাচাইকরণ কোড পাঠান →",
    "btnSendingOtp": "কোড পাঠানো হচ্ছে...",
    "tagDevMode": "ডেভেলপমেন্ট মোড",
    "devOtpMessage": "ডেভেলপমেন্ট মোড: টেস্ট OTP <strong>123456</strong> ব্যবহার করুন। কোনো SMS পাঠানো হবে না।",
    "devOtpMessageWithCode": "ডেভেলপমেন্ট মোড: টেস্ট OTP <strong>{code}</strong> ব্যবহার করুন। কোনো SMS পাঠানো হবে না।",
    "lblOtpInput": "৬-সংখ্যার কোড লিখুন",
    "btnChangePhone": "ফোন পরিবর্তন",
    "ariaChangePhone": "ফোন নম্বর পরিবর্তন করুন",
    "otpPlaceholder": "• • • • • •",
    "otpHint": "কোডের মেয়াদ ৫ মিনিটে শেষ হবে। এই কোড কারও সাথে শেয়ার করবেন না।",
    "btnVerifyOtp": "যাচাই করুন",
    "btnVerifying": "যাচাই করা হচ্ছে...",
    "btnResendOtp": "কোড পুনরায় পাঠান",
    "digilockerTitle": "🔒 ডিজিলকার যাচাইকরণ",
    "badgeComingSoon": "পর্যায় ২-এ উপলব্ধ",
    "digilockerDesc": "ডিজিলকারের মাধ্যমে সরাসরি সরকারি শংসাপত্র যাচাইকরণ অনুমোদন পেলে সক্ষম করা হবে। পর্যায় ১-এর জন্য মোবাইল OTP আবশ্যক।",
    "docHeading": "পরিচয় ও নথি যাচাইকরণ",
    "docSubheading": "আপনার নথিগুলি নিরাপদে আপলোড করুন। আমরা স্বয়ংক্রিয়ভাবে আপনার পরিচয় এবং আবাসিক নথি থেকে তথ্য সংগ্রহ ও যাচাই করব।",
    "docTipPrefix": "পরামর্শ:",
    "docTip": "নথিটি সমতল রাখুন, আলোর ঝলকানি এড়িয়ে চলুন এবং নিশ্চিত করুন যে সব কোণ ও লেখা স্পষ্ট।",
    "titleAadhaar": "মূল আধার કાર્ડ",
    "descAadhaar": "সামনের দিক যাতে আপনার ছবি, নাম, জন্ম তারিখ, লিঙ্গ এবং আধার নম্বর দৃশ্যমান থাকে।",
    "titlePAN": "মূল প্যান কার্ড",
    "descPAN": "আপনার মূল প্যান কার্ড আপলোড করুন। আমাদের OCR যাচাইয়ের জন্য আপনার ১০-সংখ্যার প্যান নম্বর এবং পুরো নাম সংগ্রহ করে।",
    "docAccepted": "গ্রহণযোগ্য ফাইল ফরম্যাট:",
    "docAcceptedFormats": "গ্রহণযোগ্য ফাইল ফরম্যাট: <strong>JPG, PNG, PDF</strong>",
    "docMaxSize": "সর্বোচ্চ ফাইল সাইজ: 15 MB",
    "btnUploadFileText": "ফাইল বেছে নিন",
    "btnTakePhotoText": "ছবি তুলুন",
    "ariaUploadAadhaar": "ডিভাইস থেকে আধার ফাইল আপলোড করুন",
    "ariaCameraAadhaar": "ক্যামেরা দিয়ে আধার ছবি তুলুন",
    "ariaUploadPAN": "ডিভাইস থেকে প্যান ফাইল আপলোড করুন",
    "ariaCameraPAN": "ক্যামেরা দিয়ে প্যান ছবি তুলুন",
    "progressUploading": "নথি আপলোড ও বিশ্লেষণ করা হচ্ছে...",
    "resultsHeading": "প্রাপ্ত তথ্য",
    "resultsSubtext": "দয়া করে সতর্কতার সাথে বিবরণ পর্যালোচনা করুন।",
    "resultsSubtextPAN": "নিশ্চিত করুন যে সমস্ত অক্ষর আপনার কার্ডের সাথে মিলছে।",
    "fieldAadhaarNumber": "আধার নম্বর",
    "fieldPANNumber": "প্যান নম্বর",
    "fieldName": "কার্ডে নাম",
    "fieldDOB": "জন্ম তারিখ",
    "fieldGender": "লিঙ্গ",
    "fieldFatherName": "পিতার নাম",
    "tagOCRRead": "OCR পঠিত",
    "tagMissing": "অনুপস্থিত",
    "tagUncertain": "পর্যালোচনা প্রয়োজন",
    "tagConfirmed": "নিশ্চিতকৃত",
    "tagUserEdited": "সংশোধিত",
    "tagNotDetected": "[পাওয়া যায়নি]",
    "uncertaintyWarning": "⚠️ কিছু তথ্য সম্পূর্ণ স্পষ্টতায় সনাক্ত করা যায়নি। নিশ্চিত করার আগে দয়া করে 'তথ্য সংশোধন করুন' ব্যবহার করুন।",
    "btnConfirmDetails": "✔ এই বিবরণগুলি নিশ্চিত করুন",
    "btnEditValues": "✏️ মান সম্পাদনা করুন",
    "btnReupload": "পুনরায় আপলোড করুন",
    "errorTitleExtraction": "তথ্য অপূর্ণ রয়েছে",
    "btnTryAgain": "পুনরায় চেষ্টা করুন",
    "btnEnterManually": "ম্যানুয়ালি প্রবেশ করান",
    "btnContinueToQuestions": "প্রশ্নাবলীতে এগিয়ে যান →",
    "docCompletionHint": "এগিয়ে যাওয়ার আগে আধার এবং প্যান উভয় নথির নিশ্চিতকরণ প্রয়োজন।",
    "docCompletionReady": "✓ উভয় নথি নিশ্চিত করা হয়েছে! এগিয়ে যেতে প্রস্তুত।",
    "badgeNotUploaded": "আপলোড করা হয়নি",
    "badgeExtracted": "তথ্য প্রাপ্ত",
    "badgeNeedsReupload": "পুনরায় আপলোড প্রয়োজন",
    "badgeConfirmed": "প্রার্থী দ্বারা নিশ্চিতকৃত",
    "badgeManuallyEntered": "ম্যানুয়ালি প্রবেশ করানো",
    "detailsConfirmedCandidate": "প্রার্থী দ্বারা বিবরণ নিশ্চিতকৃত",
    "btnChange": "পরিবর্তন",
    "cameraModalTitle": "নথির ছবি তুলুন",
    "takePhotoTitle": "ছবি তুলুন — {docType} কার্ড",
    "cameraOverlayText": "নথিটি ফ্রেমের মধ্যে রাখুন",
    "cameraCroppedPreview": "ক্রপ করা নথি ফটো",
    "cameraFocusHint": "💡 ফোনটি ২০-২৫ সেমি দূরে রাখুন। ফোকাস করতে স্ক্রিনে আলতো চাপুন।",
    "cameraErrorText": "ক্যামেরা অ্যাক্সেস করা যায়নি।",
    "cameraPermissionDenied": "ক্যামেরার অনুমতি অস্বীকার করা হয়েছে। দয়া করে ব্রাউজারে অনুমতি দিন বা 'ফাইল বেছে নিন' ব্যবহার করুন।",
    "cameraNotFound": "আপনার ডিভাইসে কোনো ক্যামেরা পাওয়া যায়নি। দয়া করে 'ফাইল বেছে নিন' বোতামটি ব্যবহার করুন।",
    "btnSnapPhoto": "📸 ছবি তুলুন",
    "btnCancel": "বাতিল",
    "btnRetake": "🔄 পুনরায় তুলুন",
    "btnUseSnapshot": "এই ছবি ব্যবহার করুন →",
    "manualModalTitle": "তথ্য সংশোধন করুন",
    "btnSaveConfirm": "সংরক্ষণ ও নিশ্চিত করুন",
    "lblAadhaarNum": "১২-সংখ্যার আধার নম্বর",
    "lblAadhaarHint": "ভেরহোফ গাণিতিক চেক ডিজিট অ্যালগরিদম অনুযায়ী বৈধ হতে হবে।",
    "lblPANNum": "১০-সংখ্যার প্যান নম্বর",
    "lblPANHint": "বিন্যাস: ৫টি অক্ষর, ৪টি সংখ্যা, ১টি অক্ষর।",
    "lblName": "পূর্ণ নাম",
    "lblNameAadhaarHint": "আধার কার্ড অনুযায়ী",
    "lblNamePANHint": "প্যান কার্ড অনুযায়ী",
    "lblDOB": "জন্ম তারিখ (DD/MM/YYYY)",
    "lblGender": "লিঙ্গ",
    "lblFatherName": "পিতার নাম",
    "optSelect": "-- নির্বাচন করুন --",
    "optMale": "পুরুষ",
    "optFemale": "মহিলা",
    "optOther": "অন্যান্য",
    "questionHeading": "অনুপস্থিত তথ্য",
    "questionSubheading": "আমরা কেবল সেই তথ্য জানতে চাই যা আপনার নথিতে নেই। আপনি মুখে বলতে পারেন বা টাইপ করতে পারেন।",
    "lblRepeatQuestion": "প্রশ্নটি পুনরায় শুনুন",
    "ariaRepeatQuestion": "প্রশ্নটি জোরে শুনুন",
    "ariaMicButton": "ভয়েস ইনপুট শুরু করুন",
    "micTapToSpeak": "বলার জন্য মাইক স্পর্শ করুন",
    "micListening": "শুনছি... এখন কথা বলুন।",
    "audioPlaying": "🔊 অডিও বাজছে...",
    "speechUnsupported": "এই ব্রাউজারে স্পিচ রিকগনিশন সমর্থিত নয়। দয়া করে টাইপ করুন।",
    "micHeard": "শোনা গেছে: {text}",
    "micErrorRetry": "স্পষ্ট শোনা যায়নি। আবার চেষ্টা করুন বা টাইপ করুন।",
    "answerPlaceholder": "মাইকে বলুন বা এখানে লিখুন...",
    "lblYourAnswer": "আপনার উত্তর",
    "loadingQuestion": "প্রশ্ন লোড হচ্ছে...",
    "btnPrev": "← পূর্ববর্তী",
    "btnNext": "পরবর্তী →",
    "discrepancyTitle": "⚠️ পার্থক্য সনাক্ত হয়েছে",
    "discrepancyDesc": "আপনার উত্তরটি যাচাইকৃত নথির তথ্যের সাথে মিলছে না। আপনি কোন তথ্যটি সংরক্ষণ করতে চান?",
    "discrepancyDocLabel": "নথির তথ্য:",
    "discrepancyCandidateLabel": "আপনার দেওয়া তথ্য:",
    "discrepancyReasonLabel": "পার্থক্যের কারণ (ঐচ্ছিক):",
    "discrepancyReasonPlaceholder": "যেমন: পুরনো পরিচয়পত্রে বানান ভুল",
    "reviewHeading": "আপনার আবেদন পর্যালোচনা করুন",
    "reviewSubheading": "চূড়ান্তভাবে জমা দেওয়ার আগে দয়া করে আপনার বিবরণ ও উত্তর যাচাই করে নিন।",
    "secIdentityDocs": "🪪 পরিচয় নথি",
    "secResponses": "📋 প্রশ্নাবলী উত্তর",
    "personalDetails": "👤 ব্যক্তিগত বিবরণ",
    "candidateName": "প্রার্থীর নাম",
    "contactInfo": "📞 যোগাযোগ ও অতিরিক্ত তথ্য",
    "mobileNumber": "মোবাইল নম্বর",
    "btnEdit": "সম্পাদনা",
    "btnFinalSubmit": "✔ আবেদন জমা দিন",
    "btnFinalSubmitting": "জমা দেওয়া হচ্ছে...",
    "statusPendingBadge": "স্থিতি: আবেদন সফলভাবে জমা হয়েছে",
    "successHeading": "আবেদন সফলভাবে জমা হয়েছে!",
    "successSubheading": "শীতল জুয়েলারিতে স্বাগতম! আপনার অনবোর্ডিং নথি এবং বিবরণ সফলভাবে জমা দেওয়া হয়েছে।",
    "empIdLabel": "আবেদন রেফারেন্স নম্বর:",
    "successNote": "দয়া করে আপনার রেফারেন্স নম্বর সংরক্ষণ করুন। আপনার বিবরণ এবং নথি লিপিবদ্ধ করা হয়েছে।",
    "ttsUnsupported": "⚠️ আপনার ব্রাউজারে বাংলা ভয়েস ইনস্টল করা নেই। প্রশ্নগুলি নিচে লেখায় প্রদর্শিত হয়েছে।",
    "ttsSupported": "🔊 ভয়েস সহায়তা সক্রিয় রয়েছে।",
    "invalidFileType": "অনুগ্রহ করে একটি সঠিক ফাইল (JPG, PNG) বা PDF নথি আপলোড করুন।",
    "fileTooLarge": "ফাইলের আকার ১৫ MB এর সীমা অতিক্রম করেছে।",
    "docProcessSuccess": "নথি সফলভাবে প্রক্রিয়া করা হয়েছে।",
    "docProcessFail": "নথি স্পষ্ট পড়া যায়নি। দয়া করে পুনরায় আপলোড করুন।",
    "bothDocsRequired": "এগিয়ে যাওয়ার আগে আধার এবং প্যান উভয় নথির নিশ্চিতকরণ প্রয়োজন।",
    "sessionExpired": "আপনার সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে পুনরায় সাইন ইন করুন।",
    "cameraDenied": "ক্যামেরার অনুমতি অস্বীকার করা হয়েছে। অনুগ্রহ করে ব্রাউজার সেটিংসে ক্যামেরা অ্যাক্সেস সক্ষম করুন।",
    "msgValidPhone": "অনুগ্রহ করে ৬, ৭, ৮ বা ৯ দিয়ে শুরু হওয়া একটি সঠিক ১০ সংখ্যার ভারতীয় মোবাইল নম্বর লিখুন।",
    "msgValidOtp": "অনুগ্রহ করে সম্পূর্ণ ৬-সংখ্যার যাচাইকরণ কোডটি লিখুন।",
    "msgInvalidOtp": "ভুল যাচাইকরণ কোড। অনুগ্রহ করে দেখে আবার চেষ্টা করুন।",
    "msgSendOtpFail": "যাচাইকরণ কোড পাঠাতে ব্যর্থ হয়েছে।",
    "msgNetError": "নেটওয়ার্ক সংযোগ ত্রুটি: {error}",
    "msgVerifyError": "যাচাইকরণ ত্রুটি: {error}",
    "msgNoDocData": "নিশ্চিত করার জন্য কোনো তথ্য পাওয়া যায়নি। প্রথমে আপলোড বা সম্পাদনা করুন।",
    "msgEnterAadhaar": "দয়া করে আধার নম্বর লিখুন।",
    "msgEnterValidPAN": "অনুগ্রহ করে একটি সঠিক ১০-সংখ্যার প্যান নম্বর লিখুন (যেমন: ABCDE1234F)।",
    "msgAnswerRequired": "এগিয়ে যাওয়ার আগে অনুগ্রহ করে কথা বলে বা টাইপ করে উত্তর দিন।",
    "msgInvalidEmail": "দয়া করে একটি বৈধ ইমেল ঠিকানা প্রদান করুন (যেমন: name@example.com)।",
    "msgQuestionsLoadFail": "প্রশ্নাবলীর প্রশ্নগুলি লোড করা যায়নি।",
    "msgSubmissionFail": "আবেদন জমা ব্যর্থ হয়েছে।",
    "msgDocBlurry": "ছবিটি যথেষ্ট স্পষ্ট না হওয়ায় সমস্ত তথ্য পড়া সম্ভব হয়নি।",
    "msgDocConfirmNetworkError": "নথি নিশ্চিত করার সময় নেটওয়ার্ক ত্রুটি: {error}",
    "msgDocSaveError": "নথি সংরক্ষণে ত্রুটি: {error}",
    "msgDocValidationFail": "প্রদত্ত নথির তথ্য যাচাইকরণ ব্যর্থ হয়েছে।",
    "msgRateLimitWait": "অত্যধিক প্রচেষ্টা। নিরাপত্তার জন্য, পুনরায় চেষ্টা করার আগে ১৫ মিনিট অপেক্ষা করুন।",
    "msgAccountLocked": "বারবার ব্যর্থ চেষ্টার কারণে অ্যাকাউন্ট সাময়িকভাবে লক করা হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।",
    "msgReviewLoadFail": "প্রার্থীর বিবরণ লোড করা যায়নি।",
    "field_full_name": "পূর্ণ নাম",
    "field_date_of_birth": "জন্ম তারিখ",
    "field_gender": "লিঙ্গ",
    "field_address": "বর্তমান ঠিকানা",
    "field_city": "শহর",
    "field_state": "রাজ্য",
    "field_zip_code": "পিন কোড",
    "field_emergency_contact": "জরুরী যোগাযোগ নম্বর",
    "field_marital_status": "বৈবাহিক অবস্থা",
    "field_blood_group": "রক্তের গ্রুপ",
    "field_email_id": "ইমেল ঠিকানা",
    "portalSubbrand": "কর্মচারী অনবোর্ডিং পোর্টাল",
    "portalSecurityBadge": "256-বিট সুরক্ষিত এনক্রিপশন",
    "stepNodeLang": "ভাষা",
    "stepNodeAuth": "যাচাইকরণ",
    "stepNodeDocs": "নথি",
    "stepNodeQuestions": "প্রশ্নাবলী",
    "stepNodeReview": "পর্যালোচনা",
    "questionSectionPill": "অনুপস্থিত বিবরণ",
    "copyReference": "রেফারেন্স কপি করুন",
    "referenceCopied": "কপি হয়েছে!",
    "resendInSeconds": "{seconds} সেকেন্ডে কোড পুনরায় পাঠান",
    "dragDropText": "ফাইল এখানে টেনে আনুন এবং ড্রপ করুন, অথবা",
    "dropToUpload": "আপলোড করতে ফাইল ড্রপ করুন",
    "secIdentityResidence": "পরিচয় ও বাসস্থানের প্রমাণ (স্বয়ংক্রিয় OCR)",
    "titleResidenceProofCurrent": "বর্তমান আবাসিক প্রমাণ",
    "descResidenceProofCurrent": "বিদ্যুৎ বিল, গ্যাস বিল, পানির বিল, ব্যাঙ্ক স্টেটমেন্ট বা ভোটার আইডি যাতে আপনার বর্তমান আবাসিক ঠিকানা দৃশ্যমান থাকে।",
    "chkSameAsCurrent": "স্থায়ী ঠিকানা বর্তমান আবাসিক ঠিকানার অনুরূপ",
    "titleResidenceProofPermanent": "স্থায়ী আবাসিক প্রমাণ",
    "descResidenceProofPermanent": "সরকারি নথি, ভোটার আইডি বা ইউটিলিটি বিল যাতে আপনার স্থায়ী আবাসিক ঠিকানা দৃশ্যমান থাকে।",
    "resultsSubtextResidence": "দয়া করে ঠিকানা, শহর, রাজ্য এবং ৬-সংখ্যার পিন কোড যাচাই করুন।",
    "fieldHolderName": "নথির ধারকের নাম",
    "fieldAddress": "ঠিকানা",
    "fieldCity": "শহর / জেলা",
    "fieldState": "রাজ্য",
    "fieldPinCode": "পিন কোড",
    "secEmploymentDocs": "পূর্ববর্তী কর্মসংস্থানের নথি",
    "secEmploymentDesc": "পূর্ববর্তী নিয়োগকর্তার কাছ থেকে নিয়োগপত্র, অব্যাহতির চিঠি এবং শেষ ৩ মাসের পে-স্লিপ।",
    "titleAppointmentLetter": "নিয়োগপত্র",
    "descAppointmentLetter": "পূর্ববর্তী সংস্থা দ্বারা প্রদত্ত নিয়োগপত্র।",
    "titleRelievingLetter": "অব্যাহতির চিঠি",
    "descRelievingLetter": "পূর্ববর্তী সংস্থা ছাড়ার সময় প্রদত্ত অভিজ্ঞতা বা অব্যাহতির চিঠি।",
    "secPaySlips": "বেতনের স্লিপ (শেষ ৩ মাস)",
    "descPaySlips": "পূর্ববর্তী চাকরির শেষ ৩ মাসের মাসিক পে-স্লিপ।",
    "titlePaySlip1": "পে-স্লিপ — মাস ১",
    "titlePaySlip2": "পে-স্লিপ — মাস ২",
    "titlePaySlip3": "পে-স্লিপ — মাস ৩",
    "secEducationPhotos": "শিক্ষাগত শংসাপত্র ও ছবি",
    "secEducationPhotosDesc": "শিক্ষাগত মার্কশিট এবং ৩টি পাসপোর্ট সাইজের ছবি।",
    "titleEducationCert": "শিক্ষাগত শংসাপত্র এবং মার্কশিট",
    "descEducationCert": "সর্বোচ্চ যোগ্যতার ডিগ্রি বা মার্কশিট।",
    "secPassportPhotos": "পাসপোর্ট আকারের ছবি",
    "descPassportPhotos": "সাম্প্রতিক ১টি পাসপোর্ট আকারের ছবি।",
    "titlePassportPhoto1": "কর্মচারীর ছবি",
    "titlePassportPhoto2": "ছবি ২",
    "titlePassportPhoto3": "ছবি ৩",
    "badgeUploaded": "আপলোড হয়েছে",
    "uploadedSuccess": "ফাইল সফলভাবে আপলোড হয়েছে",
    "btnReplaceFile": "নথি পরিবর্তন করুন",
    "secReferences": "পেশাদার রেফারেন্স",
    "secReferencesDesc": "পূর্ববর্তী সংস্থার রিপোর্টিং ম্যানেজারদের যোগাযোগের বিবরণ।",
    "secReferenceItem": "রিপোর্টিং ম্যানেজার",
    "lblManagerName": "ম্যানেজারের নাম",
    "lblCompany": "সংস্থা / কোম্পানি",
    "lblDesignation": "পদবী",
    "lblPhone": "ফোন নম্বর",
    "lblEmail": "ইমেল ঠিকানা",
    "lblRelationship": "রিপোর্টিং সম্পর্ক",
    "btnAddReference": "+ রেফারেন্স যোগ করুন",
    "btnRemoveReference": "মুছে ফেলুন",
    "noReferencesYet": "এখনও কোনও রেফারেন্স যোগ করা হয়নি। রিপোর্টিং ম্যানেজার যোগ করতে '+ রেফারেন্স যোগ করুন'-এ ক্লিক করুন।",
    "secResidenceAddress": "বাসস্থানের ঠিকানা",
    "lblCurrentAddress": "বর্তমান ঠিকানা",
    "lblPermanentAddress": "স্থায়ী ঠিকানা",
    "secPreviousEmployment": "পূর্ববর্তী কর্মসংস্থানের রেকর্ড",
    "secEducationAndPhotos": "শিক্ষা ও ছবি",
    "msgEnterAddress": "দয়া করে একটি বৈধ আবাসিক ঠিকানা লিখুন।",
    "catIdentity": "পরিচয় নথি",
    "catEmployment": "কর্মসংস্থান নথি",
    "catEducation": "শিক্ষা ও योग्यता",
    "catReferences": "পেশাদার রেফারেন্স",
    "paneIdentityTitle": "পরিচয় ও আবাসিক নথি (স্বয়ংক্রিয় OCR)",
    "paneIdentityDesc": "আপনার অনবোর্ডিং আবেদনের জন্য মূল প্যান কার্ড, আধার কার্ড এবং আবাসিক প্রমাণ বাধ্যতামূলক। আমাদের স্বয়ংক্রিয় OCR আপনার তথ্য সংগ্রহ ও যাচাই করে।",
    "paneEmploymentTitle": "পূর্ববর্তী কর্মসংস্থানের রেকর্ড (ঐচ্ছিক)",
    "paneEmploymentDesc": "পূর্ববর্তী নিয়োগকর্তার কাছ থেকে নিয়োগপত্র, অবমুক্তি পত্র এবং শেষ ৩ মাসের বেতন স্লিপ।",
    "paneEducationTitle": "শিক্ষা ও যোগ্যতা (ঐচ্ছিক)",
    "paneEducationDesc": "কর্মচারী রেকর্ডের জন্য শিক্ষাগত মার্কশিট এবং ৩টি পাসপোর্ট সাইজের ছবি।",
    "paneReferencesTitle": "পেশাদার রেফারেন্স",
    "paneReferencesDesc": "যাচাইকরণের জন্য পূর্ববর্তী সংস্থার রিপোর্টিং ম্যানেজারদের যোগাযোগের বিশদ প্রদান করুন।",
    "btnNextEmployment": "পরবর্তী: কর্মসংস্থান নথি →",
    "btnBackIdentity": "← পেছনে: পরিচয় নথি",
    "btnNextEducation": "পরবর্তী: শিক্ষা ও योग्यता →",
    "btnBackEmployment": "← পেছনে: কর্মসংস্থান নথি",
    "btnNextReferences": "পরবর্তী: রেফারেন্স",
    "btnBackEducation": "← পেছনে: শিক্ষা ও योग्यता",
    "secPaySlipsDesc": "পূর্ববর্তী কর্মসংস্থানের শেষ ৩ মাসের মাসিক বেতন স্লিপ।",
    "descPaySlip1": "সবচেয়ে সাম্প্রতিক মাসের বেতন স্লিপ",
    "descPaySlip2": "দ্বিতীয় মাসের বেতন স্লিপ",
    "descPaySlip3": "তৃতীয় মাসের বেতন স্লিপ",
    "btnUpload": "আপলোড",
    "btnCamera": "ক্যামেরা",
    "tagAutomatedOCR": "স্বয়ংক্রিয় OCR",
    "tagDirectUpload": "সরাসরি ফাইল আপলোড",
    "tagDirectPhoto": "সরাসরি ছবি আপলোড",
    "guideAcceptedDocs": "গ্রহণযোগ্য ফাইল ফরম্যাট: <strong>JPG, PNG, PDF</strong>",
    "guideMaxSize": "সর্বোচ্চ ফাইল সাইজ: 15 MB",
    "guideAcceptedDocsWithMax": "গ্রহণযোগ্য ফাইল ফরম্যাট: <strong>JPG, PNG, PDF</strong> &bull; সর্বোচ্চ ফাইল সাইজ: 15 MB",
    "btnUploadDoc": "নথি আপলোড করুন",
    "btnTakePhoto": "ছবি তুলুন",
    "btnUploadCert": "শংসাপত্র আপলোড করুন",
    "btnManualPAN": "✏️ প্যান বিবরণ ম্যানুয়ালি লিখুন",
    "btnManualAadhaar": "✏️ আধার বিবরণ ম্যানুয়ালি লিখুন",
    "btnManualResidence": "✏️ ঠিকানা ম্যানুয়ালি লিখুন",
    "btnUploadShort": "আপলোড",
    "btnPhotoShort": "ছবি",
    "btnCameraShort": "ক্যামেরা",
    "btnRetry": "পুনরায় চেষ্টা করুন",
    "btnReuploadRetake": "🔄 পুনরায় আপলোড / পুনরায় ছবি তুলুন",
    "errorTitleIncomplete": "তথ্য নিষ্কাশন অসম্পূর্ণ",
    "resultsHeadingPAN": "নিষ্কাশিত প্যান তথ্য",
    "resultsHeadingAadhaar": "নিষ্কাশিত আধার তথ্য",
    "resultsHeadingResidence": "নিষ্কাশিত আবাসিক ঠিকানার বিবরণ",
    "resultsHeadingPermResidence": "নিষ্কাশিত স্থায়ী ঠিকানার বিবরণ",
    "subtextAadhaar": "অনুগ্রহ করে সাবধানে যাচাই করুন। গোপনীয়তা নিয়ম অনুযায়ী সম্পূর্ণ আধার নম্বর লুকানো হয়েছে।",
    "subtextResidence": "অনুগ্রহ করে ঠিকানা, শহর, রাজ্য এবং ৬-সংখ্যার পিন কোড সঠিক কিনা যাচাই করুন।",
    "subtextPermResidence": "অনুগ্রহ করে স্থায়ী ঠিকানা এবং পিন কোড সঠিক কিনা যাচাই করুন।",
    "labelSameAsCurrent": "স্থায়ী ঠিকানা বর্তমান আবাসিক ঠিকানার অনুরূপ",
    "badgeSameAsCurrent": "✓ বর্তমান ঠিকানার সাথে মেলে",
    "headingPermanentSamePreview": "স্থায়ী ঠিকানার জন্য ব্যবহৃত বর্তমান ঠিকানা",
    "msgPermanentWillMatchCurrent": "যাচাই করার পরে আপনার স্থায়ী ঠিকানা স্বয়ংক্রিয়ভাবে বর্তমান ঠিকানার সাথে মিলবে।",
    "tagSameAsCurrent": "বর্তমান ঠিকানার অনুরূপ",
    "secPaySlipsTitle": "বেতন স্লিপ (গত ৩ মাস)",
    "paneAdditionalTitle": "অতিরিক্ত বিবরণ: কর্মচারীর ছবি",
    "paneAdditionalDesc": "প্রশ্নাবলীতে যাওয়ার আগে অনুগ্রহ করে কর্মচারী রেকর্ডের জন্য হালকা ব্যাকগ্রাউন্ড সহ একটি সাম্প্রতিক পাসপোর্ট আকারের ছবি আপলোড করুন।",
    "secPassportPhotoTitle": "পাসপোর্ট আকারের ছবি (১টি আবশ্যক)",
    "descPassportPhotoStudio": "হালকা ব্যাকগ্রাউন্ড সহ সামনে থেকে তোলা একটি সাম্প্রতিক পাসপোর্ট সাইজের ছবি।",
    "docCompletionPhotoHint": "প্রশ্নাবলীতে যাওয়ার আগে অনুগ্রহ করে আপনার ছবি আপলোড করুন।",
    "btnAddEducationCert": "+ অতিরিক্ত শংসাপত্র আপলোড করুন",
    "btnNextAdditional": "পরবর্তী: অতিরিক্ত বিবরণ →",
    "docProcessing": "নথি আপলোড এবং ওসিআর বিশ্লেষণ হচ্ছে...",
    "docUploading": "নথি আপলোড হচ্ছে...",
    "certUploading": "শংসাপত্র আপলোড হচ্ছে...",
    "btnZoom1x": "1x",
    "btnZoom2x": "2x (ক্লোজ-আপ)",
    "btnTorch": "⚡ টর্চ",
    "btnTorchOn": "⚡ টর্চ চালু",
    "btnBack": "পেছনে",
    "msgConfirmIdentityDocsFirst": "অনুগ্রহ করে এগিয়ে যাওয়ার আগে সমস্ত প্রয়োজনীয় পরিচয় নথি আপলোড এবং নিশ্চিত করুন।",
    "msgConfirmIdentityDocsFirstWithMissing": "অনুগ্রহ করে এগিয়ে যাওয়ার আগে প্রয়োজনীয় পরিচয় নথি আপলোড এবং নিশ্চিত করুন: {missing}.",
    "msgUploadPhotoFirst": "অনুগ্রহ করে প্রশ্নাবলীতে যাওয়ার আগে আপনার ছবি আপলোড করুন।",
    "msgUploadCertFail": "শংসাপত্র আপলোড ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।",
    "fieldAddressLines": "ঠিকানার লাইন",
    "fieldVoterId": "ভোটার আইডি / এপিক নং",
    "badgeExtractedReview": "নিষ্কাশিত — বিবরণ পর্যালোচনা করুন",
    "badgeMismatch": "তথ্য অমিল",
    "badgeVerified": "যাচাইকৃত",
    "badgeOcrFailed": "ওসিআর ব্যর্থ",
    "mismatchDetectedTitle": "তথ্যের অমিল শনাক্ত হয়েছে",
    "mismatchDetectedSub": "অনুগ্রহ করে সাবধানে পর্যালোচনা করুন। আপনি এই মানগুলি ম্যানুয়ালি সম্পাদনা করতে পারেন বা নথি সঠিক হলে নিশ্চিত করতে পারেন।",
    "btnRestorePrevious": "পূর্ববর্তী বিবরণ রাখুন",
    "btnChangeReplace": "🔄 পরিবর্তন / প্রতিস্থাপন করুন",
    "fileAttachedSuccess": "✓ আপলোড করা হয়েছে এবং অনবোর্ডিং আবেদনের সাথে সংযুক্ত",
    "btnViewFile": "👁️ দেখুন",
    "overallDocsCompletion": "সামগ্রিক নথি সমাপ্তি",
    "overallDocsCount": "{uploaded}টি নথি আপলোড করা হয়েছে ({done}/{total}টি প্রয়োজনীয় সম্পন্ন)",
    "overallDocsPill": "{pct}% সম্পন্ন",
    "overallDocsReady": "প্রয়োজনীয় নথি প্রস্তুত ✓",
    "overallDocsHint": "পরিচয় যাচাইকরণ: আধার, প্যান এবং আবাসিক প্রমাণের স্বয়ংক্রিয় OCR যাচাইকরণ করা হয়।",
    "badgeOptionalEmp": "{done}/5 (ঐচ্ছিক)",
    "badgeUploadedOptional": "{count}টি আপলোড করা হয়েছে (ঐচ্ছিক)",
    "badgePhotoCount": "{done}/1 ছবি",
    "badgeAllPhotosStatus": "1 টির মধ্যে {done}টি আপলোড করা হয়েছে",
    "msgIdAndPhotoDone": "✓ প্রয়োজনীয় পরিচয় নথি এবং ছবি সম্পূর্ণ হয়েছে। আপনি প্রশ্নাবলীতে যেতে পারেন।",
    "msgIdRequiredBeforeProceed": "এগিয়ে যাওয়ার আগে পরিচয় নথি আপলোড এবং নিশ্চিত করতে হবে।",
    "btnBackDocs": "ফিরে যান: নথি",
    "placeholderAnswer": "আপনার উত্তর লিখুন বা বলুন...",
    "certAdditionalSaved": "✓ অতিরিক্ত যোগ্যতা সংরক্ষিত হয়েছে",
    "btnRemove": "মুছে ফেলুন",
    "mismatchNameDetail": "আবেদনে প্রার্থীর নাম (\"{profName}\") {cardTitle}-এ নামের (\"{docName}\") থেকে আলাদা।",
    "mismatchPinDetail": "নথি থেকে নিষ্কাশিত পিন কোড ({docZip}) নিবন্ধিত পিন কোড ({profZip}) থেকে আলাদা।",
    "placeholderHolderName": "যেমন রাহুল শর্মা",
    "placeholderAddress": "ফ্ল্যাট নং, ভবন, রাস্তার নাম",
    "placeholderCity": "শহর / জেলা",
    "placeholderState": "রাজ্য",
    "placeholderPinCode": "৬-সংখ্যার পিন কোড",
    "uploadedFileDefault": "আপলোড করা ফাইল",
    "badgeAllPhotosInitial": "১ টির মধ্যে ০টি আপলোড করা হয়েছে",
    "errNotPanCard": "ছবিটি আয়কর প্যান কার্ড বলে মনে হচ্ছে না।",
    "errPanUnreadable": "প্যান কার্ড সনাক্ত হয়েছে, কিন্তু প্যান নম্বর পরিষ্কারভাবে পড়া যায়নি। অনুগ্রহ করে ভালো আলোতে আবার ছবি তুলুন।",
    "errNotAadhaarCard": "ছবিটি ভারত সরকারের আধার কার্ড বলে মনে হচ্ছে না।",
    "errAadhaarUnreadable": "আধার কার্ড সনাক্ত হয়েছে, কিন্তু আধার নম্বর পড়া যায়নি। অনুগ্রহ করে ভালো আলোতে আবার ছবি তুলুন।",
    "errNotResidenceProof": "ছবিটি বৈধ আবাসিক প্রমাণ নথি বলে মনে হচ্ছে না (বিদ্যুৎ বিল, জল বিল, গ্যাস বিল, ভাড়া চুক্তি, ব্যাঙ্ক স্টেটমেন্ট, বা ঠিকানার নথি)।",
    "errResidenceUnreadable": "আবাসিক প্রমাণ সনাক্ত হয়েছে, কিন্তু ঠিকানা এবং পিন কোড পরিষ্কারভাবে পড়া যায়নি। অনুগ্রহ করে আবার স্পষ্ট ছবি তুলুন।",
    "errConfirmDocFields": "নথির তথ্য নিশ্চিত করা যায়নি।",
    "cameraStreamFail": "ক্যামেরা স্ট্রিম পাওয়া যায়নি।",
    "msgNetRequestFailed": "নেটওয়ার্ক অনুরোধ ব্যর্থ হয়েছে। অনুগ্রহ করে আপনার ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "tagMasked": "[লুকানো]",
    "catAdditional": "অতিরিক্ত বিবরণ",
    "tagRequired": "বাধ্যতামূলক",
    "tagOptional": "ঐচ্ছিক",
    "tagCompleted": "সম্পূর্ণ",
    "tagPending": "মুলতুবি",
    "tagPhoto": "ছবি",
    "tagDocsReady": "নথি প্রস্তুত",
    "badgeProcessing": "প্রক্রিয়াকরণ হচ্ছে...",
    "uploadFailed": "আপলোড ব্যর্থ হয়েছে",
    "uploadSuccessful": "আপলোড সফল হয়েছে",
    "btnReplaceDoc": "নথি পরিবর্তন করুন",
    "btnRemoveDoc": "নথি মুছে ফেলুন",
    "btnContinue": "চালিয়ে যান",
    "btnPrevious": "পূর্ববর্তী",
    "btnSaveContinue": "সংরক্ষণ করুন এবং চালিয়ে যান",
    "ariaUploadResidenceCurrent": "ডিভাইস থেকে বর্তমান আবাসিক প্রমাণ আপলোড করুন",
    "ariaCameraResidenceCurrent": "ক্যামেরা দিয়ে আবাসিক প্রমাণের ছবি তুলুন",
    "ariaUploadResidencePerm": "ডিভাইস থেকে স্থায়ী আবাসিক প্রমাণ আপলোড করুন",
    "ariaCameraResidencePerm": "ক্যামেরা দিয়ে ছবি তুলুন",
    "docWizardStep": "নথি {current} / {total}",
    "docWizardProgress": "নথি উইজার্ড অগ্রগতি",
    "btnListenAgain": "পুনরায় শুনুন",
    "ariaListenAgain": "নির্দেশনাটি জোরে শুনুন",
    "msgConfirmDocToContinue": "অগ্রসর হওয়ার আগে অনুগ্রহ করে এই নথির বিবরণ নিশ্চিত করুন।",
    "msgConfirmPermAddressFirst": "চালিয়ে যাওয়ার আগে অনুগ্রহ করে আপনার স্থায়ী ঠিকানার প্রমাণ নিশ্চিত করুন।",
    "msgPermanentAddressSameNote": "আপনার স্থায়ী ঠিকানা আপনার যাচাইকৃত বর্তমান ঠিকানার সাথে মিলবে। পৃথক আপলোডের প্রয়োজন নেই।",
    "tagDocStepMandatory": "বাধ্যতামূলক",
    "tagDocStepOptional": "ঐচ্ছিক",
    "tagDocStepConfirmed": "নিশ্চিত",
    "catResidence": "ঠিকানা যাচাইকরণ",
    "voice_Aadhaar": "অনুগ্রহ করে আপনার আধার কার্ড আপলোড করুন। পরিষ্কার ছবি তুলুন বা ফাইল আপলোড করুন।",
    "voice_PAN": "অনুগ্রহ করে আপনার প্যান কার্ড আপলোড করুন। বিশদগুলি স্পষ্টভাবে দৃশ্যমান তা নিশ্চিত করুন।",
    "voice_ResidenceProofCurrent": "অনুগ্রহ করে আপনার বর্তমান ঠিকানার প্রমাণ আপলোড করুন, যেমন বিদ্যুৎ বিল বা ভোটার কার্ড।",
    "voice_ResidenceProofPermanent": "অনুগ্রহ করে আপনার স্থায়ী ঠিকানার প্রমাণ আপলোড করুন, বা বর্তমান ঠিকানার মতো হলে নিশ্চিত করুন।",
    "voice_AppointmentLetter": "যদি উপলব্ধ থাকে তবে অনুগ্রহ করে পূর্ববর্তী নিয়োগপত্র আপলোড করুন। এটি ঐচ্ছিক।",
    "voice_RelievingLetter": "যদি উপলব্ধ থাকে তবে অনুগ্রহ করে পূর্ববর্তী রিলিজ লেটার আপলোড করুন। এটি ঐচ্ছিক।",
    "voice_PaySlip1": "যদি উপলব্ধ থাকে তবে অনুগ্রহ করে সাম্প্রতিক মাসের পে স্লিপ আপলোড করুন। এটি ঐচ্ছিক।",
    "voice_PaySlip2": "যদি উপলব্ধ থাকে তবে অনুগ্রহ করে দ্বিতীয় মাসের পে স্লিপ আপলোড করুন। এটি ঐচ্ছিক।",
    "voice_PaySlip3": "যদি উপলব্ধ থাকে তবে অনুগ্রহ করে তৃতীয় মাসের পে স্লিপ আপলোড করুন। এটি ঐচ্ছিক।",
    "voice_EducationCert": "যদি উপলব্ধ থাকে তবে অনুগ্রহ করে আপনার শিক্ষাগত শংসাপত্র বা মার্কশিট আপলোড করুন। এটি ঐচ্ছিক।",
    "voice_PassportPhoto1": "অনুগ্রহ করে হালকা পটভূমির সাথে আপনার পাসপোর্ট সাইজের ছবি আপলোড করুন।",
    "ariaCameraPreview": "ক্যামেরা লাইভ প্রিভিউ",
    "lblDocPhotoCompulsory": "নথির ছবি (বাধ্যতামূলক)",
    "hintDocPhotoCompulsory": "ম্যানুয়ালি বিশদ প্রবেশ করানোর সময়ও আপনার নথির একটি পরিষ্কার ছবি আপলোড করা বাধ্যতামূলক।",
    "msgPhotoCompulsory": "{doc}-এর জন্য ছবি আপলোড বাধ্যতামূলক। অনুগ্রহ করে একটি ছবি আপলোড বা তুলুন।",
    "badgePhotoAttached": "✓ ছবি সংযুক্ত",
    "badgePhotoMissing": "⚠️ ছবি প্রয়োজন",
    "btnConfirmPhoto": "✓ ছবি নিশ্চিত করুন",
    "btnRetakePhoto": "🔄 পুনরায় তুলুন / পরিবর্তন করুন",
    "btnUploadPhoto": "ছবি আপলোড করুন",
    "badgePendingConfirm": "ছবি প্রস্তুত — নীচে নিশ্চিত করুন",
    "photoReadyToUpload": "ছবি প্রস্তুত — নিশ্চিত করলে আপলোড করা হবে।"
  }
};

  let resendTimer = null;
  function startResendCountdown(seconds) {
    const btnResend = $("btnResendOtp");
    if (!btnResend) return;
    if (resendTimer) clearInterval(resendTimer);
    btnResend.disabled = true;
    let remaining = seconds || 45;
    btnResend.innerText = t("resendInSeconds", { seconds: remaining });
    resendTimer = setInterval(function () {
      remaining--;
      if (remaining <= 0) {
        clearInterval(resendTimer);
        resendTimer = null;
        btnResend.disabled = false;
        btnResend.innerText = t("btnResendOtp");
      } else {
        btnResend.innerText = t("resendInSeconds", { seconds: remaining });
      }
    }, 1000);
  }

  window.copyReferenceNumber = function () {
    const empIdEl = $("successEmployeeId");
    const btn = $("btnCopyRef");
    if (!empIdEl) return;
    const ref = empIdEl.innerText.trim();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ref).then(function () {
        if (btn) {
          const orig = btn.innerText;
          btn.innerText = t("referenceCopied");
          setTimeout(function () { btn.innerText = orig; }, 2000);
        }
      }).catch(function () {});
    }
  };

  function setupDragAndDrop() {
    ["Aadhaar", "PAN"].forEach(function (docType) {
      const card = $("card" + docType);
      if (!card) return;
      ["dragenter", "dragover"].forEach(function (eventName) {
        card.addEventListener(eventName, function (e) {
          e.preventDefault();
          e.stopPropagation();
          card.classList.add("dragover");
        }, false);
      });
      ["dragleave", "drop"].forEach(function (eventName) {
        card.addEventListener(eventName, function (e) {
          e.preventDefault();
          e.stopPropagation();
          card.classList.remove("dragover");
        }, false);
      });
      card.addEventListener("drop", function (e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        if (files && files.length > 0) {
          const file = files[0];
          if (file.size > 15 * 1024 * 1024) {
            showGlobalAlert(t("fileTooLarge"), true);
            return;
          }
          return processDocumentFile(docType, file);
        }
      }, false);
    });
  }


  // Helper DOM selectors
  function $(id) {
    return document.getElementById(id);
  }

  /**
   * Centralized Translation Helper: t(key, params, fallback)
   * - Retrieves translation in state.language
   * - Falls back to English if key is missing in target language
   * - Falls back to provided fallback or key if missing in English
   * - Detects and logs missing keys during development
   * - Replaces {param} template placeholders
   */
  function t(key, params, fallback) {
    const currentLang = state.language || "en";
    let text = TRANSLATIONS[currentLang] ? TRANSLATIONS[currentLang][key] : undefined;

    // Fallback to English
    if (text === undefined || text === null) {
      text = TRANSLATIONS.en ? TRANSLATIONS.en[key] : undefined;
    }

    // Fallback if missing completely
    if (text === undefined || text === null) {
      if (fallback !== undefined) {
        text = fallback;
      } else {
        text = key;
        if (typeof console !== "undefined" && console.warn) {
          console.warn(`[i18n] Missing translation key: "${key}" for language: "${currentLang}"`);
        }
      }
    }

    // Parameter substitution: {paramName}
    if (params && typeof params === "object") {
      for (const [k, v] of Object.entries(params)) {
        text = text.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
      }
    }

    return text;
  }

  // Expose globally for dev console and cross-module inspection
  window.t = t;
  window.getTranslation = t;

  function getCsrfToken() {
    if (typeof window !== "undefined") {
      if (window.frappe && window.frappe.csrf_token && window.frappe.csrf_token !== "{{ csrf_token }}") {
        return window.frappe.csrf_token;
      }
      if (window.csrf_token && window.csrf_token !== "{{ csrf_token }}") {
        return window.csrf_token;
      }
    }
    const meta = document.querySelector('meta[name="csrf-token"]');
    if (meta && meta.content && meta.content !== "{{ csrf_token }}") {
      return meta.content;
    }
    const cookieStr = typeof document !== "undefined" && document.cookie ? document.cookie : "";
    const match = cookieStr.match(/(?:^|;\s*)csrf_token=([^;]+)/);
    if (match) {
      return decodeURIComponent(match[1]);
    }
    return "";
  }

  function extractErrorMessage(data, fallbackKey = "An unexpected error occurred.") {
    if (!data) return t(fallbackKey, null, fallbackKey);
    let msg = "";
    if (data.message && typeof data.message === "string") msg = data.message;
    else if (data.exc_message) msg = data.exc_message;
    else if (data._server_messages) {
      try {
        const msgs = JSON.parse(data._server_messages);
        if (Array.isArray(msgs) && msgs.length > 0) {
          const parsed = typeof msgs[0] === "string" ? JSON.parse(msgs[0]) : msgs[0];
          if (parsed && parsed.message) msg = parsed.message;
        }
      } catch (e) {}
    }
    if (!msg && data.exception) {
      const parts = String(data.exception).split(":");
      msg = parts.length > 1 ? parts.slice(1).join(":").trim() : String(data.exception);
    }
    if (!msg && data.error) msg = typeof data.error === "object" ? JSON.stringify(data.error) : String(data.error);

    if (!msg) return t(fallbackKey, null, fallbackKey);

    const msgStr = typeof msg === "string" ? msg : (typeof msg === "object" ? JSON.stringify(msg) : String(msg));

    // Map known backend error strings to localized translations
    if (msgStr.includes("valid 10-digit Indian mobile number")) return t("msgValidPhone");
    if (msgStr.includes("Too many attempts") || msgStr.includes("wait 15 minutes")) return t("msgRateLimitWait");
    if (msgStr.includes("Account temporarily locked") || msgStr.includes("temporarily locked")) return t("msgAccountLocked");
    if (msgStr.includes("OTP has expired") || msgStr.includes("not requested")) return t("sessionExpired");
    if (msgStr.includes("Invalid verification code") || msgStr.includes("Invalid OTP")) return t("msgInvalidOtp");
    if (msgStr.includes("Maximum verification attempts exceeded")) return t("msgAccountLocked");
    if (msgStr.includes("Missing authentication token") || msgStr.includes("Invalid or expired onboarding session")) return t("sessionExpired");
    if (msgStr.includes("File exceeds") || msgStr.includes("15 MB limit")) return t("fileTooLarge");
    if (msgStr.includes("Unsupported file format")) return t("invalidFileType");
    if (msgStr.includes("Please enter Aadhaar number")) return t("msgEnterAadhaar");
    if (msgStr.includes("Invalid PAN number format")) return t("msgEnterValidPAN");
    if (msgStr.includes("Image does not appear to be an Income Tax PAN Card")) return t("errNotPanCard");
    if (msgStr.includes("PAN card detected, but the PAN number could not be read clearly")) return t("errPanUnreadable");
    if (msgStr.includes("Image does not appear to be a Government of India Aadhaar Card")) return t("errNotAadhaarCard");
    if (msgStr.includes("Aadhaar card detected, but Aadhaar number could not be read")) return t("errAadhaarUnreadable");
    if (msgStr.includes("Image does not appear to be a valid residence proof")) return t("errNotResidenceProof");
    if (msgStr.includes("Residence proof detected, but address and PIN code could not be read")) return t("errResidenceUnreadable");
    if (msgStr.includes("Could not confirm document fields")) return t("errConfirmDocFields");
    if (msgStr.includes("Unable to obtain camera stream")) return t("cameraStreamFail");
    if (msgStr.includes("Network request failed")) return t("msgNetRequestFailed");

    return msgStr;
  }

  async function apiFetch(url, options = {}) {
    const opts = Object.assign({}, options);
    opts.headers = Object.assign({}, opts.headers);
    const csrfToken = getCsrfToken();
    if (csrfToken) {
      opts.headers["X-Frappe-CSRF-Token"] = csrfToken;
    }
    if (state.sessionToken && !opts.headers["X-Onboarding-Token"]) {
      opts.headers["X-Onboarding-Token"] = state.sessionToken;
    }
    try {
      const res = await fetch(url, opts);
      if (res.status === 401 || res.status === 403) {
        if (state.sessionToken) {
          state.sessionToken = null;
          state.draftName = null;
          sessionStorage.removeItem("onb_token");
          sessionStorage.removeItem("onb_draft");
          updateStepper(2, "step2");
          showStage("stageAuth");
          showGlobalAlert(t("sessionExpired"), true);
        }
      }
      return res;
    } catch (err) {
      throw err;
    }
  }

  let globalAlertTimer = null;
  function showGlobalAlert(message, isError) {
    const box = $("globalAlert");
    const text = $("globalAlertText");
    const icon = $("globalAlertIcon");
    if (!box || !text) return;
    text.innerText = message;
    icon.innerText = isError ? "⚠️" : "ℹ️";
    box.className = "alert-banner " + (isError ? "alert-danger" : "alert-info");
    box.style.display = "flex";

    if (globalAlertTimer) clearTimeout(globalAlertTimer);
    globalAlertTimer = setTimeout(function () {
      hideGlobalAlert();
    }, 5000);
  }

  function hideGlobalAlert() {
    const box = $("globalAlert");
    if (box) box.style.display = "none";
    if (globalAlertTimer) {
      clearTimeout(globalAlertTimer);
      globalAlertTimer = null;
    }
  }
  window.hideGlobalAlert = hideGlobalAlert;

  function showStage(stageId) {
    // Prevent premature navigation to questionnaire or review before required documents are completed
    if (stageId === "stageQuestionnaire" || stageId === "stageReview") {
      if (!isIdentityConfirmed() || state.documents.PassportPhoto1?.status !== "Uploaded") {
        stageId = "stageDocuments";
        setTimeout(() => {
          if (!isIdentityConfirmed()) {
            switchDocCategory("identity");
            showGlobalAlert(t("msgConfirmIdentityDocsFirst"), true);
          } else {
            switchDocCategory("additional");
            showGlobalAlert(t("msgUploadPhotoFirst"), true);
          }
        }, 50);
      }
    }

    state.currentStageId = stageId;
    sessionStorage.setItem("onb_stage", stageId);
    document.querySelectorAll(".stage-card").forEach(el => el.classList.remove("active"));
    const target = $(stageId);
    if (target) target.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (stageId === "stageDocuments") {
      let step = state.currentDocStepIndex || 0;
      const savedStep = sessionStorage.getItem("onb_doc_step");
      if (typeof clampDocStep === "function") {
        step = clampDocStep(savedStep !== null ? savedStep : step);
      } else if (savedStep !== null) {
        const parsed = parseInt(savedStep, 10);
        if (!isNaN(parsed) && parsed >= 0 && parsed < (window.DOC_STEPS || []).length) {
          step = parsed;
        }
      }
      if (typeof window.showDocStep === "function") {
        window.showDocStep(step, true);
      }
    }

    const btnChange = $("btnChangeLang");
    if (btnChange) {
      btnChange.style.display = stageId === "stageLanguage" ? "none" : "inline-block";
    }
  }

  function updateStepper(stepNum, titleKey) {
    state.currentStep = stepNum;
    if (titleKey) state.currentTitleKey = titleKey;
    const fill = $("stepperFill");
    const titleEl = $("stepTitle");
    const countEl = $("stepCounter");
    const track = $("stepperProgressBar");

    const effectiveKey = titleKey || state.currentTitleKey || ("step" + stepNum);
    if (fill) fill.style.width = (stepNum * 20) + "%";
    if (titleEl) titleEl.innerText = t(effectiveKey);
    if (countEl) countEl.innerText = `${stepNum} ${t("stepCount")}`;
    if (track) track.setAttribute("aria-valuenow", stepNum);

    // Update 5-node visual stepper
    for (let i = 1; i <= 5; i++) {
      const node = $("stepNode" + i);
      if (node) {
        const dot = node.querySelector(".stepper-node-dot");
        if (i < stepNum) {
          node.className = "stepper-node completed";
          if (dot) dot.innerHTML = "✓";
        } else if (i === stepNum) {
          node.className = "stepper-node active";
          if (dot) dot.textContent = i;
        } else {
          node.className = "stepper-node";
          if (dot) dot.textContent = i;
        }
      }
    }
  }

  function applyTranslations(lang) {
    if (!lang) lang = state.language || "en";
    state.language = lang;
    sessionStorage.setItem("onb_lang", lang);
    localStorage.setItem("onb_lang", lang);
    document.documentElement.lang = lang;

    // 1. Static text elements via [data-i18n]
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const key = el.getAttribute("data-i18n");
      if (key) {
        const trans = t(key);
        // Safety guard: Never replace human-readable text with raw identifier if key is missing
        if (trans && trans !== key) {
          el.textContent = trans;
        }
      }
    });

    // 2. HTML text elements via [data-i18n-html]
    document.querySelectorAll("[data-i18n-html]").forEach(el => {
      const key = el.getAttribute("data-i18n-html");
      if (key) {
        el.innerHTML = t(key);
      }
    });

    // 3. Placeholder attributes via [data-i18n-placeholder]
    document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (key) {
        el.placeholder = t(key);
      }
    });

    // 4. Accessibility aria-label attributes via [data-i18n-aria]
    document.querySelectorAll("[data-i18n-aria]").forEach(el => {
      const key = el.getAttribute("data-i18n-aria");
      if (key) {
        el.setAttribute("aria-label", t(key));
      }
    });

    // 5. Language badge
    const badge = $("currentLangBadge");
    if (badge) {
      const langLabels = {
        mr: "मराठी (Marathi)",
        hi: "हिन्दी (Hindi)",
        en: "English",
        gu: "ગુજરાતી (Gujarati)",
        bn: "বাংলা (Bengali)"
      };
      badge.textContent = langLabels[lang] || "English";
    }

    // 6. Header Change Language button visibility
    const btnChange = $("btnChangeLang");
    if (btnChange) {
      btnChange.style.display = state.currentStageId === "stageLanguage" ? "none" : "inline-block";
    }

    // 6b. Ensure wizard navigation buttons always have exactly one clean arrow
    const wizardNextBtn = $("btnDocWizardNext");
    if (wizardNextBtn && typeof formatButtonWithArrow === "function") {
      const idx = state.currentDocStepIndex || 0;
      const isLast = (idx === (window.DOC_STEPS || []).length - 1);
      const nextLabel = isLast ? (t("btnContinueToQuestions") || t("btnContinue")) : t("btnContinue");
      wizardNextBtn.innerHTML = formatButtonWithArrow(nextLabel, "right");
    }
    const wizardPrevBtn = $("btnDocWizardPrev");
    if (wizardPrevBtn && typeof formatButtonWithArrow === "function") {
      wizardPrevBtn.innerHTML = formatButtonWithArrow(t("btnBack"), "left");
    }

    // 7. Stepper header
    if (state.currentStep) {
      updateStepper(state.currentStep, state.currentTitleKey || ("step" + state.currentStep));
    }

    // 8. Dev OTP tag and message
    const devTag = document.querySelector(".dev-otp-tag");
    if (devTag) devTag.textContent = t("tagDevMode");
    const devText = $("devOtpText");
    if (devText && devText.dataset.rawOtp) {
      devText.innerHTML = t("devOtpMessageWithCode", { code: devText.dataset.rawOtp });
    } else if (devText) {
      devText.innerHTML = t("devOtpMessage");
    }

    // 9. Update Document Intake cards
    Object.keys(state.documents).forEach(docType => {
      const docState = state.documents[docType];
      if (!docState) return;

      if (docState.status === "Uploaded") {
        renderUploadedFileBox(docType, docState.doc_id || t("uploadedFileDefault"), docState.file_url);
      } else if (docState.data && Object.keys(docState.data).length > 0) {
        renderExtractedResults(docType, docState.data);
      }

      const badgeEl = $("badge" + docType);
      if (badgeEl) {
        if (docState.status === "User Confirmed") {
          badgeEl.textContent = t("badgeConfirmed");
          badgeEl.className = "status-badge badge-confirmed";
        } else if (docState.status === "Extracted") {
          badgeEl.textContent = t("badgeExtracted");
          badgeEl.className = "status-badge badge-extracted";
        } else if (docState.status === "Uploaded") {
          badgeEl.textContent = t("badgeUploaded");
          badgeEl.className = "status-badge badge-confirmed";
        } else if (docState.status === "Manually Entered") {
          badgeEl.textContent = t("badgeManuallyEntered");
          badgeEl.className = "status-badge badge-confirmed";
        } else if (docState.status === "Needs Re-upload") {
          badgeEl.textContent = t("badgeNeedsReupload");
          badgeEl.className = "status-badge badge-danger";
        } else {
          badgeEl.textContent = t("badgeNotUploaded");
          badgeEl.className = "status-badge badge-pending";
        }
      }

      if (docState.status === "User Confirmed" || docState.status === "Manually Entered") {
        renderConfirmedCheckRow(docType);
      } else if (docState.status === "Extracted") {
        renderDocumentActionButtons(docType);
      }
    });

    // 9b. Professional References & Extra Education Certs
    renderReferences();
    renderExtraEducationCerts();

    checkDocumentCompletion();
    initDragAndDrop();
    updateVoiceStatusNotice();

    // 10. Update active questionnaire elements if visible
    if (state.currentStageId === "stageQuestionnaire" && state.questions && state.questions.length > 0) {
      renderCurrentQuestion();
    }

    // 11. Update review screen if visible
    if (state.currentStageId === "stageReview") {
      showReviewStage();
    }
  }

  // ============================================================
  // VOICE & TTS DETECTION
  // ============================================================
  function findIndianVoice(voices, locale) {
    if (!voices || voices.length === 0) return null;
    const requestedLocale = (locale || "en-IN").toLowerCase().replace("_", "-");
    const langCode = requestedLocale.slice(0, 2);
    const indianVoicePattern = /(india|indian|aarohi|ravi|heera|veena|hemant|kalpana|google hindi|lekha|madhur|neerja|geeta)/i;

    let match = voices.find(v => (v.lang || "").toLowerCase().replace("_", "-") === requestedLocale);
    if (match) return match;

    match = voices.find(v => (v.lang || "").toLowerCase().replace("_", "-") === `${langCode}-in`);
    if (match) return match;

    match = voices.find(v => (v.lang || "").toLowerCase().replace("_", "-").startsWith(`${langCode}-`));
    if (match) return match;

    match = voices.find(v => (v.lang || "").toLowerCase().replace("_", "-").startsWith(langCode));
    if (match) return match;

    match = voices.find(v => indianVoicePattern.test(v.name));
    if (match) return match;

    return voices[0] || null;
  }

  function checkVoiceSupport(langCode) {
    if (!window.speechSynthesis) return false;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return false;
    return !!findIndianVoice(voices, LANG_TAGS[langCode] || "en-IN");
  }

  function initSpeechSynthesis() {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.onvoiceschanged = function () {
      state.voicesLoaded = true;
      updateVoiceStatusNotice();
    };
    window.speechSynthesis.getVoices();
  }

  function updateVoiceStatusNotice() {
    const note = $("ttsCapabilityNote");
    const hasVoice = checkVoiceSupport(state.language);
    state.ttsAvailable = hasVoice;

    if (note) {
      if (!hasVoice) {
        note.innerHTML = `<span>${t("ttsUnsupported")}</span>`;
        note.style.display = "block";
      } else {
        note.innerHTML = `<span>${t("ttsSupported")}</span>`;
        note.style.display = "block";
      }
    }
  }

  // ============================================================
  // STAGE 1: LANGUAGE SELECTION
  // ============================================================
  window.selectLanguage = async function (langCode, langLabel) {
    state.language = langCode;
    state._lastSpokenDoc = null;
    state._lastSpokenLang = null;
    sessionStorage.setItem("onb_lang", langCode);
    localStorage.setItem("onb_lang", langCode);

    applyTranslations(langCode);

    if (state.sessionToken) {
      apiFetch("/api/method/employee_onboarding.api.onboarding.update_language", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Onboarding-Token": state.sessionToken
        },
        body: JSON.stringify({ language: langCode })
      }).catch(() => {});
    }

    const prevStage = state.previousStageBeforeLanguageChange;
    state.previousStageBeforeLanguageChange = null;

    if (prevStage === "stageQuestionnaire") {
      updateStepper(4, "step4");
      showStage("stageQuestionnaire");
      try {
        const res = await apiFetch(`/api/method/employee_onboarding.api.onboarding.get_questions?language=${state.language}`, {
          headers: { "X-Onboarding-Token": state.sessionToken }
        });
        const data = await res.json();
        if (data.message && data.message.questions) {
          state.questions = data.message.questions;
          renderCurrentQuestion();
        }
      } catch (e) {}
    } else if (prevStage === "stageReview") {
      showReviewStage();
    } else if (prevStage === "stageDocuments") {
      updateStepper(3, "step3");
      showStage("stageDocuments");
      refreshDocumentState();
    } else {
      updateStepper(2, "step2");
      showStage("stageAuth");
    }
  };

  window.showLanguageSelection = function () {
    state.previousStageBeforeLanguageChange = state.currentStageId || (state.sessionToken ? "stageDocuments" : "stageAuth");
    updateStepper(1, "step1");
    showStage("stageLanguage");
  };

  // ============================================================
  // STAGE 2: MOBILE OTP SIGN IN
  // ============================================================
  function normalizePhone(raw) {
    let cleaned = String(raw || "").trim().replace(/[^\d+]/g, "");
    if (cleaned.startsWith("+91")) cleaned = cleaned.slice(3);
    else if (cleaned.startsWith("91") && cleaned.length === 12) cleaned = cleaned.slice(2);
    else if (cleaned.startsWith("0") && cleaned.length === 11) cleaned = cleaned.slice(1);
    return cleaned;
  }

  window.handleSendOtp = async function () {
    hideGlobalAlert();
    const phoneInput = $("phoneInput");
    const phone = normalizePhone(phoneInput ? phoneInput.value : "");

    if (!phone || !/^[6-9]\d{9}$/.test(phone)) {
      showGlobalAlert(t("msgValidPhone"), true);
      return;
    }

    state.phone = phone;
    const btn = $("btnSendOtp");
    btn.disabled = true;
    btn.innerText = t("btnSendingOtp");

    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.auth.send_otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone, language: state.language })
      });
      const data = await res.json();

      if (data.message && data.message.success) {
        $("otpPhoneGroup").style.display = "none";
        $("otpCodeGroup").style.display = "block";
        startResendCountdown(45);

        if (data.message.is_dev || data.message.dev_otp) {
          const devBanner = $("devOtpBanner");
          const devText = $("devOtpText");
          const devTag = document.querySelector(".dev-otp-tag");
          if (devTag) devTag.textContent = t("tagDevMode");
          if (devBanner && devText) {
            const code = data.message.dev_otp || "123456";
            devText.dataset.rawOtp = code;
            devText.innerHTML = t("devOtpMessageWithCode", { code: code });
            devBanner.style.display = "block";
          }
        }

        const otpField = $("otpInput");
        if (otpField) {
          otpField.value = "";
          otpField.focus();
        }
      } else {
        const err = extractErrorMessage(data, "msgSendOtpFail");
        showGlobalAlert(err, true);
      }
    } catch (err) {
      showGlobalAlert(t("msgNetError", { error: err.message }), true);
    } finally {
      btn.disabled = false;
      btn.innerText = t("btnSendOtp");
    }
  };

  window.handleVerifyOtp = async function () {
    hideGlobalAlert();
    const otpInput = $("otpInput");
    const otp = (otpInput ? otpInput.value : "").trim();

    if (!otp || otp.length !== 6 || !/^\d{6}$/.test(otp)) {
      showGlobalAlert(t("msgValidOtp"), true);
      return;
    }

    const btn = $("btnVerifyOtp");
    btn.disabled = true;
    btn.innerText = t("btnVerifying");

    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.auth.verify_otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: state.phone,
          otp: otp,
          language: state.language
        })
      });
      const data = await res.json();

      if (data.message && data.message.success) {
        if (resendTimer) { clearInterval(resendTimer); resendTimer = null; }
        state.sessionToken = data.message.session_token;
        state.draftName = data.message.draft_name;
        sessionStorage.setItem("onb_token", state.sessionToken);
        sessionStorage.setItem("onb_draft", state.draftName);
        if (data.message.selected_language && ["en", "mr", "hi", "gu", "bn"].includes(data.message.selected_language)) {
          state.language = data.message.selected_language;
          sessionStorage.setItem("onb_lang", state.language);
          localStorage.setItem("onb_lang", state.language);
        }
        applyTranslations(state.language);

        // Reset document card states for fresh intake
        resetDocumentCard("Aadhaar");
        resetDocumentCard("PAN");
        resetDocumentCard("ResidenceProofCurrent");
        resetDocumentCard("ResidenceProofPermanent");
        state.documents = getDefaultDocState();
        state.currentDocStepIndex = 0;
        sessionStorage.removeItem("onb_doc_step");
        checkDocumentCompletion();
        initDragAndDrop();
        if (typeof window.showDocStep === "function") {
          window.showDocStep(state.currentDocStepIndex || 0, false);
        }

        updateStepper(3, "step3");
        showStage("stageDocuments");
        refreshDocumentState();
      } else {
        const err = extractErrorMessage(data, "msgInvalidOtp");
        showGlobalAlert(err, true);
      }
    } catch (err) {
      showGlobalAlert(t("msgVerifyError", { error: err.message }), true);
    } finally {
      btn.disabled = false;
      btn.innerText = t("btnVerifyOtp");
    }
  };

  window.handleEditPhone = function () {
    $("otpCodeGroup").style.display = "none";
    $("otpPhoneGroup").style.display = "block";
    const devBanner = $("devOtpBanner");
    if (devBanner) devBanner.style.display = "none";
  };

  window.handleResendOtp = function () {
    window.handleEditPhone();
    window.handleSendOtp();
  };

  // ============================================================
  // STAGE 3: DOCUMENT INTAKE (AADHAAR & PAN)
  window.previewDocumentFile = function (url) {
    if (url) {
      window.open(url, "_blank");
    }
  };

  // ============================================================
  window.triggerFileInput = function (docType) {
    const input = $("fileInput" + docType);
    if (input) {
      input.value = "";
      input.click();
    }
  };

  window.onFileSelected = function (docType, inputEl) {
    if (!inputEl.files || !inputEl.files[0]) return;
    const file = inputEl.files[0];

    // Validate size (15MB)
    if (file.size > 15 * 1024 * 1024) {
      showGlobalAlert(t("fileTooLarge"), true);
      return;
    }

    return processDocumentFile(docType, file);
  };

  let uploadQueuePromise = Promise.resolve();

  async function processDocumentFile(docType, fileOrBlob, isBlobFilename = "capture.jpg") {
    hideGlobalAlert();
    ensureDocState(docType);
    const progressEl = $("progress" + docType);
    const progressText = $("progressText" + docType);
    const resultsEl = $("results" + docType);
    const errorEl = $("error" + docType);
    const badge = $("badge" + docType);
    const actions = $("actions" + docType);

    if (progressEl) progressEl.style.display = "flex";
    if (progressText) progressText.innerText = t("progressUploading");
    if (resultsEl) resultsEl.style.display = "none";
    if (errorEl) errorEl.style.display = "none";
    if (actions) actions.style.display = "none";
    if (badge) {
      badge.innerText = t("badgeNotUploaded");
      badge.className = "status-badge badge-processing";
    }

    let uploadFile = fileOrBlob;
    if (!(uploadFile instanceof File) && (uploadFile instanceof Blob)) {
      try {
        uploadFile = new File([uploadFile], isBlobFilename, { type: uploadFile.type || "image/jpeg" });
      } catch (e) {
        uploadFile = fileOrBlob;
      }
    }

    ensureDocState(docType);
    state.documents[docType].pendingFile = uploadFile;
    state.documents[docType].hasPhoto = true;

    // For PassportPhoto1: Do not upload yet! Show local preview with Confirm/Retake buttons.
    if (docType === "PassportPhoto1") {
      if (progressEl) progressEl.style.display = "none";
      const slotCard = $("card" + docType);
      if (slotCard) slotCard.classList.add("is-uploaded");
      const previewImg = $("previewImg" + docType);
      const placeholder = $("placeholder" + docType);
      if (previewImg) {
        if (previewImg._blobUrl) URL.revokeObjectURL(previewImg._blobUrl);
        const objUrl = URL.createObjectURL(uploadFile);
        previewImg._blobUrl = objUrl;
        previewImg.src = objUrl;
        previewImg.style.display = "block";
      }
      if (placeholder) placeholder.style.display = "none";

      if (badge) {
        badge.innerText = t("badgePendingConfirm");
        badge.className = "status-badge badge-processing photo-slot-status";
      }

      if (resultsEl) {
        resultsEl.innerHTML = `
          <div style="text-align: center; margin-top: 10px; display: flex; gap: 8px; justify-content: center;">
            <button type="button" class="btn-primary btn-sm" id="btnConfirmPassportPhoto" onclick="confirmPassportPhoto()">${t("btnConfirmPhoto")}</button>
            <button type="button" class="btn-secondary btn-sm" onclick="retryDocument('${docType}')">${t("btnRetakePhoto")}</button>
          </div>
        `;
        resultsEl.style.display = "block";
      }
      checkDocumentCompletion();
      initDragAndDrop();
      if (typeof window.showDocStep === "function") {
        window.showDocStep(state.currentDocStepIndex || 0, false);
      }
      return Promise.resolve();
    }

    // For other non-OCR documents: Do not store permanently yet until confirmed
    if (!["Aadhaar", "PAN", "ResidenceProofCurrent", "ResidenceProofPermanent"].includes(docType)) {
      if (progressEl) progressEl.style.display = "none";
      if (badge) {
        badge.innerText = t("badgePendingConfirm");
        badge.className = "status-badge badge-processing";
      }
      if (resultsEl) {
        const fname = uploadFile.name || `${docType}.jpg`;
        resultsEl.innerHTML = `
          <div class="uploaded-file-card">
            <div class="uploaded-file-info">
              <div class="uploaded-file-icon">📄</div>
              <div>
                <div class="uploaded-file-name">${escapeHtml(fname)}</div>
                <div class="uploaded-file-status" style="color: #2563eb;">${t("photoReadyToUpload")}</div>
              </div>
            </div>
            <div class="uploaded-file-actions">
              <button type="button" class="btn-primary btn-sm" onclick="confirmNonOcrDoc('${docType}')">&check; ${t("btnSaveContinue")}</button>
              <button type="button" class="btn-secondary btn-sm" onclick="retryDocument('${docType}')">${t("btnChangeReplace")}</button>
            </div>
          </div>
        `;
        resultsEl.style.display = "block";
      }
      checkDocumentCompletion();
      initDragAndDrop();
      if (typeof window.showDocStep === "function") {
        window.showDocStep(state.currentDocStepIndex || 0, false);
      }
      return Promise.resolve();
    }

    const formData = new FormData();
    formData.append("file", uploadFile, uploadFile.name || isBlobFilename);
    formData.append("doc_type", docType);
    formData.append("store_file", "0");

    const doUpload = async () => {
      try {
        let res;
        try {
          res = await apiFetch("/api/method/employee_onboarding.api.ocr.upload_and_process_document", {
            method: "POST",
            headers: { "X-Onboarding-Token": state.sessionToken },
            body: formData
          });
        } catch (netErr) {
          if (progressEl) progressEl.style.display = "none";
          renderExtractionFailure(docType, t("msgNetError", { error: netErr.message || "Network request failed" }), {});
          return;
        }

        let data;
        try {
          data = await res.json();
        } catch (jsonErr) {
          if (progressEl) progressEl.style.display = "none";
          renderExtractionFailure(docType, "Server response could not be parsed as JSON.", {});
          return;
        }

        const msg = data ? data.message : null;

        if (progressEl) progressEl.style.display = "none";

        if (msg && msg.success) {
          ensureDocState(docType);
          const docState = state.documents[docType] || ensureDocState(docType);
          docState.status = msg.extraction_status || "Uploaded";
          docState.data = msg.extracted_data || {};
          docState.doc_id = msg.doc_id;
          docState.failureReason = msg.failure_reason;
          docState.retryCount = msg.retry_count || 1;
          if (msg.file_url) {
            docState.file_url = msg.file_url;
          }
          // Outdated data is replaced by new successful result
          delete docState._backupData;

          if (msg.extraction_status === "Extracted") {
            try {
              renderExtractedResults(docType, msg.extracted_data);
            } catch (renderErr) {
              console.error("Rendering error for", docType, renderErr);
            }
            if (badge) {
              badge.innerText = t("badgeExtracted");
              badge.className = "status-badge badge-extracted";
            }
          } else if (msg.extraction_status === "Uploaded") {
            docState.file_url = msg.file_url;
            try {
              renderUploadedFileBox(docType, msg.doc_id || t("uploadedFileDefault"), msg.file_url);
            } catch (renderErr) {
              console.error("Error rendering uploaded file box:", renderErr);
            }
            if (badge) {
              badge.innerText = t("badgeUploaded");
              badge.className = "status-badge badge-confirmed";
            }
          } else {
            renderExtractionFailure(docType, msg.failure_reason, msg.extracted_data);
            if (badge) {
              badge.innerText = t("badgeNeedsReupload");
              badge.className = "status-badge badge-danger";
            }
          }
        } else {
          const err = extractErrorMessage(data, "docProcessFail");
          renderExtractionFailure(docType, err, {});
        }
      } catch (err) {
        if (progressEl) progressEl.style.display = "none";
        console.error("Document upload processing exception:", err);
        renderExtractionFailure(docType, "Document processing error: " + err.message, {});
      } finally {
        checkDocumentCompletion();
        initDragAndDrop();
        if (typeof window.showDocStep === "function") {
          window.showDocStep(state.currentDocStepIndex || 0, false);
        }
      }
    };

    uploadQueuePromise = uploadQueuePromise.then(doUpload).catch(doUpload);
    return uploadQueuePromise;
  }

  function renderUploadedFileBox(docType, filename, fileUrl) {
    const resultsEl = $("results" + docType);
    const actionsEl = $("actions" + docType);
    if (actionsEl) actionsEl.style.display = "none";

    // If it's a photo slot, update the photo studio preview
    if (docType.startsWith("PassportPhoto")) {
      const slotCard = $("card" + docType);
      if (slotCard) slotCard.classList.add("is-uploaded");
      const previewImg = $("previewImg" + docType);
      const placeholder = $("placeholder" + docType);
      if (previewImg && fileUrl) {
        previewImg.src = fileUrl;
        previewImg.style.display = "block";
      }
      if (placeholder) placeholder.style.display = "none";

      if (resultsEl) {
        resultsEl.innerHTML = `
          <div style="text-align: center; margin-top: 6px;">
            <button type="button" class="photo-btn-sm" onclick="retryDocument('${docType}')">${t("btnChangeReplace")}</button>
          </div>
        `;
        resultsEl.style.display = "block";
      }
      return;
    }

    if (!resultsEl) return;

    resultsEl.innerHTML = `
      <div class="uploaded-file-card">
        <div class="uploaded-file-info">
          <div class="uploaded-file-icon">📄</div>
          <div>
            <div class="uploaded-file-name">${escapeHtml(filename)}</div>
            <div class="uploaded-file-status">${t("fileAttachedSuccess")}</div>
          </div>
        </div>
        <div class="uploaded-file-actions">
          ${fileUrl ? `<button type="button" class="btn-secondary btn-sm" onclick="previewDocumentFile('${fileUrl}')">${t("btnViewFile")}</button>` : ''}
          <button type="button" class="btn-secondary btn-sm" onclick="retryDocument('${docType}')">${t("btnReplaceFile")}</button>
        </div>
      </div>
    `;
    resultsEl.style.display = "block";
  }

  function renderDocumentActionButtons(docType) {
    const confirmActions = $("confirmActions" + docType);
    if (!confirmActions) return;

    confirmActions.innerHTML = `
      <button type="button" class="btn-primary" id="btnConfirm${docType}" onclick="confirmDocument('${docType}')" data-i18n="btnConfirmDetails">
        ${t("btnConfirmDetails")}
      </button>
      <button type="button" class="btn-secondary" id="btnEdit${docType}" onclick="openManualCorrection('${docType}')" data-i18n="btnEditValues">
        ${t("btnEditValues")}
      </button>
      <button type="button" class="btn-secondary" id="btnRetry${docType}" onclick="retryDocument('${docType}')" data-i18n="btnReuploadRetake">
        ${t("btnReuploadRetake")}
      </button>
    `;
    confirmActions.style.display = "flex";
  }
  window.renderDocumentActionButtons = renderDocumentActionButtons;

  function renderConfirmedCheckRow(docType) {
    const confirmActions = $("confirmActions" + docType);
    if (!confirmActions) return;

    confirmActions.innerHTML = `
      <div class="confirmed-check-row">
        <span class="confirmed-check-icon">&check;</span>
        <span class="confirmed-check-text">${t("detailsConfirmedCandidate")}</span>
        <button type="button" class="btn-link-sm btn-change-doc" onclick="retryDocument('${docType}')">&#x21bb; ${t("btnChange")}</button>
      </div>
    `;
    confirmActions.style.display = "flex";
  }
  window.renderConfirmedCheckRow = renderConfirmedCheckRow;

  function renderSameAsCurrentPermanentPreview() {
    const container = $("previewFieldsPermanentSame");
    if (!container) return;

    const curData = state.documents.ResidenceProofCurrent?.data || {};
    const hasAddress = Boolean(curData.address || curData.city || curData.state || curData.zip_code);

    if (!hasAddress) {
      container.innerHTML = `
        <div style="padding: 12px; color: var(--text-muted); font-size: 13px;">
          ${t("msgPermanentWillMatchCurrent")}
        </div>
      `;
      return;
    }

    container.innerHTML = `
      ${renderExtractedFieldRow(t("lblAddress"), curData.address || t("tagNotDetected"), "read", false, false)}
      ${renderExtractedFieldRow(t("lblCity"), curData.city || t("tagNotDetected"), "read", false, false)}
      ${renderExtractedFieldRow(t("lblState"), curData.state || t("tagNotDetected"), "read", false, false)}
      ${renderExtractedFieldRow(t("lblZipCode"), curData.zip_code || t("tagNotDetected"), "read", false, false)}
    `;
  }
  window.renderSameAsCurrentPermanentPreview = renderSameAsCurrentPermanentPreview;

  function renderExtractedResults(docType, data) {
    const resultsEl = $("results" + docType);
    const fieldsEl = $("fields" + docType);
    const badgeEl = $("badge" + docType);
    const alertEl = $("mismatchAlert" + docType);
    if (!resultsEl || !fieldsEl) return;

    // Disappear upload and take photo options once OCR results are rendered
    const actionsEl = $("actions" + docType);
    if (actionsEl) actionsEl.style.display = "none";
    const manualTrigger = $("manualTrigger" + docType);
    if (manualTrigger) manualTrigger.style.display = "none";
    const progressEl = $("progress" + docType);
    if (progressEl) progressEl.style.display = "none";

    // Check for Information Mismatch against candidate profile
    let hasMismatch = false;
    let mismatchDetail = "";
    const profile = state.candidateProfile || {};

    let rawProfName = (profile.candidate_name || profile.full_name || "").trim();
    const ignoreNames = ["applicant", "none", "null", "[not detected]", "not provided", "guest", ""];
    if (ignoreNames.includes(rawProfName.toLowerCase())) {
      rawProfName = "";
    }

    if ((docType === "PAN" || docType === "Aadhaar") && data.name && rawProfName) {
      const docName = String(data.name).trim();
      if (checkNameMismatch(rawProfName, docName)) {
        hasMismatch = true;
        const cardTitle = docType === "PAN" ? t("titlePAN") : t("titleAadhaar");
        mismatchDetail = t("mismatchNameDetail", { profName: escapeHtml(rawProfName), docName: escapeHtml(docName), cardTitle: cardTitle });
      }
    } else if (docType.startsWith("ResidenceProof") && data.zip_code && profile.zip_code) {
      const docZip = String(data.zip_code).trim();
      const profZip = String(profile.zip_code).trim();
      if (profZip && profZip !== "100000" && docZip && docZip !== profZip) {
        hasMismatch = true;
        mismatchDetail = t("mismatchPinDetail", { docZip: escapeHtml(docZip), profZip: escapeHtml(profZip) });
      }
    }

    if (alertEl) {
      if (hasMismatch) {
        alertEl.innerHTML = `
          <div class="mismatch-warning-box">
            <div class="mismatch-warning-icon">⚠️</div>
            <div class="mismatch-warning-body">
              <strong>${t("mismatchDetectedTitle")}</strong>
              <p>${mismatchDetail}</p>
              <span class="mismatch-warning-sub">${t("mismatchDetectedSub")}</span>
            </div>
            <button type="button" class="mismatch-warning-close" onclick="dismissMismatchAlert('${docType}')" aria-label="Dismiss warning">&times;</button>
          </div>
        `;
        alertEl.style.display = "block";
      } else {
        alertEl.innerHTML = "";
        alertEl.style.display = "none";
      }
    }

    // Update status badge
    if (badgeEl) {
      if (hasMismatch) {
        badgeEl.innerText = t("badgeMismatch");
        badgeEl.className = "status-badge badge-warning";
      } else {
        badgeEl.innerText = t("badgeExtractedReview");
        badgeEl.className = "status-badge badge-extracted";
      }
    }

    let html = "";
    const meta = data.fields_meta || {};
    if (docType === "Aadhaar") {
      html += createFieldItem("Aadhaar Number", data.aadhaar_masked || t("tagMasked"), meta.aadhaar_masked);
      html += createFieldItem("Name on Card", data.name || t("tagNotDetected"), meta.name);
      html += createFieldItem("Date of Birth", data.dob || t("tagNotDetected"), meta.dob);
      const genderRaw = (data.gender || "").toLowerCase();
      const localizedGender = genderRaw === "male" ? t("optMale") : genderRaw === "female" ? t("optFemale") : genderRaw === "other" ? t("optOther") : (data.gender || t("tagNotDetected"));
      html += createFieldItem("Gender", localizedGender, meta.gender);
    } else if (docType === "PAN") {
      html += createFieldItem("PAN Number", data.pan_id || t("tagNotDetected"), meta.pan_id);
      html += createFieldItem("Name on Card", data.name || t("tagNotDetected"), meta.name);
      html += createFieldItem("Date of Birth", data.dob || t("tagNotDetected"), meta.dob);
      if (data.father_name) {
        html += createFieldItem("Father's Name", data.father_name, meta.father_name);
      }
    } else if (docType.startsWith("ResidenceProof") || docType.includes("Residence") || docType.includes("Address") || docType.includes("Voter") || docType.includes("EPIC")) {
      if (data.holder_name || data.name) {
        html += createFieldItem("Document Holder Name", data.holder_name || data.name, meta.holder_name || meta.name);
      }
      if (data.epic_no || data.voter_id) {
        html += createFieldItem("Voter ID / EPIC No", data.epic_no || data.voter_id, meta.epic_no || meta.voter_id);
      }
      html += createFieldItem("Address Lines", data.address || t("tagNotDetected"), meta.address);
      html += createFieldItem("City / District", data.city || t("tagNotDetected"), meta.city);
      html += createFieldItem("State", data.state || t("tagNotDetected"), meta.state);
      html += createFieldItem("PIN Code", data.zip_code || t("tagNotDetected"), meta.zip_code);
    }

    if (data.is_uncertain || (data.uncertain_fields && data.uncertain_fields.length > 0)) {
      html += `
        <div class="field-uncertain-alert" style="margin-top: 12px; padding: 10px 14px; background: #fff3cd; color: #856404; border-radius: 6px; font-size: 13px; border: 1px solid #ffeeba;">
          ${t("uncertaintyWarning")}
        </div>
      `;
    }

    fieldsEl.innerHTML = html;
    resultsEl.style.display = "block";

    // Ensure action buttons (Confirm, Edit, Retake/Reupload) or Confirmed Status Row are properly displayed
    const isConfirmed = state.documents[docType]?.status === "User Confirmed" || state.documents[docType]?.status === "Manually Entered";
    if (isConfirmed) {
      renderConfirmedCheckRow(docType);
    } else {
      renderDocumentActionButtons(docType);
    }

    // Ensure all subheadings, notes and buttons inside resultsEl are localized in active language
    resultsEl.querySelectorAll("[data-i18n]").forEach(function(el) {
      const k = el.getAttribute("data-i18n");
      if (k) {
        const tr = t(k);
        if (tr && tr !== k) el.textContent = tr;
      }
    });
  }

  function createFieldItem(label, value, fieldMeta) {
    const labelMap = {
      "PAN Number": t("fieldPANNumber"),
      "Name on Card": t("fieldName"),
      "Date of Birth": t("fieldDOB"),
      "Father's Name": t("fieldFatherName"),
      "Aadhaar Number": t("fieldAadhaarNumber"),
      "Gender": t("fieldGender"),
      "Document Holder Name": t("fieldHolderName"),
      "Document Holder / Candidate Name": t("fieldHolderName"),
      "Voter ID / EPIC No": t("fieldVoterId"),
      "Voter ID": t("fieldVoterId"),
      "EPIC No": t("fieldVoterId"),
      "Address Lines": t("fieldAddressLines"),
      "Street Address": t("fieldAddress"),
      "Address": t("fieldAddress"),
      "City / District": t("fieldCity"),
      "City": t("fieldCity"),
      "District": t("fieldCity"),
      "State": t("fieldState"),
      "PIN Code": t("fieldPinCode"),
      "Zip Code": t("fieldPinCode"),
      "Pincode": t("fieldPinCode")
    };
    const translatedLabel = labelMap[label] || t(label, null, label);
    let rawStr = "";
    if (value !== null && value !== undefined) {
      if (typeof value === "object") {
        try {
          rawStr = JSON.stringify(value);
        } catch (e) {
          rawStr = String(value);
        }
      } else {
        rawStr = String(value).trim();
      }
    }
    const notDetectedTag = t("tagNotDetected") || "[Not Detected]";
    const missingPatterns = [
      notDetectedTag.toLowerCase(),
      "[not detected]",
      "[मिळाले नाही]",
      "[प्राप्त नहीं हुआ]",
      "[મળ્યું નથી]",
      "[পাওয়া যায়নি]",
      "[missing]",
      "none",
      "null"
    ];
    const isMissing = !rawStr || missingPatterns.some(p => rawStr.toLowerCase() === p || rawStr.toLowerCase().includes(p));
    const isUncertain = !!(fieldMeta && typeof fieldMeta === "object" && (fieldMeta.status === "uncertain" || fieldMeta.status === "missing"));
    let cssClass = "extracted-field-value";
    let statusBadge = "";

    if (isMissing) {
      cssClass = "extracted-field-missing";
      statusBadge = `<span class="badge-tag badge-tag-missing" style="font-size: 11px; padding: 2px 6px; background: #fee2e2; color: #991b1b; border-radius: 4px;">${t("tagMissing")}</span>`;
    } else if (isUncertain) {
      cssClass = "extracted-field-uncertain";
      statusBadge = `<span class="badge-tag badge-tag-uncertain" style="font-size: 11px; padding: 2px 6px; background: #fef3c7; color: #92400e; border-radius: 4px;">${t("tagUncertain")}</span>`;
    } else {
      statusBadge = `<span class="badge-tag badge-tag-read" style="font-size: 11px; padding: 2px 6px; background: #dcfce7; color: #166534; border-radius: 4px;">${t("tagOCRRead")}</span>`;
    }

    const displayVal = isMissing ? notDetectedTag : rawStr;

    return `
      <div class="extracted-field-row">
        <span class="extracted-field-label">${escapeHtml(translatedLabel)}</span>
        <div class="extracted-field-content">
          <span class="extracted-field-val ${cssClass}">${escapeHtml(displayVal)}</span> <span class="extracted-field-status">${statusBadge}</span>
        </div>
      </div>
    `;
  }

  function renderExtractionFailure(docType, reason, partialData) {
    const errorEl = $("error" + docType);
    const errorMsg = $("errorMsg" + docType);
    const actions = $("actions" + docType);
    const badge = $("badge" + docType);
    const manualTrigger = $("manualTrigger" + docType);

    if (badge) {
      badge.innerText = t("badgeOcrFailed");
      badge.className = "status-badge badge-danger";
    }

    const hasBackup = !!(state.documents[docType]?._backupData && Object.keys(state.documents[docType]._backupData).length > 0);
    const restoreBtnHtml = hasBackup
      ? `<button type="button" class="btn-secondary btn-sm" onclick="restorePreviousDocData('${docType}')">${t("btnRestorePrevious")}</button>`
      : "";

    if (errorEl && errorMsg) {
      errorMsg.innerText = reason ? extractErrorMessage({ message: reason }) : t("msgDocBlurry");
      const btnContainer = errorEl.querySelector("div[style*='display: flex']");
      if (btnContainer) {
        btnContainer.innerHTML = `
          <button type="button" class="btn-secondary btn-sm" onclick="retryDocument('${docType}')">${t("btnTryAgain")}</button>
          ${restoreBtnHtml}
        `;
      }
      errorEl.style.display = "flex";
    }
    if (actions) actions.style.display = "flex";
  }

  window.dismissMismatchAlert = function (docType) {
    const alertEl = $("mismatchAlert" + docType);
    if (alertEl) alertEl.style.display = "none";
  };

  window.retryDocument = function (docType) {
    const resultsEl = $("results" + docType);
    const errorEl = $("error" + docType);
    const actions = $("actions" + docType);
    const badge = $("badge" + docType);
    const mismatchAlert = $("mismatchAlert" + docType);
    const fileInput = $("fileInput" + docType);

    if (errorEl) errorEl.style.display = "none";
    if (resultsEl) resultsEl.style.display = "none";
    if (mismatchAlert) mismatchAlert.style.display = "none";
    if (actions) actions.style.display = "flex";
    if (fileInput) fileInput.value = "";

    ensureDocState(docType);

    // Keep previously extracted information backed up until replacement is successfully processed
    if (state.documents[docType].data && Object.keys(state.documents[docType].data).length > 0) {
      state.documents[docType]._backupData = Object.assign({}, state.documents[docType].data);
      state.documents[docType]._backupStatus = state.documents[docType].status;
      state.documents[docType]._backupDocId = state.documents[docType].doc_id;
      state.documents[docType]._backupFileUrl = state.documents[docType].file_url;
    }

    state.documents[docType].pendingFile = null;
    state.documents[docType].hasPhoto = false;
    state.documents[docType].file_url = null;
    state.documents[docType].status = "pending";

    // Restore confirmation action buttons so they are guaranteed to be ready upon re-upload
    renderDocumentActionButtons(docType);

    if (badge) {
      badge.innerText = t("badgeNotUploaded");
      badge.className = docType.startsWith("PassportPhoto")
        ? "status-badge badge-pending photo-slot-status"
        : "status-badge badge-pending";
    }

    if (docType.startsWith("PassportPhoto")) {
      const slotCard = $("card" + docType);
      if (slotCard) slotCard.classList.remove("is-uploaded");
      const previewImg = $("previewImg" + docType);
      const placeholder = $("placeholder" + docType);
      if (previewImg) {
        if (previewImg._blobUrl) {
          URL.revokeObjectURL(previewImg._blobUrl);
          previewImg._blobUrl = null;
        }
        previewImg.src = "";
        previewImg.style.display = "none";
      }
      if (placeholder) placeholder.style.display = "block";
      if (resultsEl) resultsEl.style.display = "none";
    } else {
      if (resultsEl) resultsEl.style.display = "none";
    }

    state.documents[docType].status = "pending";
    checkDocumentCompletion();
    initDragAndDrop();
    if (typeof window.showDocStep === "function") {
      window.showDocStep(state.currentDocStepIndex || 0, false);
    }
  };

  window.confirmPassportPhoto = async function () {
    hideGlobalAlert();
    const docType = "PassportPhoto1";
    ensureDocState(docType);
    const pendingFile = state.documents[docType]?.pendingFile;
    if (!pendingFile) {
      if (state.documents[docType]?.status === "Uploaded") return;
      showGlobalAlert(t("msgUploadPhotoFirst"), true);
      return;
    }

    const progressEl = $("progress" + docType);
    const resultsEl = $("results" + docType);
    const badge = $("badge" + docType);

    if (progressEl) progressEl.style.display = "flex";
    if (resultsEl) resultsEl.style.display = "none";

    const formData = new FormData();
    formData.append("file", pendingFile, pendingFile.name || "passport_photo.jpg");
    formData.append("doc_type", docType);
    formData.append("store_file", "1");

    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.ocr.upload_and_process_document", {
        method: "POST",
        headers: { "X-Onboarding-Token": state.sessionToken },
        body: formData
      });
      const data = await res.json();
      if (progressEl) progressEl.style.display = "none";

      if (data.message && data.message.success) {
        state.documents[docType].status = "Uploaded";
        state.documents[docType].file_url = data.message.file_url;
        state.documents[docType].pendingFile = null;
        state.documents[docType].hasPhoto = true;

        if (badge) {
          badge.innerText = t("badgeUploaded");
          badge.className = "status-badge badge-confirmed photo-slot-status";
        }
        if (resultsEl) {
          resultsEl.innerHTML = `
            <div style="text-align: center; margin-top: 6px;">
              <button type="button" class="photo-btn-sm" onclick="retryDocument('${docType}')">${t("btnChangeReplace")}</button>
            </div>
          `;
          resultsEl.style.display = "block";
        }
        checkDocumentCompletion();
        initDragAndDrop();
        if (typeof window.showDocStep === "function") {
          window.showDocStep(state.currentDocStepIndex || 0, false);
        }
      } else {
        if (resultsEl) resultsEl.style.display = "block";
        showGlobalAlert(extractErrorMessage(data, "Photo upload failed."), true);
      }
    } catch (err) {
      if (progressEl) progressEl.style.display = "none";
      if (resultsEl) resultsEl.style.display = "block";
      showGlobalAlert(t("msgNetRequestFailed"), true);
    }
  };

  window.confirmNonOcrDoc = async function (docType) {
    hideGlobalAlert();
    ensureDocState(docType);
    const pendingFile = state.documents[docType]?.pendingFile;
    if (!pendingFile) {
      if (state.documents[docType]?.status === "Uploaded") return;
      showGlobalAlert(t("msgConfirmDocToContinue"), true);
      return;
    }

    const progressEl = $("progress" + docType);
    const resultsEl = $("results" + docType);
    const badge = $("badge" + docType);

    if (progressEl) progressEl.style.display = "flex";
    if (resultsEl) resultsEl.style.display = "none";

    const formData = new FormData();
    formData.append("file", pendingFile, pendingFile.name || `${docType.toLowerCase()}.jpg`);
    formData.append("doc_type", docType);
    formData.append("store_file", "1");

    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.ocr.upload_and_process_document", {
        method: "POST",
        headers: { "X-Onboarding-Token": state.sessionToken },
        body: formData
      });
      const data = await res.json();
      if (progressEl) progressEl.style.display = "none";

      if (data.message && data.message.success) {
        state.documents[docType].status = "Uploaded";
        state.documents[docType].file_url = data.message.file_url;
        state.documents[docType].pendingFile = null;
        state.documents[docType].hasPhoto = true;

        renderUploadedFileBox(docType, data.message.doc_id || pendingFile.name, data.message.file_url);
        if (badge) {
          badge.innerText = t("badgeUploaded");
          badge.className = "status-badge badge-confirmed";
        }
        checkDocumentCompletion();
        initDragAndDrop();
        if (typeof window.showDocStep === "function") {
          window.showDocStep(state.currentDocStepIndex || 0, false);
        }
      } else {
        if (resultsEl) resultsEl.style.display = "block";
        showGlobalAlert(extractErrorMessage(data, "Upload failed."), true);
      }
    } catch (err) {
      if (progressEl) progressEl.style.display = "none";
      if (resultsEl) resultsEl.style.display = "block";
      showGlobalAlert(t("msgNetRequestFailed"), true);
    }
  };

  window.restorePreviousDocData = function (docType) {
    ensureDocState(docType);
    const backup = state.documents[docType]?._backupData;
    if (backup && Object.keys(backup).length > 0) {
      state.documents[docType].data = backup;
      state.documents[docType].status = state.documents[docType]._backupStatus || "Extracted";
      state.documents[docType].doc_id = state.documents[docType]._backupDocId;
      state.documents[docType].file_url = state.documents[docType]._backupFileUrl;
      delete state.documents[docType]._backupData;

      const errorEl = $("error" + docType);
      if (errorEl) errorEl.style.display = "none";
      const actions = $("actions" + docType);
      if (actions) actions.style.display = "none";

      renderExtractedResults(docType, state.documents[docType].data);
      const badge = $("badge" + docType);
      if (badge) {
        const isConf = state.documents[docType].status === "User Confirmed";
        badge.innerText = isConf ? t("badgeConfirmed") : t("badgeExtracted");
        badge.className = isConf ? "status-badge badge-confirmed" : "status-badge badge-extracted";
      }
      checkDocumentCompletion();
      initDragAndDrop();
    }
  };

  window.confirmDocument = async function (docType) {
    hideGlobalAlert();
    ensureDocState(docType);
    const docData = state.documents[docType]?.data;
    if (!docData) {
      showGlobalAlert(t("msgNoDocData"), true);
      return;
    }

    const hasPhoto = hasDocPhoto(docType);
    if (!hasPhoto && ["Aadhaar", "PAN", "ResidenceProofCurrent", "ResidenceProofPermanent"].includes(docType)) {
      if (docType === "ResidenceProofPermanent" && state.sameAsCurrentAddress) {
        // Photo not compulsory for permanent address when same as current address
      } else {
        showGlobalAlert(t("msgPhotoCompulsory", { doc: getDocumentTitle(docType) }), true);
        return;
      }
    }

    const confirmActions = $("confirmActions" + docType);
    const primaryBtn = confirmActions ? confirmActions.querySelector("button.btn-primary") : null;

    if (primaryBtn && primaryBtn.disabled) {
      return;
    }

    if (primaryBtn) {
      primaryBtn.disabled = true;
      primaryBtn.dataset.originalText = primaryBtn.innerHTML;
      primaryBtn.innerText = t("btnVerifying");
    }

    const formData = new FormData();
    formData.append("doc_type", docType);
    formData.append("confirmed_data", JSON.stringify(docData));
    if (state.documents[docType]?.pendingFile) {
      const pFile = state.documents[docType].pendingFile;
      formData.append("file", pFile, pFile.name || `${docType.toLowerCase()}.jpg`);
    }

    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.ocr.confirm_document_fields", {
        method: "POST",
        headers: {
          "X-Onboarding-Token": state.sessionToken
        },
        body: formData
      });
      const data = await res.json();

      if (res.ok && data.message && data.message.success) {
        ensureDocState(docType);
        state.documents[docType].status = "User Confirmed";
        if (data.message.file_url) {
          state.documents[docType].file_url = data.message.file_url;
        }
        state.documents[docType].pendingFile = null;
        state.documents[docType].hasPhoto = true;
        const badge = $("badge" + docType);
        if (badge) {
          badge.innerText = t("badgeVerified");
          badge.className = "status-badge badge-confirmed";
        }
        const alertEl = $("mismatchAlert" + docType);
        if (alertEl) alertEl.style.display = "none";

        if (docType === "ResidenceProofCurrent" && state.sameAsCurrentAddress) {
          ensureDocState("ResidenceProofPermanent");
          state.documents.ResidenceProofPermanent.status = "User Confirmed";
          state.documents.ResidenceProofPermanent.data = Object.assign({}, docData);
          state.documents.ResidenceProofPermanent.doc_id = state.documents.ResidenceProofCurrent.doc_id;
          state.documents.ResidenceProofPermanent.file_url = state.documents.ResidenceProofCurrent.file_url;
          state.documents.ResidenceProofPermanent.hasPhoto = true;
          renderSameAsCurrentPermanentPreview();
        }

        renderConfirmedCheckRow(docType);
        checkDocumentCompletion();
        initDragAndDrop();
        if (typeof window.showDocStep === "function") {
          window.showDocStep(state.currentDocStepIndex || 0, false);
        }
      } else {
        const errorMsg = extractErrorMessage(data, "Could not confirm document fields.");
        showGlobalAlert(errorMsg, true);
        if (primaryBtn) {
          primaryBtn.disabled = false;
          primaryBtn.innerHTML = primaryBtn.dataset.originalText || t("btnConfirmDetails");
        }
      }
    } catch (err) {
      showGlobalAlert(t("msgDocConfirmNetworkError", { error: err.message }), true);
      if (primaryBtn) {
        primaryBtn.disabled = false;
        primaryBtn.innerHTML = primaryBtn.dataset.originalText || t("btnConfirmDetails");
      }
    }
  };

  function checkDocumentCompletion() {
    const aadhaarStatus = state.documents.Aadhaar?.status;
    const panStatus = state.documents.PAN?.status;
    const resCurrentStatus = state.documents.ResidenceProofCurrent?.status;
    const resPermStatus = state.documents.ResidenceProofPermanent?.status;

    const panPhoto = hasDocPhoto("PAN");
    const aadhaarPhoto = hasDocPhoto("Aadhaar");
    const resCurrentPhoto = hasDocPhoto("ResidenceProofCurrent");
    const resPermPhoto = state.sameAsCurrentAddress || hasDocPhoto("ResidenceProofPermanent");

    const aadhaarOk = ["User Confirmed", "Manually Entered"].includes(aadhaarStatus) && aadhaarPhoto;
    const panOk = ["User Confirmed", "Manually Entered"].includes(panStatus) && panPhoto;
    const resCurrentOk = ["User Confirmed", "Manually Entered"].includes(resCurrentStatus) && resCurrentPhoto;
    const resPermOk = state.sameAsCurrentAddress || (["User Confirmed", "Manually Entered"].includes(resPermStatus) && resPermPhoto);
    const idTotal = state.sameAsCurrentAddress ? 3 : 4;
    const idDone = (panOk ? 1 : 0) + (aadhaarOk ? 1 : 0) + (resCurrentOk ? 1 : 0) + (!state.sameAsCurrentAddress && resPermOk ? 1 : 0);
    const idOk = idDone === idTotal;

    // 2. Employment Category (Optional)
    const empDocs = ["AppointmentLetter", "RelievingLetter", "PaySlip1", "PaySlip2", "PaySlip3"];
    const empDone = empDocs.filter(d => state.documents[d]?.status === "Uploaded").length;

    // 3. Education Category (Optional)
    const extraCertsCount = (state.extraEducationCerts || []).length;
    const baseEduDone = state.documents.EducationCert?.status === "Uploaded" ? 1 : 0;
    const eduDone = baseEduDone + extraCertsCount;

    // 4. Additional Details Category (1 Photograph required, No references required)
    const photoDone = state.documents.PassportPhoto1?.status === "Uploaded" ? 1 : 0;
    const photoOk = photoDone === 1;

    // Mandatory documents: Confirmed Identity + 1 Photograph
    const mandatoryComplete = idOk && photoOk;

    const btn = $("btnContinueToQuestions");
    const hint = $("docCompletionHint");

    if (btn) btn.disabled = !mandatoryComplete;
    if (hint) {
      if (mandatoryComplete) {
        hint.innerText = t("msgIdAndPhotoDone");
        hint.style.color = "var(--status-success)";
      } else if (!idOk) {
        hint.innerText = t("msgIdRequiredBeforeProceed");
        hint.style.color = "var(--text-secondary)";
      } else {
        hint.innerText = t("docCompletionPhotoHint");
        hint.style.color = "var(--text-secondary)";
      }
    }

    // 1. Identity Category Badge
    const bIdentity = $("catBadgeIdentity");
    if (bIdentity) {
      bIdentity.innerText = `${idDone}/${idTotal}`;
      if (idDone === idTotal) bIdentity.classList.add("badge-done");
      else bIdentity.classList.remove("badge-done");
    }

    // 2. Employment Category Badge (Optional)
    const bEmp = $("catBadgeEmployment");
    if (bEmp) {
      bEmp.innerText = t("badgeOptionalEmp", { done: empDone, total: 5 }, `${empDone}/5 (Optional)`);
      if (empDone > 0) bEmp.classList.add("badge-done");
      else bEmp.classList.remove("badge-done");
    }

    // 3. Education Category Badge (Optional)
    const bEdu = $("catBadgeEducation");
    if (bEdu) {
      bEdu.innerText = t("badgeUploadedOptional", { count: eduDone }, `${eduDone} Uploaded (Optional)`);
      if (eduDone > 0) bEdu.classList.add("badge-done");
      else bEdu.classList.remove("badge-done");
    }

    // 4. Additional Details Category Badge (1 Photo)
    const bAdd = $("catBadgeAdditional");
    if (bAdd) {
      bAdd.innerText = t("badgePhotoCount", { done: photoDone }, `${photoDone}/1 Photo`);
      if (photoDone === 1) bAdd.classList.add("badge-done");
      else bAdd.classList.remove("badge-done");
    }
    const bAllPhotos = $("badgeAllPhotos");
    if (bAllPhotos) {
      bAllPhotos.innerText = t("badgeAllPhotosStatus", { done: photoDone }, `${photoDone} of 1 Uploaded`);
      bAllPhotos.className = photoDone === 1 ? "status-badge badge-confirmed" : "status-badge badge-pending";
    }

    // Overall Progress Calculation (based on mandatory: idTotal + 1 photo)
    const totalMandatory = idTotal + 1;
    const mandatoryDone = idDone + photoDone;
    const totalUploaded = idDone + empDone + eduDone + photoDone;
    const pct = Math.min(100, Math.round((mandatoryDone / totalMandatory) * 100));

    const countText = $("overallDocsCountText");
    if (countText) {
      countText.innerText = t("overallDocsCount", { uploaded: totalUploaded, done: mandatoryDone, total: totalMandatory }, `${totalUploaded} documents uploaded (${mandatoryDone}/${totalMandatory} required completed)`);
    }

    const fillBar = $("overallDocsProgressFill");
    if (fillBar) {
      fillBar.style.width = `${pct}%`;
      if (pct === 100) fillBar.classList.add("fill-done");
      else fillBar.classList.remove("fill-done");
    }

    const pillBadge = $("overallDocsBadge");
    if (pillBadge) {
      pillBadge.innerText = pct === 100 ? t("overallDocsReady") : t("overallDocsPill", { pct: pct }, `${pct}% Completed`);
      if (pct === 100) pillBadge.classList.add("all-done");
      else pillBadge.classList.remove("all-done");
    }
  }

  // ============================================================
  // SEQUENTIAL DOCUMENT WIZARD & VOICE ASSISTANCE ENGINE
  // ============================================================
  const DOC_STEPS = [
    { type: "Aadhaar", cardId: "cardAadhaar", categoryKey: "catIdentity", categoryIcon: "🪪", mandatory: true },
    { type: "PAN", cardId: "cardPAN", categoryKey: "catIdentity", categoryIcon: "📄", mandatory: true },
    { type: "ResidenceProofCurrent", cardId: "cardResidenceProofCurrent", categoryKey: "catResidence", categoryIcon: "🏠", mandatory: true },
    { type: "ResidenceProofPermanent", cardId: "cardResidenceProofPermanent", categoryKey: "catResidence", categoryIcon: "🏡", mandatory: true, isPermanent: true },
    { type: "AppointmentLetter", cardId: "cardAppointmentLetter", categoryKey: "catEmployment", categoryIcon: "📑", mandatory: false },
    { type: "RelievingLetter", cardId: "cardRelievingLetter", categoryKey: "catEmployment", categoryIcon: "📜", mandatory: false },
    { type: "PaySlip1", cardId: "cardPaySlip1", categoryKey: "catEmployment", categoryIcon: "💳", mandatory: false },
    { type: "PaySlip2", cardId: "cardPaySlip2", categoryKey: "catEmployment", categoryIcon: "💳", mandatory: false },
    { type: "PaySlip3", cardId: "cardPaySlip3", categoryKey: "catEmployment", categoryIcon: "💳", mandatory: false },
    { type: "EducationCert", cardId: "cardEducationCert", categoryKey: "catEducation", categoryIcon: "🎓", mandatory: false },
    { type: "PassportPhoto1", cardId: "cardPassportPhoto1", categoryKey: "catAdditional", categoryIcon: "📸", mandatory: true }
  ];
  window.DOC_STEPS = DOC_STEPS;

  function isDocumentStepSatisfied(docType) {
    if (!state.documents) return false;
    const doc = state.documents[docType];
    const status = doc ? doc.status : "pending";
    const hasPhoto = hasDocPhoto(docType);

    if (docType === "Aadhaar" || docType === "PAN" || docType === "ResidenceProofCurrent") {
      return ["User Confirmed", "Manually Entered"].includes(status) && hasPhoto;
    }
    if (docType === "ResidenceProofPermanent") {
      if (state.sameAsCurrentAddress) return true;
      return ["User Confirmed", "Manually Entered"].includes(status) && hasPhoto;
    }
    if (docType === "PassportPhoto1") {
      return status === "Uploaded";
    }
    // Optional documents (AppointmentLetter, RelievingLetter, PaySlips, EducationCert)
    return true;
  }
  window.isDocumentStepSatisfied = isDocumentStepSatisfied;

  function clampDocStep(targetStep) {
    let step = parseInt(targetStep, 10);
    if (isNaN(step) || step < 0) return 0;
    if (step >= DOC_STEPS.length) step = DOC_STEPS.length - 1;

    // Never allow jumping ahead past any unsatisfied mandatory step
    for (let i = 0; i < step; i++) {
      if (DOC_STEPS[i].mandatory && !isDocumentStepSatisfied(DOC_STEPS[i].type)) {
        return i;
      }
    }
    return step;
  }
  window.clampDocStep = clampDocStep;

  function speakDocumentInstruction(docType, isReplay = false) {
    const UtteranceClass = (typeof window !== "undefined" && window.SpeechSynthesisUtterance) || (typeof SpeechSynthesisUtterance !== "undefined" ? SpeechSynthesisUtterance : null);
    if (!window.speechSynthesis || !UtteranceClass) return;

    if (!isReplay && state._lastSpokenDoc === docType && state._lastSpokenLang === state.language) {
      return;
    }

    try {
      window.speechSynthesis.cancel();
    } catch (e) {}

    const voiceKey = "voice_" + docType;
    const textToSpeak = t(voiceKey, null, "");
    if (!textToSpeak) return;

    state._lastSpokenDoc = docType;
    state._lastSpokenLang = state.language;

    const locale = LANG_TAGS[state.language] || "en-IN";
    const utterance = new UtteranceClass(textToSpeak);
    utterance.lang = locale;
    utterance.rate = 0.88;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = findIndianVoice(voices, locale);
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    const replayBtn = $("btnDocVoiceReplay");
    const soundBars = $("docVoiceWaveform");

    utterance.onstart = function () {
      if (replayBtn) replayBtn.classList.add("speaking");
      if (soundBars) soundBars.style.display = "inline-flex";
    };

    utterance.onend = function () {
      if (replayBtn) replayBtn.classList.remove("speaking");
      if (soundBars) soundBars.style.display = "none";
    };

    utterance.onerror = function () {
      if (replayBtn) replayBtn.classList.remove("speaking");
      if (soundBars) soundBars.style.display = "none";
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn("Speech error:", e);
    }
  }
  window.speakDocumentInstruction = speakDocumentInstruction;

  function replayDocumentVoice() {
    const currentStep = DOC_STEPS[state.currentDocStepIndex || 0];
    if (currentStep) {
      speakDocumentInstruction(currentStep.type, true);
    }
  }
  window.replayDocumentVoice = replayDocumentVoice;

  function formatButtonWithArrow(text, direction = "right") {
    if (!text) return "";
    // Clean any pre-existing arrows (unicode or HTML entity) so we never duplicate arrows
    const cleaned = String(text)
      .replace(/[\s\u00A0]*(?:→|&rarr;|&#8594;)+[\s\u00A0]*/gi, " ")
      .replace(/[\s\u00A0]*(?:←|&larr;|&#8592;)+[\s\u00A0]*/gi, " ")
      .trim();
    if (direction === "right") {
      return `${cleaned} &rarr;`;
    } else {
      return `&larr; ${cleaned}`;
    }
  }

  function showDocStep(index, autoSpeak = true, shouldScroll = false) {
    if (index < 0) index = 0;
    if (index >= DOC_STEPS.length) index = DOC_STEPS.length - 1;

    state.currentDocStepIndex = index;
    sessionStorage.setItem("onb_doc_step", String(index));

    // Scroll viewport smoothly to top only when requested (e.g. Continue/Back button navigation when a new document appears)
    if (shouldScroll) {
      try {
        window.scrollTo({ top: 0, behavior: "smooth" });
        const targetHeader = $("docHeading") || $("docWizardUnifiedSection") || $("stageDocuments");
        if (targetHeader && typeof targetHeader.scrollIntoView === "function") {
          targetHeader.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } catch (e) {
        window.scrollTo(0, 0);
      }
    }

    // Hide all document cards in the wizard
    DOC_STEPS.forEach(step => {
      const card = $(step.cardId);
      if (card) card.style.display = "none";
    });

    const currentStep = DOC_STEPS[index];
    const activeCard = $(currentStep.cardId);
    if (activeCard) {
      activeCard.style.display = "block";
    }

    // Update wizard header
    const catIconEl = $("docWizardCategoryIcon");
    const catNameEl = $("docWizardCategoryName");
    if (catIconEl) catIconEl.innerText = currentStep.categoryIcon;
    if (catNameEl) catNameEl.innerText = t(currentStep.categoryKey);

    const stepBadgeEl = $("docWizardStepBadge");
    if (stepBadgeEl) {
      stepBadgeEl.innerText = t("docWizardStep", { current: index + 1, total: DOC_STEPS.length });
    }

    const reqPillEl = $("docWizardReqPill");
    if (reqPillEl) {
      if (currentStep.type === "ResidenceProofPermanent" && state.sameAsCurrentAddress) {
        reqPillEl.innerText = t("tagSameAsCurrent");
        reqPillEl.className = "doc-wizard-req-pill pill-optional";
      } else if (currentStep.mandatory) {
        reqPillEl.innerText = t("tagDocStepMandatory");
        reqPillEl.className = "doc-wizard-req-pill pill-mandatory";
      } else {
        reqPillEl.innerText = t("tagDocStepOptional");
        reqPillEl.className = "doc-wizard-req-pill pill-optional";
      }
    }

    const titleEl = $("docWizardMainTitle");
    if (titleEl) {
      titleEl.innerText = getDocumentTitle(currentStep.type);
    }

    const descEl = $("docWizardMainDesc");
    if (descEl) {
      const descKey = currentStep.type === "PassportPhoto1" ? "descPassportPhotoStudio" : ("desc" + currentStep.type);
      descEl.innerText = t(descKey, null, "");
    }

    // Update wizard progress bar
    const progressFill = $("docWizardFill");
    const progressTrack = $("docWizardProgressBar");
    const pct = Math.round(((index + 1) / DOC_STEPS.length) * 100);
    if (progressFill) progressFill.style.width = pct + "%";
    if (progressTrack) {
      progressTrack.setAttribute("aria-valuenow", index + 1);
      progressTrack.setAttribute("aria-valuetext", `${index + 1} of ${DOC_STEPS.length}`);
    }

    // Update Navigation Buttons: exactly Two
    const prevBtn = $("btnDocWizardPrev");
    const nextBtn = $("btnDocWizardNext");

    if (prevBtn) {
      prevBtn.onclick = function () { navigateDocWizard(-1); };
      prevBtn.innerHTML = formatButtonWithArrow(t("btnBack"), "left");
      if (index === 0) {
        prevBtn.disabled = true;
        prevBtn.style.visibility = "hidden";
      } else {
        prevBtn.disabled = false;
        prevBtn.style.visibility = "visible";
      }
    }

    if (nextBtn) {
      nextBtn.onclick = function () { navigateDocWizard(1); };
      const isLast = (index === DOC_STEPS.length - 1);
      const nextLabel = isLast ? (t("btnContinueToQuestions") || t("btnContinue")) : t("btnContinue");
      nextBtn.innerHTML = formatButtonWithArrow(nextLabel, "right");
    }

    // Handle Permanent Residence Proof toggle & visibility if current step is permanent
    if (currentStep.type === "ResidenceProofPermanent") {
      const notice = $("permanentAddressSameNotice");
      const uploadControls = $("permanentAddressUploadControls");
      const permPreview = $("permanentAddressCurrentDetailsPreview");
      const chk = $("chkSameAsCurrentAddress");
      const badge = $("badgeResidenceProofPermanent");
      const guidance = $("guideAcceptedResidenceProofPermanent") ? $("guideAcceptedResidenceProofPermanent").parentElement : null;

      if (chk) chk.checked = !!state.sameAsCurrentAddress;
      if (notice) notice.style.display = state.sameAsCurrentAddress ? "block" : "none";
      if (uploadControls) uploadControls.style.display = state.sameAsCurrentAddress ? "none" : "block";
      if (permPreview) permPreview.style.display = state.sameAsCurrentAddress ? "block" : "none";

      if (state.sameAsCurrentAddress) {
        if (badge) {
          badge.innerText = t("badgeSameAsCurrent");
          badge.className = "status-badge badge-confirmed";
        }
        if (guidance) guidance.style.display = "none";
        ensureDocState("ResidenceProofPermanent");
        const curData = state.documents.ResidenceProofCurrent?.data || {};
        state.documents.ResidenceProofPermanent.status = "User Confirmed";
        state.documents.ResidenceProofPermanent.data = Object.assign({}, curData);
        state.documents.ResidenceProofPermanent.doc_id = state.documents.ResidenceProofCurrent?.doc_id || curData.zip_code || "";
        state.documents.ResidenceProofPermanent.file_url = state.documents.ResidenceProofCurrent?.file_url || null;
        state.documents.ResidenceProofPermanent.hasPhoto = true;
        renderSameAsCurrentPermanentPreview();
      } else {
        if (guidance) guidance.style.display = "flex";
        const isConfirmed = state.documents.ResidenceProofPermanent?.status === "User Confirmed";
        if (badge) {
          badge.innerText = isConfirmed ? t("badgeConfirmed") : t("badgeNotUploaded");
          badge.className = isConfirmed ? "status-badge badge-confirmed" : "status-badge badge-pending";
        }
      }
    }

    // Trigger voice assistance
    if (autoSpeak) {
      speakDocumentInstruction(currentStep.type);
    }
  }
  window.showDocStep = showDocStep;

  async function navigateDocWizard(delta) {
    hideGlobalAlert();
    const currentIndex = state.currentDocStepIndex || 0;
    const currentStep = DOC_STEPS[currentIndex];

    if (delta < 0) {
      // Back button: navigate to previous document and scroll to top
      if (currentIndex > 0) {
        showDocStep(currentIndex - 1, true, true);
      }
      return;
    }

    // Auto-confirm PassportPhoto1 if candidate has pending photo
    if (currentStep.type === "PassportPhoto1" && state.documents.PassportPhoto1?.pendingFile && state.documents.PassportPhoto1?.status !== "Uploaded") {
      await confirmPassportPhoto();
    }

    // Continue button: validate current step
    if (!isDocumentStepSatisfied(currentStep.type)) {
      if (currentStep.type === "PassportPhoto1") {
        showGlobalAlert(t("msgUploadPhotoFirst"), true);
      } else if (["PAN", "Aadhaar", "ResidenceProofCurrent", "ResidenceProofPermanent"].includes(currentStep.type) && !hasDocPhoto(currentStep.type)) {
        if (currentStep.type === "ResidenceProofPermanent" && state.sameAsCurrentAddress) {
          // Photo is never compulsory for permanent residence proof when matching current address!
        } else {
          showGlobalAlert(t("msgPhotoCompulsory", { doc: getDocumentTitle(currentStep.type) }), true);
          return;
        }
      } else if (currentStep.type === "ResidenceProofPermanent" && !state.sameAsCurrentAddress) {
        showGlobalAlert(t("msgConfirmPermAddressFirst", null, t("msgConfirmDocToContinue")), true);
      } else {
        showGlobalAlert(t("msgConfirmDocToContinue"), true);
      }
      return;
    }

    // If on the last document (Photo), continue advances to Questionnaire!
    if (currentIndex === DOC_STEPS.length - 1) {
      proceedToQuestions();
      return;
    }

    // Move to next document: navigate to new document and scroll to top
    showDocStep(currentIndex + 1, true, true);
  }
  window.navigateDocWizard = navigateDocWizard;

  function switchDocCategory(cat) {
    if (cat === "references") cat = "additional";
    const categories = ["identity", "employment", "education", "additional"];
    if (!categories.includes(cat)) cat = "identity";

    // Enforce identity confirmed before allowing navigation to other categories
    if (cat !== "identity" && !isIdentityConfirmed()) {
      const missing = [];
      const panPhoto = hasDocPhoto("PAN");
      const aadhaarPhoto = hasDocPhoto("Aadhaar");
      const resCurrentPhoto = hasDocPhoto("ResidenceProofCurrent");
      const resPermPhoto = state.sameAsCurrentAddress || hasDocPhoto("ResidenceProofPermanent");

      if (!["User Confirmed", "Manually Entered"].includes(state.documents.PAN?.status) || !panPhoto) missing.push(t("titlePAN"));
      if (!["User Confirmed", "Manually Entered"].includes(state.documents.Aadhaar?.status) || !aadhaarPhoto) missing.push(t("titleAadhaar"));
      if (!["User Confirmed", "Manually Entered"].includes(state.documents.ResidenceProofCurrent?.status) || !resCurrentPhoto) missing.push(t("titleResidenceProofCurrent"));
      if (!state.sameAsCurrentAddress && (!["User Confirmed", "Manually Entered"].includes(state.documents.ResidenceProofPermanent?.status) || !resPermPhoto)) missing.push(t("titleResidenceProofPermanent"));
      showGlobalAlert(t("msgConfirmIdentityDocsFirstWithMissing", { missing: missing.join(", ") }), true);
      cat = "identity";
    }

    categories.forEach(c => {
      const tabName = "tab" + c.charAt(0).toUpperCase() + c.slice(1);
      const paneName = "pane" + c.charAt(0).toUpperCase() + c.slice(1);
      const tab = $(tabName);
      const pane = $(paneName);
      if (tab) {
        if (c === cat) {
          tab.classList.add("active");
          tab.setAttribute("aria-selected", "true");
        } else {
          tab.classList.remove("active");
          tab.setAttribute("aria-selected", "false");
        }
      }
      if (pane) {
        if (c === cat) {
          pane.classList.add("active");
          pane.style.display = "block";
        } else {
          pane.classList.remove("active");
          pane.style.display = "none";
        }
      }
    });

    if (cat === "identity") {
      showDocStep(0);
    } else if (cat === "employment") {
      showDocStep(4);
    } else if (cat === "education") {
      showDocStep(9);
    } else if (cat === "additional") {
      showDocStep(10);
    }

    const stage = $("stageDocuments");
    if (stage && typeof stage.scrollIntoView === "function") {
      stage.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  window.switchDocCategory = switchDocCategory;

  // Additional Education Certificates handler
  state.extraEducationCerts = [];
  window.addAdditionalEducationCert = function () {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".pdf,.jpg,.jpeg,.png";
    input.style.display = "none";
    document.body.appendChild(input);

    input.onchange = async function () {
      if (!input.files || !input.files[0]) return;
      const file = input.files[0];
      const certId = "EducationCert_Extra_" + Date.now();

      const formData = new FormData();
      formData.append("file", file, file.name);
      formData.append("doc_type", certId);

      try {
        const res = await apiFetch("/api/method/employee_onboarding.api.ocr.upload_and_process_document", {
          method: "POST",
          headers: { "X-Onboarding-Token": state.sessionToken },
          body: formData
        });
        const data = await res.json();
        if (data.message && data.message.success) {
          state.extraEducationCerts.push({
            id: certId,
            name: file.name,
            file_url: data.message.file_url
          });
          renderExtraEducationCerts();
          checkDocumentCompletion();
        initDragAndDrop();
        if (typeof window.showDocStep === "function") {
          window.showDocStep(state.currentDocStepIndex || 0, false);
        }
        }
      } catch (e) {
        showGlobalAlert(t("msgUploadCertFail"), true);
      } finally {
        document.body.removeChild(input);
      }
    };
    input.click();
  };

  function renderExtraEducationCerts() {
    const container = $("extraEducationCertsContainer");
    if (!container) return;
    if (!state.extraEducationCerts || state.extraEducationCerts.length === 0) {
      container.innerHTML = "";
      return;
    }
    let html = "";
    state.extraEducationCerts.forEach((cert, idx) => {
      html += `
        <div class="extra-cert-item">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 1.2rem;">🎓</span>
            <div>
              <div style="font-weight: 700; font-size: 13px; color: #1E293B;">${escapeHtml(cert.name)}</div>
              <div style="font-size: 11px; color: #16A34A; font-weight: 600;">${t("certAdditionalSaved")}</div>
            </div>
          </div>
          <div style="display: flex; gap: 8px;">
            ${cert.file_url ? `<button type="button" class="btn-secondary btn-sm" onclick="previewDocumentFile('${cert.file_url}')">${t("btnViewFile")}</button>` : ''}
            <button type="button" class="btn-link-sm" style="color: #DC2626;" onclick="removeExtraEducationCert(${idx})">${t("btnRemove")}</button>
          </div>
        </div>
      `;
    });
    container.innerHTML = html;
  }

  window.removeExtraEducationCert = function (idx) {
    if (state.extraEducationCerts && state.extraEducationCerts[idx]) {
      state.extraEducationCerts.splice(idx, 1);
      renderExtraEducationCerts();
      checkDocumentCompletion();
      initDragAndDrop();
    }
  };

  // Drag and Drop initialization for all document cards
  function initDragAndDrop() {
    const docCards = document.querySelectorAll(".doc-card");
    docCards.forEach(card => {
      if (card._dragInit) return;
      card._dragInit = true;

      const docType = card.id ? card.id.replace("card", "") : null;
      if (!docType) return;

      card.addEventListener("dragover", e => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.add("drag-over");
      });

      card.addEventListener("dragleave", e => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove("drag-over");
      });

      card.addEventListener("drop", e => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove("drag-over");

        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const file = e.dataTransfer.files[0];
          if (file.size > 15 * 1024 * 1024) {
            showGlobalAlert(t("fileTooLarge"), true);
            return;
          }
          return processDocumentFile(docType, file);
        }
      });
    });
  }

  window.toggleSameAsCurrentAddress = function (chk) {
    state.sameAsCurrentAddress = !!chk.checked;
    const notice = $("permanentAddressSameNotice");
    const uploadControls = $("permanentAddressUploadControls");
    const permPreview = $("permanentAddressCurrentDetailsPreview");
    const badge = $("badgeResidenceProofPermanent");

    if (notice) notice.style.display = state.sameAsCurrentAddress ? "block" : "none";
    if (uploadControls) uploadControls.style.display = state.sameAsCurrentAddress ? "none" : "block";
    if (permPreview) permPreview.style.display = state.sameAsCurrentAddress ? "block" : "none";

    ensureDocState("ResidenceProofPermanent");

    if (state.sameAsCurrentAddress) {
      if (badge) {
        badge.innerText = t("badgeSameAsCurrent");
        badge.className = "status-badge badge-confirmed";
      }
      const curData = state.documents.ResidenceProofCurrent?.data || {};
      state.documents.ResidenceProofPermanent.status = "User Confirmed";
      state.documents.ResidenceProofPermanent.data = Object.assign({}, curData);
      state.documents.ResidenceProofPermanent.doc_id = state.documents.ResidenceProofCurrent?.doc_id || curData.zip_code || "";
      state.documents.ResidenceProofPermanent.file_url = state.documents.ResidenceProofCurrent?.file_url || null;
      state.documents.ResidenceProofPermanent.hasPhoto = true;
      renderSameAsCurrentPermanentPreview();
    } else {
      if (!state.documents.ResidenceProofPermanent.file_url || state.documents.ResidenceProofPermanent.file_url === state.documents.ResidenceProofCurrent?.file_url) {
        state.documents.ResidenceProofPermanent = { status: "pending", data: {}, hasPhoto: false, file_url: null, pendingFile: null };
        if (badge) {
          badge.innerText = t("badgeNotUploaded");
          badge.className = "status-badge badge-pending";
        }
      }
    }

    if (state.sessionToken) {
      apiFetch("/api/method/employee_onboarding.api.onboarding.set_same_as_current_address", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Onboarding-Token": state.sessionToken },
        body: JSON.stringify({ same_as_current: state.sameAsCurrentAddress ? 1 : 0 })
      }).catch(() => {});
    }

    const permCard = $("cardResidenceProofPermanent");
    if (permCard) {
      // In the wizard, cardResidenceProofPermanent is Step 4 (index 3).
      // Keep it visible if current step is 3 or active card.
      if (state.currentDocStepIndex === 3 || permCard.style.display !== "none") {
        permCard.style.display = "block";
      }
    }
    checkDocumentCompletion();
    initDragAndDrop();
    if (typeof window.showDocStep === "function") {
      window.showDocStep(state.currentDocStepIndex || 0, false);
    }
  };

  function renderReferences() {
    const container = $("referencesListContainer");
    if (!container) return;

    if (!state.references || state.references.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 24px 16px; background: var(--bg-subtle); border: 1px dashed var(--border-medium); border-radius: 8px; color: var(--text-muted);">
          <p style="margin: 0; font-size: 0.9rem;">${t("noReferencesYet")}</p>
          <button type="button" class="btn-secondary btn-sm" onclick="addReferenceRow()" style="margin-top: 10px;">${t("btnAddReference")}</button>
        </div>
      `;
      checkDocumentCompletion();
      initDragAndDrop();
      return;
    }

    let html = "";
    state.references.forEach((ref, idx) => {
      html += `
        <div class="reference-item-box">
          <div class="reference-item-header">
            <span class="reference-item-num">
              <span>👤</span> #${idx + 1} ${t("secReferenceItem", null, "Reporting Manager")}
            </span>
            <button type="button" class="reference-btn-delete" onclick="removeReferenceRow(${idx})">
              <span>🗑️</span> ${t("btnRemoveReference")}
            </button>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px;">
            <div>
              <label class="form-label" style="font-size: 12px; margin-bottom: 4px;">${t("lblManagerName")}</label>
              <input type="text" class="form-input form-input-sm" value="${escapeHtml(ref.reference_name || ref.name || '')}" onchange="updateReferenceField(${idx}, 'reference_name', this.value)" placeholder="e.g. Ramesh Sharma">
            </div>
            <div>
              <label class="form-label" style="font-size: 12px; margin-bottom: 4px;">${t("lblCompany")}</label>
              <input type="text" class="form-input form-input-sm" value="${escapeHtml(ref.company || '')}" onchange="updateReferenceField(${idx}, 'company', this.value)" placeholder="e.g. Tanishq Retail">
            </div>
            <div>
              <label class="form-label" style="font-size: 12px; margin-bottom: 4px;">${t("lblDesignation")}</label>
              <input type="text" class="form-input form-input-sm" value="${escapeHtml(ref.designation || '')}" onchange="updateReferenceField(${idx}, 'designation', this.value)" placeholder="e.g. Store Manager">
            </div>
            <div>
              <label class="form-label" style="font-size: 12px; margin-bottom: 4px;">${t("lblPhone")}</label>
              <input type="tel" class="form-input form-input-sm" value="${escapeHtml(ref.contact_number || ref.phone || '')}" onchange="updateReferenceField(${idx}, 'contact_number', this.value)" placeholder="e.g. 9820012345">
            </div>
            <div>
              <label class="form-label" style="font-size: 12px; margin-bottom: 4px;">${t("lblEmail")}</label>
              <input type="email" class="form-input form-input-sm" value="${escapeHtml(ref.email || '')}" onchange="updateReferenceField(${idx}, 'email', this.value)" placeholder="e.g. manager@example.com">
            </div>
            <div>
              <label class="form-label" style="font-size: 12px; margin-bottom: 4px;">${t("lblRelationship")}</label>
              <input type="text" class="form-input form-input-sm" value="${escapeHtml(ref.reporting_relationship || ref.relationship || '')}" onchange="updateReferenceField(${idx}, 'reporting_relationship', this.value)" placeholder="e.g. Direct Reporting Manager">
            </div>
          </div>
        </div>
      `;
    });
    container.innerHTML = html;
    checkDocumentCompletion();
      initDragAndDrop();
  }

  window.addReferenceRow = function () {
    if (!state.references) state.references = [];
    state.references.push({
      reference_name: "",
      company: "",
      designation: "",
      contact_number: "",
      email: "",
      reporting_relationship: "Direct Manager"
    });
    renderReferences();
  };

  window.removeReferenceRow = function (idx) {
    if (state.references && state.references[idx] !== undefined) {
      state.references.splice(idx, 1);
      renderReferences();
    }
  };

  window.updateReferenceField = function (idx, field, value) {
    if (state.references && state.references[idx]) {
      state.references[idx][field] = (value || "").trim();
    }
  };

  async function refreshDocumentState() {
    if (!state.sessionToken) return;
    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.onboarding.get_onboarding_context", {
        headers: { "X-Onboarding-Token": state.sessionToken }
      });
      if (!res.ok) {
        return;
      }
      const data = await res.json();
      if (data.message) {
        state.candidateProfile = data.message;
      }
      if (data.message && data.message.documents) {
        if (data.message.phone_no && !state.phone) {
          state.phone = data.message.phone_no;
        }
        // If server returns a language and client has no prior preference, use server language
        if (data.message.selected_language && !sessionStorage.getItem("onb_lang")) {
          state.language = data.message.selected_language;
          sessionStorage.setItem("onb_lang", state.language);
          localStorage.setItem("onb_lang", state.language);
          applyTranslations(state.language);
        }

        const hasSeparatePermDoc = Boolean(data.message.documents && data.message.documents.some(d => {
          const u = (d.type || "").toUpperCase();
          return u.includes("PERM") && d.file_url;
        }));

        if (data.message.same_as_current_address !== undefined && data.message.same_as_current_address !== null) {
          if (hasSeparatePermDoc) {
            state.sameAsCurrentAddress = !!data.message.same_as_current_address;
          } else {
            state.sameAsCurrentAddress = (data.message.same_as_current_address === 0 && data.message.permanent_address && data.message.permanent_address !== data.message.address) ? false : true;
          }
        } else {
          state.sameAsCurrentAddress = true;
        }

        const chk = $("chkSameAsCurrentAddress");
        if (chk) chk.checked = state.sameAsCurrentAddress;
        const notice = $("permanentAddressSameNotice");
        const uploadControls = $("permanentAddressUploadControls");
        const permPreview = $("permanentAddressCurrentDetailsPreview");
        if (notice) notice.style.display = state.sameAsCurrentAddress ? "block" : "none";
        if (uploadControls) uploadControls.style.display = state.sameAsCurrentAddress ? "none" : "block";
        if (permPreview) permPreview.style.display = state.sameAsCurrentAddress ? "block" : "none";

        if (data.message.professional_references) {
          state.references = data.message.professional_references;
          renderReferences();
        }

        data.message.documents.forEach(d => {
          let type = d.type || "";
          const upper = type.toUpperCase().replace(/[\s_-]/g, "");
          if (upper.includes("AADHAAR")) type = "Aadhaar";
          else if (upper.includes("PAN")) type = "PAN";
          else if (upper.includes("RESIDENCE") && upper.includes("PERM")) type = "ResidenceProofPermanent";
          else if (upper.includes("RESIDENCE") || upper.includes("ADDRESS") || upper.includes("BILL") || upper.includes("STATEMENT")) type = "ResidenceProofCurrent";
          else if (upper.includes("APPOINTMENT")) type = "AppointmentLetter";
          else if (upper.includes("RELIEVING")) type = "RelievingLetter";
          else if (upper.includes("PAYSLIP1") || upper === "PAYSLIP1") type = "PaySlip1";
          else if (upper.includes("PAYSLIP2") || upper === "PAYSLIP2") type = "PaySlip2";
          else if (upper.includes("PAYSLIP3") || upper === "PAYSLIP3") type = "PaySlip3";
          else if (upper.includes("EDUCATION") || upper.includes("DEGREE") || upper.includes("CERT")) type = "EducationCert";
          else if (upper.includes("PHOTO1") || upper === "PASSPORTPHOTO1") type = "PassportPhoto1";
          else if (upper.includes("PHOTO2") || upper === "PASSPORTPHOTO2") type = "PassportPhoto2";
          else if (upper.includes("PHOTO3") || upper === "PASSPORTPHOTO3") type = "PassportPhoto3";

          ensureDocState(type);
          state.documents[type].status = d.extraction_status;
          state.documents[type].data = d.extracted_data || {};
          state.documents[type].doc_id = d.doc_id;
          if (d.file_url) {
            state.documents[type].file_url = d.file_url;
            state.documents[type].hasPhoto = true;
          }

          const badge = $("badge" + type);
          if (d.extraction_status === "Uploaded") {
            if (badge) {
              badge.innerText = t("badgeUploaded");
              badge.className = "status-badge badge-confirmed";
            }
            renderUploadedFileBox(type, d.doc_id || "Uploaded File", d.file_url);
          } else if (d.extraction_status === "User Confirmed" || d.extraction_status === "Manually Entered") {
            if (badge) {
              badge.innerText = d.extraction_status === "User Confirmed" ? t("badgeConfirmed") : t("badgeManuallyEntered");
              badge.className = "status-badge badge-confirmed";
            }
            renderExtractedResults(type, d.extracted_data || {});
            renderConfirmedCheckRow(type);
          } else if (d.extraction_status === "Extracted") {
            renderExtractedResults(type, d.extracted_data || {});
            renderDocumentActionButtons(type);
            if (badge) {
              badge.innerText = t("badgeExtracted");
              badge.className = "status-badge badge-extracted";
            }
          }
        });

        if (state.sameAsCurrentAddress) {
          ensureDocState("ResidenceProofPermanent");
          const cur = state.documents.ResidenceProofCurrent;
          if (cur && (cur.status === "User Confirmed" || cur.status === "Manually Entered")) {
            state.documents.ResidenceProofPermanent.status = "User Confirmed";
            state.documents.ResidenceProofPermanent.data = Object.assign({}, cur.data);
            state.documents.ResidenceProofPermanent.doc_id = cur.doc_id;
            state.documents.ResidenceProofPermanent.file_url = cur.file_url;
            state.documents.ResidenceProofPermanent.hasPhoto = true;
          }
          const badgePerm = $("badgeResidenceProofPermanent");
          if (badgePerm) {
            badgePerm.innerText = t("badgeSameAsCurrent");
            badgePerm.className = "status-badge badge-confirmed";
          }
          renderSameAsCurrentPermanentPreview();
        }

        checkDocumentCompletion();
        initDragAndDrop();
        if (typeof window.showDocStep === "function") {
          window.showDocStep(state.currentDocStepIndex || 0, false);
        }
        updateStepper(3, "step3");
        showStage("stageDocuments");

        let stepToRestore = state.currentDocStepIndex || 0;
        const savedStep = sessionStorage.getItem("onb_doc_step");
        if (typeof clampDocStep === "function") {
          stepToRestore = clampDocStep(savedStep !== null ? savedStep : stepToRestore);
        } else if (savedStep !== null) {
          const parsed = parseInt(savedStep, 10);
          if (!isNaN(parsed) && parsed >= 0 && parsed < DOC_STEPS.length) {
            stepToRestore = parsed;
          }
        }
        if (typeof window.showDocStep === "function") {
          window.showDocStep(stepToRestore, false);
        }
      }
    } catch (e) {}
  }

  // ============================================================
  // CAMERA CAPTURE
  // ============================================================

  window.setCameraZoom = async function (zoomLevel) {
    state.cameraZoom = zoomLevel;
    const btn1 = $("btnZoom1x");
    const btn2 = $("btnZoom2x");
    if (btn1 && btn2) {
      if (zoomLevel === 1) {
        btn1.classList.add("active");
        btn2.classList.remove("active");
      } else {
        btn2.classList.add("active");
        btn1.classList.remove("active");
      }
    }

    if (!state.cameraStream) return;
    const track = state.cameraStream.getVideoTracks()[0];
    if (!track) return;

    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (caps.zoom) {
      const minZ = caps.zoom.min || 1;
      const maxZ = caps.zoom.max || 1;
      const targetZ = zoomLevel === 2 ? Math.min(maxZ, Math.max(minZ, 2.0)) : minZ;
      try {
        await track.applyConstraints({ advanced: [{ zoom: targetZ }] });
        state.hasHardwareZoom = true;
        const video = $("cameraVideo");
        if (video) video.style.transform = "none";
        return;
      } catch (e) {
        console.warn("Hardware zoom error, using digital fallback:", e);
      }
    }

    // Digital fallback zoom (allows holding the phone further away so camera focuses)
    state.hasHardwareZoom = false;
    const video = $("cameraVideo");
    if (video) {
      video.style.transform = zoomLevel === 2 ? "scale(1.6)" : "none";
    }
  };

  window.toggleCameraTorch = async function () {
    if (!state.cameraStream) return;
    const track = state.cameraStream.getVideoTracks()[0];
    if (!track) return;

    state.torchOn = !state.torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: state.torchOn }] });
      const torchBtn = $("btnTorch");
      if (torchBtn) {
        if (state.torchOn) {
          torchBtn.classList.add("active");
          torchBtn.innerText = t("btnTorchOn");
        } else {
          torchBtn.classList.remove("active");
          torchBtn.innerText = t("btnTorch");
        }
      }
    } catch (e) {
      console.warn("Torch toggle error:", e);
    }
  };

  window.openCameraModal = async function (docType, fromManual = false) {
    state.activeCameraDoc = docType;
    state.cameraZoom = 1;
    state.torchOn = false;
    state.hasHardwareZoom = false;
    state._cameraFromManual = !!fromManual;

    const modal = $("cameraModal");
    const video = $("cameraVideo");
    if (video) video.style.transform = "none";
    const title = $("cameraModalTitle");
    const errorBox = $("cameraErrorBox");
    const viewport = $("cameraViewport");
    const snapshotContainer = $("cameraSnapshotContainer");
    const liveControls = $("cameraLiveControls");
    const reviewControls = $("cameraReviewControls");
    const torchBtn = $("btnTorch");
    const btn1 = $("btnZoom1x");
    const btn2 = $("btnZoom2x");

    const isIdentityCard = (docType === "Aadhaar" || docType === "PAN");

    if (modal) {
      modal.classList.remove("camera-mode-card", "camera-mode-free");
      modal.classList.add(isIdentityCard ? "camera-mode-card" : "camera-mode-free");
      modal.style.display = "flex";
      lockBodyScroll();
    }

    const zoomGroup = document.querySelector(".camera-zoom-group");
    if (zoomGroup) {
      zoomGroup.style.display = isIdentityCard ? "flex" : "none";
    }

    const guidanceOverlay = document.querySelector(".camera-guidance-overlay");
    if (guidanceOverlay) {
      guidanceOverlay.style.display = isIdentityCard ? "block" : "none";
    }

    if (btn1 && btn2) {
      btn1.classList.add("active");
      btn2.classList.remove("active");
    }
    if (torchBtn) {
      torchBtn.classList.remove("active");
      torchBtn.innerText = t("btnTorch");
      torchBtn.style.display = "none";
    }

    if (title) {
      if (docType === "ResidenceProofCurrent" || docType === "ResidenceProofPermanent" || (docType && (docType.includes("Residence") || docType.includes("Address") || docType.includes("Voter")))) {
        title.innerText = t("takePhotoTitle", { docType: t("titleResidenceProofCurrent") });
      } else if (docType === "Aadhaar") {
        title.innerText = t("takePhotoTitle", { docType: t("titleAadhaar") });
      } else if (docType === "PAN") {
        title.innerText = t("takePhotoTitle", { docType: t("titlePAN") });
      } else {
        title.innerText = `${t("btnTakePhoto")} — ${getDocumentTitle(docType)}`;
      }
    }

    if (errorBox) errorBox.style.display = "none";
    if (viewport) viewport.style.display = "block";
    if (snapshotContainer) snapshotContainer.style.display = "none";
    if (liveControls) liveControls.style.display = "flex";
    if (reviewControls) reviewControls.style.display = "none";

    // Clean up any existing stream before starting a new one
    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach(track => track.stop());
      state.cameraStream = null;
    }

    try {
      const isPortrait = window.innerHeight > window.innerWidth;

      // Constraint cascades to force highest possible resolution stream
      const constraintsList = [
        {
          video: {
            facingMode: { ideal: "environment" },
            width: isPortrait ? { min: 1080, ideal: 2160 } : { min: 1920, ideal: 3840 },
            height: isPortrait ? { min: 1920, ideal: 3840 } : { min: 1080, ideal: 2160 }
          },
          audio: false
        },
        {
          video: {
            facingMode: { ideal: "environment" },
            width: { min: 1280, ideal: 1920 },
            height: { min: 720, ideal: 1080 }
          },
          audio: false
        },
        {
          video: {
            facingMode: { ideal: "environment" },
            width: { min: 1280 },
            height: { min: 720 }
          },
          audio: false
        },
        {
          video: { facingMode: { ideal: "environment" } },
          audio: false
        }
      ];

      let stream = null;
      for (const c of constraintsList) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(c);
          if (stream) break;
        } catch (e) {}
      }

      if (!stream) {
        throw new Error("Unable to obtain camera stream");
      }

      state.cameraStream = stream;

      // Apply continuous auto-focus, auto-exposure and check capabilities
      const track = stream.getVideoTracks()[0];
      if (track && track.getCapabilities) {
        try {
          const caps = track.getCapabilities() || {};
          const advanced = [];
          if (caps.focusMode && caps.focusMode.includes("continuous")) {
            advanced.push({ focusMode: "continuous" });
          }
          if (caps.exposureMode && caps.exposureMode.includes("continuous")) {
            advanced.push({ exposureMode: "continuous" });
          }
          if (advanced.length > 0) {
            await track.applyConstraints({ advanced });
          }

          // Show torch button if hardware supports flash
          if (caps.torch && torchBtn) {
            torchBtn.style.display = "inline-flex";
          }
        } catch (focusErr) {
          console.warn("Autofocus constraint not applied:", focusErr);
        }
      }

      if (video) {
        video.srcObject = stream;
        video.setAttribute("playsinline", "true");
        video.style.transform = "none";
        await video.play();
      }

      // Tap-to-focus with animated reticle
      if (viewport && !viewport._focusHandler) {
        viewport._focusHandler = async (e) => {
          // Ignore clicks on buttons inside toolbar
          if (e.target.closest("#cameraToolbar")) return;

          // Animate yellow focus ring at tap location
          const ring = $("cameraFocusRing");
          if (ring && viewport) {
            const rect = viewport.getBoundingClientRect();
            const tapX = e.clientX - rect.left;
            const tapY = e.clientY - rect.top;
            ring.style.left = `${tapX}px`;
            ring.style.top = `${tapY}px`;
            ring.style.display = "block";
            // Restart CSS animation
            ring.classList.remove("camera-focus-ring");
            void ring.offsetWidth;
            ring.classList.add("camera-focus-ring");
          }

          if (!state.cameraStream) return;
          const currentTrack = state.cameraStream.getVideoTracks()[0];
          if (currentTrack && currentTrack.getCapabilities && currentTrack.applyConstraints) {
            try {
              const caps = currentTrack.getCapabilities() || {};
              if (caps.focusMode && caps.focusMode.includes("continuous")) {
                await currentTrack.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
              }
            } catch (err) {}
          }
        };
        viewport.addEventListener("click", viewport._focusHandler);
      }
    } catch (err) {
      let msg = t("cameraErrorText");
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        msg = t("cameraPermissionDenied");
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        msg = t("cameraNotFound");
      }
      showCameraError(msg);
    }
  };

  function showCameraError(msg) {
    const errorBox = $("cameraErrorBox");
    const errorText = $("cameraErrorText");
    const viewport = $("cameraViewport");
    const liveControls = $("cameraLiveControls");

    if (errorBox && errorText) {
      errorText.innerText = msg;
      errorBox.style.display = "block";
    }
    if (viewport) viewport.style.display = "none";
    if (liveControls) liveControls.style.display = "none";
  }

  window.closeCameraModal = function () {
    const fromManual = !!state._cameraFromManual;
    state._cameraFromManual = false;

    const modal = $("cameraModal");
    if (modal) {
      modal.classList.remove("camera-mode-card", "camera-mode-free");
      modal.style.display = "none";
    }

    if (state.cameraStream) {
      // Turn off torch if left on
      if (state.torchOn) {
        const track = state.cameraStream.getVideoTracks()[0];
        if (track && track.applyConstraints) {
          try { track.applyConstraints({ advanced: [{ torch: false }] }); } catch (e) {}
        }
      }
      state.cameraStream.getTracks().forEach(track => track.stop());
      state.cameraStream = null;
    }
    const video = $("cameraVideo");
    if (video) {
      video.srcObject = null;
      video.style.transform = "none";
    }

    const snapshotImg = $("cameraSnapshotImg");
    if (snapshotImg && snapshotImg._prevUrl) {
      URL.revokeObjectURL(snapshotImg._prevUrl);
      snapshotImg._prevUrl = null;
      snapshotImg.src = "";
    }
    state.capturedBlob = null;
    state.cameraZoom = 1;
    state.torchOn = false;

    const viewport = $("cameraViewport");
    const snapshotContainer = $("cameraSnapshotContainer");
    const liveControls = $("cameraLiveControls");
    const reviewControls = $("cameraReviewControls");
    if (viewport) viewport.style.display = "block";
    if (snapshotContainer) snapshotContainer.style.display = "none";
    if (liveControls) liveControls.style.display = "flex";
    if (reviewControls) reviewControls.style.display = "none";

    if (fromManual) {
      const manualModal = $("manualEditModal");
      if (manualModal) manualModal.style.display = "flex";
      lockBodyScroll();
    } else {
      unlockBodyScroll();
    }
  };

  window.captureSnapshot = function () {
    const video = $("cameraVideo");
    const canvas = $("cameraCanvas");
    const snapshotImg = $("cameraSnapshotImg");
    const viewport = $("cameraViewport");
    const snapshotContainer = $("cameraSnapshotContainer");
    const liveControls = $("cameraLiveControls");
    const reviewControls = $("cameraReviewControls");
    const targetBox = document.querySelector(".document-target-box");

    if (!video || !canvas || !video.videoWidth || !video.videoHeight) return;

    const vidW = video.videoWidth;
    const vidH = video.videoHeight;

    let sx = 0;
    let sy = 0;
    let sWidth = vidW;
    let sHeight = vidH;

    const isIdentityCard = (state.activeCameraDoc === "Aadhaar" || state.activeCameraDoc === "PAN");

    if (isIdentityCard && targetBox && viewport) {
      const vRect = viewport.getBoundingClientRect();
      const bRect = targetBox.getBoundingClientRect();

      const vW = vRect.width;
      const vH = vRect.height;

      // If software zoom was used, account for video scale factor
      const zoomFactor = (state.cameraZoom === 2 && !state.hasHardwareZoom) ? 1.6 : 1.0;

      // Because video is rendered with object-fit: cover, calculate the scale and offsets
      const scale = Math.max(vW / vidW, vH / vidH) * zoomFactor;
      const renderedW = vidW * scale;
      const renderedH = vidH * scale;

      const offsetX = (vW - renderedW) / 2;
      const offsetY = (vH - renderedH) / 2;

      const boxLeftInV = bRect.left - vRect.left;
      const boxTopInV = bRect.top - vRect.top;

      // Map the target box relative to rendered video, then divide by scale to get native video pixels
      sx = (boxLeftInV - offsetX) / scale;
      sy = (boxTopInV - offsetY) / scale;
      sWidth = bRect.width / scale;
      sHeight = bRect.height / scale;

      // Add a small safety padding (2%) so the card edges / text are not accidentally cut
      const padX = sWidth * 0.02;
      const padY = sHeight * 0.02;
      sx = Math.max(0, sx - padX);
      sy = Math.max(0, sy - padY);
      sWidth = Math.min(vidW - sx, sWidth + padX * 2);
      sHeight = Math.min(vidH - sy, sHeight + padY * 2);
    } else {
      // Natural free-boundary capture without forced zoom or artificial cropping
      sx = 0;
      sy = 0;
      sWidth = vidW;
      sHeight = vidH;
    }

    const targetW = Math.max(1, Math.round(sWidth));
    const targetH = Math.max(1, Math.round(sHeight));

    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");

    // Direct hardware-accelerated crop from video - no filters, no lag
    ctx.drawImage(video, sx, sy, sWidth, sHeight, 0, 0, targetW, targetH);

    canvas.toBlob(blob => {
      if (!blob) return;
      state.capturedBlob = blob;
      if (snapshotImg) {
        if (snapshotImg._prevUrl) {
          URL.revokeObjectURL(snapshotImg._prevUrl);
        }
        const objUrl = URL.createObjectURL(blob);
        snapshotImg._prevUrl = objUrl;
        snapshotImg.src = objUrl;
      }
      const previewBadge = document.querySelector(".camera-preview-badge");
      if (previewBadge) {
        previewBadge.style.display = isIdentityCard ? "inline-flex" : "none";
      }
      if (viewport) viewport.style.display = "none";
      if (snapshotContainer) snapshotContainer.style.display = "flex";
      if (liveControls) liveControls.style.display = "none";
      if (reviewControls) reviewControls.style.display = "flex";
    }, "image/jpeg", 0.90);
  };

  window.retakeSnapshot = function () {
    const viewport = $("cameraViewport");
    const snapshotContainer = $("cameraSnapshotContainer");
    const liveControls = $("cameraLiveControls");
    const reviewControls = $("cameraReviewControls");

    if (viewport) viewport.style.display = "block";
    if (snapshotContainer) snapshotContainer.style.display = "none";
    if (liveControls) liveControls.style.display = "flex";
    if (reviewControls) reviewControls.style.display = "none";

    const snapshotImg = $("cameraSnapshotImg");
    if (snapshotImg && snapshotImg._prevUrl) {
      URL.revokeObjectURL(snapshotImg._prevUrl);
      snapshotImg._prevUrl = null;
      snapshotImg.src = "";
    }
    state.capturedBlob = null;
  };

  window.useCapturedSnapshot = function () {
    if (!state.capturedBlob || !state.activeCameraDoc) return;
    const docType = state.activeCameraDoc;
    const blob = state.capturedBlob;
    const fromManual = !!state._cameraFromManual;
    state._cameraFromManual = false;
    window.closeCameraModal();

    if (fromManual) {
      ensureDocState(docType);
      try {
        const file = new File([blob], `${docType.toLowerCase()}_camera.jpg`, { type: "image/jpeg" });
        state.documents[docType].pendingFile = file;
      } catch (e) {
        blob.name = `${docType.toLowerCase()}_camera.jpg`;
        state.documents[docType].pendingFile = blob;
      }
      state.documents[docType].hasPhoto = true;
      openManualCorrection(docType);
    } else {
      processDocumentFile(docType, blob, `${docType.toLowerCase()}_camera.jpg`);
    }
  };

  // ============================================================
  // MANUAL CORRECTION MODAL
  // ============================================================
  window.openManualCorrection = function (docType) {
    state.activeEditDoc = docType;
    const modal = $("manualEditModal");
    const title = $("manualModalTitle");
    const container = $("manualFormFields");
    ensureDocState(docType);

    // If candidate edits details of a previously confirmed document, reset confirmation
    if (state.documents[docType].status === "User Confirmed") {
      state.documents[docType].status = "Extracted";
      const badge = $("badge" + docType);
      if (badge) {
        badge.innerText = t("badgeExtracted");
        badge.className = "status-badge badge-extracted";
      }
      renderDocumentActionButtons(docType);
      checkDocumentCompletion();
    }

    const existing = state.documents[docType]?.data || {};

    let localizedDocType = getDocumentTitle(docType);

    if (title) title.innerText = `${t("manualModalTitle")} (${localizedDocType})`;

    let html = "";
    if (docType === "Aadhaar") {
      html += `
        <div class="form-group">
          <label class="form-label" for="editAadhaarNum">${t("lblAadhaarNum")}</label>
          <input type="text" class="form-input" id="editAadhaarNum" placeholder="1234 5678 9012" maxlength="14" value="${escapeHtml(existing.aadhaar_masked || '')}">
          <p class="form-hint">${t("lblAadhaarHint")}</p>
        </div>
        <div class="form-group">
          <label class="form-label" for="editAadhaarName">${t("lblName")}</label>
          <input type="text" class="form-input" id="editAadhaarName" placeholder="${t("lblNameAadhaarHint")}" value="${escapeHtml(existing.name || '')}">
        </div>
        <div class="form-group">
          <label class="form-label" for="editAadhaarDob">${t("lblDOB")}</label>
          <input type="text" class="form-input" id="editAadhaarDob" placeholder="DD/MM/YYYY" maxlength="10" value="${escapeHtml(existing.dob || '')}">
        </div>
        <div class="form-group">
          <label class="form-label" for="editAadhaarGender">${t("lblGender")}</label>
          <select class="form-input" id="editAadhaarGender">
            <option value="male" ${existing.gender === 'male' ? 'selected' : ''}>${t("optMale")}</option>
            <option value="female" ${existing.gender === 'female' ? 'selected' : ''}>${t("optFemale")}</option>
            <option value="other" ${existing.gender === 'other' ? 'selected' : ''}>${t("optOther")}</option>
          </select>
        </div>
      `;
    } else if (docType === "PAN") {
      html += `
        <div class="form-group">
          <label class="form-label" for="editPanNum">${t("lblPANNum")}</label>
          <input type="text" class="form-input" id="editPanNum" placeholder="ABCDE1234F" maxlength="10" style="text-transform: uppercase;" value="${escapeHtml(existing.pan_id || '')}">
          <p class="form-hint">${t("lblPANHint")}</p>
        </div>
        <div class="form-group">
          <label class="form-label" for="editPanName">${t("lblName")}</label>
          <input type="text" class="form-input" id="editPanName" placeholder="${t("lblNamePANHint")}" value="${escapeHtml(existing.name || '')}">
        </div>
        <div class="form-group">
          <label class="form-label" for="editPanDob">${t("lblDOB")}</label>
          <input type="text" class="form-input" id="editPanDob" placeholder="DD/MM/YYYY" maxlength="10" value="${escapeHtml(existing.dob || '')}">
        </div>
        <div class="form-group">
          <label class="form-label" for="editPanFatherName">${t("lblFatherName")}</label>
          <input type="text" class="form-input" id="editPanFatherName" placeholder="${t("lblFatherName")}" value="${escapeHtml(existing.father_name || '')}">
        </div>
      `;
    } else if (docType.startsWith("ResidenceProof")) {
      const isPerm = docType.includes("Permanent");
      const profile = state.candidateProfile || {};
      const prefillHolder = existing.holder_name || existing.name || (profile.candidate_name || profile.full_name || "");
      const prefillAddr = existing.address || (isPerm ? profile.permanent_address : profile.address) || "";
      const prefillCity = existing.city || (isPerm ? profile.permanent_city : profile.city) || "";
      const prefillState = existing.state || (isPerm ? profile.permanent_state : profile.state) || "";
      const prefillZip = existing.zip_code || (isPerm ? profile.permanent_zip_code : profile.zip_code) || "";

      html += `
        <div class="form-group">
          <label class="form-label" for="editResHolder">${t("fieldHolderName")}</label>
          <input type="text" class="form-input" id="editResHolder" placeholder="${t("placeholderHolderName")}" value="${escapeHtml(prefillHolder)}">
        </div>
        <div class="form-group">
          <label class="form-label" for="editResAddress">${t("fieldAddress")} <span class="required-asterisk">*</span></label>
          <input type="text" class="form-input" id="editResAddress" placeholder="${t("placeholderAddress")}" value="${escapeHtml(prefillAddr)}">
        </div>
        <div class="form-group">
          <label class="form-label" for="editResCity">${t("fieldCity")} <span class="required-asterisk">*</span></label>
          <input type="text" class="form-input" id="editResCity" placeholder="${t("placeholderCity")}" value="${escapeHtml(prefillCity)}">
        </div>
        <div class="form-group">
          <label class="form-label" for="editResState">${t("fieldState")} <span class="required-asterisk">*</span></label>
          <input type="text" class="form-input" id="editResState" placeholder="${t("placeholderState")}" value="${escapeHtml(prefillState)}">
        </div>
        <div class="form-group">
          <label class="form-label" for="editResZipCode">${t("fieldPinCode")} <span class="required-asterisk">*</span></label>
          <input type="text" class="form-input" id="editResZipCode" placeholder="${t("placeholderPinCode")}" maxlength="6" value="${escapeHtml(prefillZip)}">
        </div>
      `;
    }

    if (container) container.innerHTML = html;
    if (modal) modal.style.display = "flex";
    lockBodyScroll();
  };

  window.closeManualModal = function () {
    const modal = $("manualEditModal");
    if (modal) modal.style.display = "none";
    state.activeEditDoc = null;
    state._cameraFromManual = false;
    unlockBodyScroll();
  };

  window.saveManualCorrection = async function () {
    const docType = state.activeEditDoc;
    if (!docType) return;

    const isIdentityDoc = ["Aadhaar", "PAN", "ResidenceProofCurrent", "ResidenceProofPermanent"].includes(docType);
    if (isIdentityDoc && !hasDocPhoto(docType)) {
      if (docType === "ResidenceProofPermanent" && state.sameAsCurrentAddress) {
        // Photo not compulsory for permanent address when matching current address
      } else {
        showGlobalAlert(t("msgPhotoCompulsory", { doc: getDocumentTitle(docType) }), true);
        return;
      }
    }

    let payload = {};
    if (docType === "Aadhaar") {
      const num = ($("editAadhaarNum") ? $("editAadhaarNum").value : "").replace(/\s+/g, "");
      const name = $("editAadhaarName") ? $("editAadhaarName").value.trim() : "";
      const dob = $("editAadhaarDob") ? $("editAadhaarDob").value.trim() : "";
      const gender = $("editAadhaarGender") ? $("editAadhaarGender").value : "male";

      if (!num) {
        showGlobalAlert(t("msgEnterAadhaar"), true);
        return;
      }
      payload = {
        aadhaar_id: num,
        name: name,
        dob: dob,
        gender: gender
      };
    } else if (docType === "PAN") {
      const pan = ($("editPanNum") ? $("editPanNum").value : "").trim().toUpperCase();
      const name = $("editPanName") ? $("editPanName").value.trim() : "";
      const dob = $("editPanDob") ? $("editPanDob").value.trim() : "";
      const father = $("editPanFatherName") ? $("editPanFatherName").value.trim() : "";

      if (!pan || !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
        showGlobalAlert(t("msgEnterValidPAN"), true);
        return;
      }
      payload = {
        pan_id: pan,
        name: name,
        dob: dob,
        father_name: father
      };
    } else if (docType.startsWith("ResidenceProof")) {
      const holder = ($("editResHolder") ? $("editResHolder").value : "").trim();
      const addr = ($("editResAddress") ? $("editResAddress").value : "").trim();
      const city = ($("editResCity") ? $("editResCity").value : "").trim();
      const stateVal = ($("editResState") ? $("editResState").value : "").trim();
      const pin = ($("editResZipCode") ? $("editResZipCode").value : "").trim();

      if (!addr) {
        showGlobalAlert(t("msgEnterAddress"), true);
        return;
      }
      payload = {
        holder_name: holder,
        address: addr,
        city: city,
        state: stateVal,
        zip_code: pin
      };
    }

    const formData = new FormData();
    formData.append("doc_type", docType);
    formData.append("manual_fields", JSON.stringify(payload));
    if (state.documents[docType]?.pendingFile) {
      const pFile = state.documents[docType].pendingFile;
      formData.append("file", pFile, pFile.name || `${docType.toLowerCase()}_manual.jpg`);
    }

    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.onboarding.submit_manual_document", {
        method: "POST",
        headers: {
          "X-Onboarding-Token": state.sessionToken
        },
        body: formData
      });
      const data = await res.json();

      if (data.message && data.message.success) {
        ensureDocState(docType);
        state.documents[docType].status = "User Confirmed";
        state.documents[docType].data = payload;
        if (data.message.file_url) {
          state.documents[docType].file_url = data.message.file_url;
        }
        state.documents[docType].pendingFile = null;
        state.documents[docType].hasPhoto = true;
        window.closeManualModal();

        const badge = $("badge" + docType);
        if (badge) {
          badge.innerText = t("badgeVerified");
          badge.className = "status-badge badge-confirmed";
        }

        if (docType === "ResidenceProofCurrent" && state.sameAsCurrentAddress) {
          ensureDocState("ResidenceProofPermanent");
          state.documents.ResidenceProofPermanent.status = "User Confirmed";
          state.documents.ResidenceProofPermanent.data = Object.assign({}, payload);
          state.documents.ResidenceProofPermanent.doc_id = state.documents.ResidenceProofCurrent.doc_id;
          state.documents.ResidenceProofPermanent.file_url = state.documents.ResidenceProofCurrent.file_url;
          state.documents.ResidenceProofPermanent.hasPhoto = true;
          renderSameAsCurrentPermanentPreview();
        }

        renderExtractedResults(docType, payload);
        renderConfirmedCheckRow(docType);
        const errorEl = $("error" + docType);
        if (errorEl) errorEl.style.display = "none";
        const actionsEl = $("actions" + docType);
        if (actionsEl) actionsEl.style.display = "none";
        const manualTrigger = $("manualTrigger" + docType);
        if (manualTrigger) manualTrigger.style.display = "none";
        checkDocumentCompletion();
        initDragAndDrop();
        if (typeof window.showDocStep === "function") {
          window.showDocStep(state.currentDocStepIndex || 0, false);
        }
      } else {
        showGlobalAlert(data.exc_message || t("msgDocValidationFail"), true);
      }
    } catch (err) {
      showGlobalAlert(t("msgDocSaveError", { error: err.message }), true);
    }
  };

  // ============================================================
  // STAGE 4: VOICE-GUIDED QUESTIONNAIRE
  // ============================================================
  async function proceedToQuestions() {
    hideGlobalAlert();

    // 1. Strict Identity Validation (Mandatory Step 1)
    if (!isIdentityConfirmed()) {
      switchDocCategory("identity");
      const missing = [];
      const panPhoto = hasDocPhoto("PAN");
      const aadhaarPhoto = hasDocPhoto("Aadhaar");
      const resCurrentPhoto = hasDocPhoto("ResidenceProofCurrent");
      const resPermPhoto = state.sameAsCurrentAddress || hasDocPhoto("ResidenceProofPermanent");

      if (!["User Confirmed", "Manually Entered"].includes(state.documents.PAN?.status) || !panPhoto) missing.push(t("titlePAN"));
      if (!["User Confirmed", "Manually Entered"].includes(state.documents.Aadhaar?.status) || !aadhaarPhoto) missing.push(t("titleAadhaar"));
      if (!["User Confirmed", "Manually Entered"].includes(state.documents.ResidenceProofCurrent?.status) || !resCurrentPhoto) missing.push(t("titleResidenceProofCurrent"));
      if (!state.sameAsCurrentAddress && (!["User Confirmed", "Manually Entered"].includes(state.documents.ResidenceProofPermanent?.status) || !resPermPhoto)) missing.push(t("titleResidenceProofPermanent"));
      showGlobalAlert(t("msgConfirmIdentityDocsFirstWithMissing", { missing: missing.join(", ") }), true);
      return;
    }

    // 2. Photo Validation (1 Photograph required)
    if (state.documents.PassportPhoto1?.status !== "Uploaded") {
      switchDocCategory("additional");
      showGlobalAlert(t("msgUploadPhotoFirst"), true);
      return;
    }

    // Employment documents are optional - no blocking
    // Education documents are optional - no blocking
    // References are removed - no blocking

    try {
      const res = await apiFetch(`/api/method/employee_onboarding.api.onboarding.get_questions?language=${state.language}`, {
        headers: { "X-Onboarding-Token": state.sessionToken }
      });
      const data = await res.json();

      if (data.message && data.message.questions) {
        state.questions = data.message.questions;
        state.currentQuestionIndex = 0;

        if (state.questions.length === 0) {
          showReviewStage();
          return;
        }

        updateStepper(4, "step4");
        showStage("stageQuestionnaire");
        renderCurrentQuestion();
      } else {
        showGlobalAlert(t("msgQuestionsLoadFail"), true);
      }
    } catch (err) {
      showGlobalAlert(t("msgNetError", { error: err.message }), true);
    }
  }
  window.proceedToQuestions = proceedToQuestions;

  function renderCurrentQuestion() {
    const q = state.questions[state.currentQuestionIndex];
    if (!q) return;

    const counter = $("questionCounterBadge");
    const prompt = $("questionPromptText");
    const input = $("questionAnswerInput");
    const micLabel = $("micStatusLabel");
    const btnPrev = $("btnPrevQuestion");

    if (counter) counter.innerText = `${state.currentQuestionIndex + 1} ${t("counterOf")} ${state.questions.length}`;
    if (prompt) prompt.innerText = q.prompt;
    if (input) {
      input.value = state.answers[q.field_name] || "";
      if (q.field_name === "email_id" || (q.field_name && String(q.field_name).toLowerCase().includes("email"))) {
        input.type = "email";
        input.placeholder = "e.g. name@example.com";
      } else if (q.field_name === "phone_no" || q.field_name === "emergency_contact") {
        input.type = "tel";
        input.placeholder = "10-digit mobile number";
      } else {
        input.type = "text";
        input.placeholder = t("placeholderAnswer");
      }
      input.focus();
    }
    if (micLabel) micLabel.innerText = t("micTapToSpeak");
    if (btnPrev) {
      btnPrev.style.visibility = "visible";
      if (state.currentQuestionIndex === 0) {
        btnPrev.innerHTML = `&larr; ${t("btnBackDocs")}`;
        btnPrev.onclick = function() {
          showStage("stageDocuments");
          switchDocCategory("additional");
          updateStepper(3, "step3");
        };
      } else {
        btnPrev.innerHTML = `&larr; ${t("btnPrev")}`;
        btnPrev.onclick = previousQuestion;
      }
    }

    speakCurrentQuestion();
  }

  function formatSpokenEmail(raw, candidateName) {
    if (!raw) return "";
    let text = String(raw).trim();

    // 1. Convert Indic digits across Devanagari, Gujarati, Bengali
    const indicDigits = "०१२३४५६७८९૦૧૨૩૪૫૬૭૮૯০১২৩৪৫৬৭৮৯";
    const asciiDigits = "012345678901234567890123456789";
    for (let i = 0; i < indicDigits.length; i++) {
      text = text.replaceAll(indicDigits[i], asciiDigits[i]);
    }

    // 2. Normalize Gujarati and Bengali characters to Devanagari
    let normalized = "";
    for (let ch of text) {
      let cp = ch.charCodeAt(0);
      if (cp >= 0x0A80 && cp <= 0x0AFF) cp -= 0x180;
      else if (cp >= 0x0980 && cp <= 0x09FF) cp -= 0x80;
      normalized += String.fromCharCode(cp);
    }
    text = normalized.toLowerCase();

    // 3. Indic spoken phrases for @, dot, underscore, dash, plus, digits, domains
    const indicReplacements = [
      [/(^|[\s@._+-])(एट\s+द\s+रेट|ऐट\s+द\s+रेट|ऍट\s+द\s+रेट|ॲट\s+द\s+रेट|अॅट\s+द\s+रेट|अ‍ॅट\s+द\s+रेट|एटदरेट|ऐटदरेट|ऍटदरेट)(?=[\s@._+-]|$)/gi, "$1@"],
      [/(^|[\s@._+-])(एट|ऐट|ऍट|ॲट|अॅट|अ‍ॅट)(?=[\s@._+-]|$)/gi, "$1@"],
      [/(^|[\s@._+-])(डॉट|डाॅट|डाट|डोट|डट|पॉइंट|पॉइन्ट|बिंदू|बिंदु|नुकता)(?=[\s@._+-]|$)/gi, "$1."],
      [/(^|[\s@._+-])(अंडरस्कोर|अंडर\s+स्कोर|अधोरेखा)(?=[\s@._+-]|$)/gi, "$1_"],
      [/(^|[\s@._+-])(डैश|डॅश|हायफन|माइनस|ऋण)(?=[\s@._+-]|$)/gi, "$1-"],
      [/(^|[\s@._+-])(प्लस|धन)(?=[\s@._+-]|$)/gi, "$1+"],
      [/(^|[\s@._+-])शून्य(?=[\s@._+-]|$)/gi, "$10"],
      [/(^|[\s@._+-])एक(?=[\s@._+-]|$)/gi, "$11"],
      [/(^|[\s@._+-])(दो|दोन|बे|दुइ)(?=[\s@._+-]|$)/gi, "$12"],
      [/(^|[\s@._+-])(तीन|त्रण|तिन)(?=[\s@._+-]|$)/gi, "$13"],
      [/(^|[\s@._+-])चार(?=[\s@._+-]|$)/gi, "$14"],
      [/(^|[\s@._+-])(पांच|पाच)(?=[\s@._+-]|$)/gi, "$15"],
      [/(^|[\s@._+-])(छह|छः|सहा|छ|छय़)(?=[\s@._+-]|$)/gi, "$16"],
      [/(^|[\s@._+-])सात(?=[\s@._+-]|$)/gi, "$17"],
      [/(^|[\s@._+-])(आठ|आट)(?=[\s@._+-]|$)/gi, "$18"],
      [/(^|[\s@._+-])(नौ|नऊ|नव|नय़)(?=[\s@._+-]|$)/gi, "$19"],
      [/(^|[\s@._+-])(दस|दहा|दश)(?=[\s@._+-]|$)/gi, "$110"],
      [/(^|[\s@._+-])(जीमेल|जिमेल|जीमेइल|जिमेइल)(?=[\s@._+-]|$)/gi, "$1gmail"],
      [/(^|[\s@._+-])(याहू|याहु)(?=[\s@._+-]|$)/gi, "$1yahoo"],
      [/(^|[\s@._+-])(आउटलुक|आऊटलुक)(?=[\s@._+-]|$)/gi, "$1outlook"],
      [/(^|[\s@._+-])(हॉटमेल|हाॅटमेल)(?=[\s@._+-]|$)/gi, "$1hotmail"],
      [/(^|[\s@._+-])(रेडिफमेल|रेडिफ)(?=[\s@._+-]|$)/gi, "$1rediffmail"],
      [/(^|[\s@._+-])आईक्लाउड(?=[\s@._+-]|$)/gi, "$1icloud"],
      [/(^|[\s@._+-])(कॉम|कम|काॅम|कोम)(?=[\s@._+-]|$)/gi, "$1com"],
      [/(^|[\s@._+-])इन(?=[\s@._+-]|$)/gi, "$1in"],
      [/(^|[\s@._+-])को(?=[\s@._+-]|$)/gi, "$1co"],
      [/(^|[\s@._+-])(ओआरजी|ऑर्ग)(?=[\s@._+-]|$)/gi, "$1org"],
      [/(^|[\s@._+-])नेट(?=[\s@._+-]|$)/gi, "$1net"],
      [/(^|[\s@._+-])(एड्यू|एडु)(?=[\s@._+-]|$)/gi, "$1edu"],
      [/(^|[\s@._+-])(जीओवी|गॉव)(?=[\s@._+-]|$)/gi, "$1gov"],
    ];
    for (let [pattern, repl] of indicReplacements) {
      text = text.replace(pattern, repl);
    }

    // 4. English spoken phrases
    const engReplacements = [
      [/\b(at\s+the\s+rate\s+of|at\s+the\s+rate|at\s+the\s+sign\s+of|at\s+sign)\b/gi, " @ "],
      [/\bdouble\s+zero\b/gi, "00"],
      [/\btriple\s+zero\b/gi, "000"],
      [/\b(zero|oh)\b/gi, "0"],
      [/\bone\b/gi, "1"],
      [/\btwo\b/gi, "2"],
      [/\bthree\b/gi, "3"],
      [/\bfour\b/gi, "4"],
      [/\bfive\b/gi, "5"],
      [/\bsix\b/gi, "6"],
      [/\bseven\b/gi, "7"],
      [/\beight\b/gi, "8"],
      [/\bnine\b/gi, "9"],
      [/\bten\b/gi, "10"],
      [/\b(dot|point|period|full\s+stop)\b/gi, " . "],
      [/\b(under\s+score|underscore|under\s+bar|under\s+line)\b/gi, " _ "],
      [/\b(hyphen|dash|minus)\b/gi, " - "],
      [/\bplus\b/gi, " + "],
    ];
    for (let [pattern, repl] of engReplacements) {
      text = text.replace(pattern, repl);
    }

    // Standalone "at"
    text = text.replace(/(?<=\s)at(?=\s)/gi, "@");

    // Auto insert @ before known domains if missing
    if (!text.includes("@")) {
      text = text.replace(/(?<!@)\b(gmail|yahoo|outlook|hotmail|rediffmail|icloud|jimel)\b/gi, "@$1");
    }

    // Auto insert . before known TLDs if preceded by space or domain
    text = text.replace(/(@[a-z0-9_-]+)\s+(com|org|net|in|co\.in|edu|gov|kom)\b/gi, "$1.$2");

    // 5. Transliterate remaining Indic characters (e.g. candidate name)
    const COMMON_NAMES = {
      "अवधूत": "avdhoot", "अवधुत": "avdhoot",
      "हंडे": "hande", "हंडी": "hande", "हांडी": "hande", "हांडे": "hande",
      "शिंदे": "shinde", "पाटील": "patil", "जोशी": "joshi", "देशमुख": "deshmukh",
      "गायकवाड": "gaikवाड", "पवार": "pawar", "कदम": "kadam", "मोरे": "more",
      "जाधव": "jadhav", "शर्मा": "sharma", "वर्मा": "varma", "गुप्ता": "gupta",
      "सिंह": "singh", "कुमार": "kumar", "सचिन": "sachin", "अमित": "amit",
      "राहुल": "rahul", "रोहन": "rohan"
    };
    const DEVA_VOWELS = {
      "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ऋ": "ri",
      "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ॲ": "a", "ऑ": "o", "ऍ": "a"
    };
    const DEVA_MATRAS = {
      "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri",
      "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॅ": "a", "ॉ": "o", "ॆ": "e", "ॊ": "o"
    };
    const DEVA_CONSONANTS = {
      "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng",
      "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "ny",
      "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
      "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
      "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
      "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh", "ष": "sh", "स": "s", "ह": "h",
      "ळ": "l", "क्ष": "ksh", "ज्ञ": "jny", "क़": "q", "ख़": "kh", "ग़": "gh", "ज़": "z", "ड़": "r", "ढ़": "rh", "फ़": "f"
    };

    function transliterateToken(token) {
      const clean = token.trim();
      if (COMMON_NAMES[clean]) return COMMON_NAMES[clean];

      let res = [];
      let i = 0;
      const n = token.length;
      while (i < n) {
        const c = token[i];
        if (DEVA_VOWELS[c]) {
          res.push(DEVA_VOWELS[c]);
          i++;
        } else if (DEVA_CONSONANTS[c]) {
          const base = DEVA_CONSONANTS[c];
          if (i + 1 < n) {
            const next = token[i + 1];
            if (next === "्") {
              res.push(base);
              i += 2;
            } else if (next === "ं" || next === "ँ") {
              res.push(base + "an");
              i += 2;
            } else if (DEVA_MATRAS[next]) {
              res.push(base + DEVA_MATRAS[next]);
              i += 2;
            } else {
              const inherent = (i + 1 < n && DEVA_CONSONANTS[token[i + 1]]) ? "a" : "";
              res.push(base + inherent);
              i++;
            }
          } else {
            res.push(base);
            i++;
          }
        } else if (c === "ं" || c === "ँ") {
          res.push("n");
          i++;
        } else if (DEVA_MATRAS[c]) {
          res.push(DEVA_MATRAS[c]);
          i++;
        } else {
          res.push(c);
          i++;
        }
      }
      return res.join("");
    }

    if (/[\u0900-\u097F]/.test(text)) {
      const tokens = text.split(/(\s+|[@._+-])/);
      const res = [];
      for (let tok of tokens) {
        if (!tok) continue;
        if (/[\u0900-\u097F]/.test(tok)) {
          res.push(transliterateToken(tok).toLowerCase());
        } else {
          res.push(tok);
        }
      }
      text = res.join("");
    }

    // 6. Clean up spaces around email symbols
    text = text.replace(/\s*([@._+-])\s*/g, "$1");

    if (text.includes("@")) {
      const parts = text.split("@");
      let localPart = parts[0].replace(/\s+/g, "");
      let domainPart = parts.slice(1).join("@").replace(/\s+/g, "");

      // Fix domain phonetic misspellings and STT artifacts
      domainPart = domainPart.replace(/^(jimel|jmail|gamil|gmial|gmeil|gmai|g-mail)\b/gi, "gmail");
      domainPart = domainPart.replace(/^(yaho|yhoo)\b/gi, "yahoo");
      domainPart = domainPart.replace(/^(outlok|outluuk)\b/gi, "outlook");
      domainPart = domainPart.replace(/^(hotmial|hotmil)\b/gi, "hotmail");
      domainPart = domainPart.replace(/^(redif|radif|redifmail)\b/gi, "rediffmail");
      domainPart = domainPart.replace(/\.kom$/gi, ".com");
      domainPart = domainPart.replace(/^([a-z0-9_-]+)kom$/gi, "$1.com");
      domainPart = domainPart.replace(/(\.co)in$/gi, "$1.in");

      // Fix local_part phonetic misspellings (e.g. STT hearing "hande" as "handi")
      localPart = localPart.replace(/(^|[\._+-])handi([\._+-]|\d|$)/gi, "$1hande$2");
      localPart = localPart.replace(/handiavdhoot/gi, "handeavdhoot");
      localPart = localPart.replace(/avdhoothandi/gi, "avdhoothande");
      localPart = localPart.replace(/avadhut/gi, "avdhoot");

      if (candidateName) {
        const candTokens = String(candidateName).toLowerCase().split(/\s+/).filter(tok => tok.length >= 3);
        for (let ctok of candTokens) {
          if (ctok === "hande" && localPart.includes("handi")) {
            localPart = localPart.replace("handi", "hande");
          } else if (ctok === "avdhoot" && localPart.includes("avadhut")) {
            localPart = localPart.replace("avadhut", "avdhoot");
          }
        }
      }

      text = `${localPart}@${domainPart}`;
    } else {
      text = text.replace(/\s+/g, "");
    }

    // Strip leading/trailing punctuation artifacts
    text = text.replace(/^[.,;:!?\-_]+|[.,;:!?\-_]+$/g, "");
    return text.toLowerCase();
  }

  window.speakCurrentQuestion = function () {
    if (!window.speechSynthesis) return;
    const q = state.questions[state.currentQuestionIndex];
    if (!q || !q.prompt) return;

    window.speechSynthesis.cancel();

    const locale = LANG_TAGS[state.language] || "en-IN";
    const utterance = new SpeechSynthesisUtterance(q.prompt);
    utterance.lang = locale;
    utterance.rate = 0.88;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = findIndianVoice(voices, locale);
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    const ind = $("voiceStatusIndicator");
    const soundBars = $("soundBarsIndicator");
    if (ind) ind.innerText = t("audioPlaying");
    if (soundBars) soundBars.style.display = "inline-flex";

    utterance.onend = function () {
      if (ind) ind.innerText = "";
      if (soundBars) soundBars.style.display = "none";
    };
    utterance.onerror = function () {
      if (ind) ind.innerText = "";
      if (soundBars) soundBars.style.display = "none";
    };

    window.speechSynthesis.speak(utterance);
  };

  window.toggleSpeechRecognition = function () {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      showGlobalAlert(t("speechUnsupported"), false);
      return;
    }

    const micBtn = $("btnMic");
    const micLabel = $("micStatusLabel");

    if (state.isRecording) {
      if (state.recognition) {
        state.recognition.stop();
      }
      return;
    }

    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    const rec = new SpeechRec();
    const targetLocale = LANG_TAGS[state.language] || "en-IN";
    rec.lang = targetLocale;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalTranscript = "";

    rec.onstart = function () {
      state.isRecording = true;
      if (micBtn) {
        micBtn.classList.add("recording");
        micBtn.setAttribute("aria-pressed", "true");
      }
      const langNames = {
        en: "English",
        hi: "हिन्दी",
        mr: "मराठी",
        gu: "ગુજરાતી",
        bn: "বাংলা"
      };
      const langName = langNames[state.language] || targetLocale;
      if (micLabel) micLabel.innerText = `${t("micListening")} (${langName})`;
    };

    rec.onresult = function (event) {
      let interimTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const item = event.results[i];
        if (item.isFinal) {
          finalTranscript += item[0].transcript;
        } else {
          interimTranscript += item[0].transcript;
        }
      }
      const rawText = (finalTranscript || interimTranscript).trim();
      const currentQ = state.questions[state.currentQuestionIndex];
      const isEmail = currentQ && (currentQ.field_name === "email_id" || (currentQ.field_name && String(currentQ.field_name).toLowerCase().includes("email")));
      const candHint = (state.answers && (state.answers.full_name || state.answers.name)) || (state.ocrContext && (state.ocrContext.candidate_name || state.ocrContext.name));
      const currentText = (isEmail && rawText) ? formatSpokenEmail(rawText, candHint) : rawText;

      const input = $("questionAnswerInput");
      if (input && currentText) {
        input.value = currentText;
      }
      if (micLabel && currentText) {
        micLabel.innerText = t("micHeard", { text: currentText });
      }
    };

    rec.onerror = function () {
      if (micLabel) micLabel.innerText = t("micErrorRetry");
    };

    rec.onend = function () {
      state.isRecording = false;
      if (micBtn) {
        micBtn.classList.remove("recording");
        micBtn.setAttribute("aria-pressed", "false");
      }
      const currentQ = state.questions[state.currentQuestionIndex];
      const isEmail = currentQ && (currentQ.field_name === "email_id" || (currentQ.field_name && String(currentQ.field_name).toLowerCase().includes("email")));
      const input = $("questionAnswerInput");
      if (isEmail && input && input.value) {
        const candHint = (state.answers && (state.answers.full_name || state.answers.name)) || (state.ocrContext && (state.ocrContext.candidate_name || state.ocrContext.name));
        input.value = formatSpokenEmail(input.value, candHint);
        if (micLabel) micLabel.innerText = t("micHeard", { text: input.value });
      }
    };

    state.recognition = rec;
    try {
      rec.start();
    } catch (err) {
      state.isRecording = false;
      if (micBtn) micBtn.classList.remove("recording");
    }
  };

  window.nextQuestion = async function () {
    const q = state.questions[state.currentQuestionIndex];
    if (!q) return;

    const input = $("questionAnswerInput");
    let answer = (input ? input.value : "").trim();

    if (!answer) {
      showGlobalAlert(t("msgAnswerRequired"), true);
      return;
    }

    const isEmail = q.field_name === "email_id" || (q.field_name && String(q.field_name).toLowerCase().includes("email"));
    if (isEmail) {
      const candHint = (state.answers && (state.answers.full_name || state.answers.name)) || (state.ocrContext && (state.ocrContext.candidate_name || state.ocrContext.name));
      answer = formatSpokenEmail(answer, candHint);
      if (input) input.value = answer;

      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(answer)) {
        showGlobalAlert(t("msgInvalidEmail"), true);
        return;
      }
    }

    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.onboarding.check_discrepancy", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Onboarding-Token": state.sessionToken
        },
        body: JSON.stringify({ field_name: q.field_name, candidate_val: answer })
      });
      const data = await res.json();

      if (data.message && data.message.has_discrepancy) {
        showDiscrepancyModal(q.field_name, data.message.document_value, answer);
        return;
      }
    } catch (e) {
      console.warn("Discrepancy check request failed", e);
    }

    state.answers[q.field_name] = answer;
    advanceQuestion();
  };

  function advanceQuestion() {
    if (state.currentQuestionIndex < state.questions.length - 1) {
      state.currentQuestionIndex++;
      renderCurrentQuestion();
      try {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (e) {
        window.scrollTo(0, 0);
      }
    } else {
      showReviewStage();
    }
  }

  window.previousQuestion = function () {
    if (state.currentQuestionIndex > 0) {
      state.currentQuestionIndex--;
      renderCurrentQuestion();
      try {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (e) {
        window.scrollTo(0, 0);
      }
    }
  };

  // ============================================================
  // DISCREPANCY RESOLUTION
  // ============================================================
  function showDiscrepancyModal(fieldName, docVal, candidateVal) {
    state._currentDiscrepancy = { fieldName, docVal, candidateVal };
    const docEl = $("discDocVal");
    const candEl = $("discCandidateVal");
    const reasonInput = $("discReasonInput");
    const modal = $("discrepancyModal");

    if (docEl) docEl.innerText = docVal;
    if (candEl) candEl.innerText = candidateVal;
    if (reasonInput) reasonInput.value = "";
    if (modal) {
      modal.style.display = "flex";
      lockBodyScroll();
    }
  }

  window.resolveDiscrepancy = function (choice) {
    const disc = state._currentDiscrepancy;
    if (!disc) return;

    const chosenVal = choice === "document" ? disc.docVal : disc.candidateVal;
    const reasonInput = $("discReasonInput");
    const reason = (reasonInput ? reasonInput.value : "").trim();

    state.answers[disc.fieldName] = chosenVal;
    state.discrepancies.push({
      field: disc.fieldName,
      document_value: disc.docVal,
      candidate_value: disc.candidateVal,
      chosen_value: chosenVal,
      reason: reason
    });

    const modal = $("discrepancyModal");
    if (modal) modal.style.display = "none";
    unlockBodyScroll();
    state._currentDiscrepancy = null;

    advanceQuestion();
  };

  // ============================================================
  // STAGE 5: REVIEW & SUBMIT
  // ============================================================
  async function showReviewStage() {
    updateStepper(5, "step5");
    showStage("stageReview");

    const container = $("reviewContainer");
    if (!container) return;

    if (!state.sessionToken) {
      showGlobalAlert(t("sessionExpired"), true);
      updateStepper(2, "step2");
      showStage("stageAuth");
      return;
    }

    container.innerHTML = `<div class="doc-progress-spinner" style="margin: 20px auto;"></div>`;

    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.onboarding.get_onboarding_context", {
        headers: { "X-Onboarding-Token": state.sessionToken }
      });
      const data = await res.json();

      if (!res.ok || !data.message) {
        const errorMsg = extractErrorMessage(data, "msgReviewLoadFail");
        container.innerHTML = `<div class="alert-banner alert-danger" style="margin: 20px 0; padding: 14px; border-radius: 8px;">⚠️ ${escapeHtml(errorMsg)}</div>`;
        return;
      }
      const ctx = data.message;

      let html = "";

      // Section 1: Verified Identity & Residence Documents
      html += `
        <div class="review-section-card">
          <div class="review-section-header">
            <h3>${t("secIdentityResidence")}</h3>
          </div>
          <div class="review-grid">
            <div class="review-row"><span class="review-lbl">${t("fieldAadhaarNumber")}:</span><strong>${escapeHtml(ctx.aadhaar_number || state.documents.Aadhaar?.doc_id || t("tagConfirmed"))}</strong></div>
            <div class="review-row"><span class="review-lbl">${t("fieldPANNumber")}:</span><strong>${escapeHtml(ctx.pan_number || state.documents.PAN?.doc_id || t("tagConfirmed"))}</strong></div>
            <div class="review-row"><span class="review-lbl">${t("titleResidenceProofCurrent")}:</span><strong>${escapeHtml(state.documents.ResidenceProofCurrent?.status || t("tagConfirmed"))}</strong></div>
            <div class="review-row"><span class="review-lbl">${t("titleResidenceProofPermanent")}:</span><strong>${escapeHtml(state.sameAsCurrentAddress ? t("chkSameAsCurrent") : (state.documents.ResidenceProofPermanent?.status || t("tagConfirmed")))}</strong></div>
          </div>
        </div>
      `;

      // Section 2: Personal Profile
      const fullName = ctx.candidate_name || ctx.full_name || state.answers.full_name || state.answers.name || t("candidateName");
      const dob = ctx.date_of_birth || state.answers.date_of_birth || t("tagNotDetected");
      const genderRaw = (ctx.gender || state.answers.gender || "").toLowerCase();
      const localizedGender = genderRaw === "male" ? t("optMale") : genderRaw === "female" ? t("optFemale") : genderRaw === "other" ? t("optOther") : (genderRaw || t("tagNotDetected"));

      html += `
        <div class="review-section-card">
          <div class="review-section-header">
            <h3>${t("personalDetails")}</h3>
          </div>
          <div class="review-grid">
            <div class="review-row"><span class="review-lbl">${t("candidateName")}:</span><strong>${escapeHtml(fullName)}</strong></div>
            <div class="review-row"><span class="review-lbl">${t("fieldDOB")}:</span><strong>${escapeHtml(dob)}</strong></div>
            <div class="review-row"><span class="review-lbl">${t("fieldGender")}:</span><strong>${escapeHtml(localizedGender)}</strong></div>
          </div>
        </div>
      `;

      // Section 3: Residence Addresses
      const currAddr = [ctx.address, ctx.city, ctx.state, ctx.zip_code].filter(Boolean).join(", ") || t("tagNotDetected");
      const permAddr = state.sameAsCurrentAddress
        ? `${currAddr} (${t("chkSameAsCurrent")})`
        : ([ctx.permanent_address, ctx.permanent_city, ctx.permanent_state, ctx.permanent_zip_code].filter(Boolean).join(", ") || t("tagNotDetected"));

      html += `
        <div class="review-section-card">
          <div class="review-section-header">
            <h3>${t("secResidenceAddress")}</h3>
          </div>
          <div class="review-grid">
            <div class="review-row"><span class="review-lbl">${t("lblCurrentAddress")}:</span><strong>${escapeHtml(currAddr)}</strong></div>
            <div class="review-row"><span class="review-lbl">${t("lblPermanentAddress")}:</span><strong>${escapeHtml(permAddr)}</strong></div>
          </div>
        </div>
      `;

      // Section 4: Contact & Questionnaire Answers
      html += `
        <div class="review-section-card">
          <div class="review-section-header">
            <h3>${t("contactInfo")}</h3>
          </div>
          <div class="review-grid">
            <div class="review-row"><span class="review-lbl">${t("mobileNumber")}:</span><strong>+91 ${escapeHtml(state.phone || ctx.phone_no || "")}</strong></div>
      `;

      for (const [k, v] of Object.entries(state.answers)) {
        if (["full_name", "date_of_birth", "gender", "address", "city", "state", "zip_code", "permanent_address", "permanent_city", "permanent_state", "permanent_zip_code", "same_as_current_address", "professional_references"].includes(k)) continue;
        const localizedLabelKey = "field_" + k;
        const localizedLabel = t(localizedLabelKey, null, k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()));
        const candHint = (state.answers && (state.answers.full_name || state.answers.name)) || (state.ocrContext && (state.ocrContext.candidate_name || state.ocrContext.name));
        const displayVal = (k === "email_id" || String(k).includes("email")) ? formatSpokenEmail(v, candHint) : v;
        html += `<div class="review-row"><span class="review-lbl">${escapeHtml(localizedLabel)}:</span><strong>${escapeHtml(displayVal)}</strong></div>`;
      }
      html += `
          </div>
        </div>
      `;

      // Section 5: Previous Employment & Educational Documents
      html += `
        <div class="review-section-card">
          <div class="review-section-header">
            <h3>${t("secPreviousEmployment", null, "Employment Documents")} &amp; ${t("secEducationAndPhotos", null, "Education & Photograph")}</h3>
          </div>
          <div class="review-grid">
            <div class="review-row"><span class="review-lbl">${t("titleAppointmentLetter")}:</span><strong>${escapeHtml(state.documents.AppointmentLetter?.status === "Uploaded" ? t("badgeUploaded") : t("badgeNotUploaded"))}</strong></div>
            <div class="review-row"><span class="review-lbl">${t("titleRelievingLetter")}:</span><strong>${escapeHtml(state.documents.RelievingLetter?.status === "Uploaded" ? t("badgeUploaded") : t("badgeNotUploaded"))}</strong></div>
            <div class="review-row"><span class="review-lbl">${t("secPaySlips")}:</span><strong>${[state.documents.PaySlip1?.status, state.documents.PaySlip2?.status, state.documents.PaySlip3?.status].filter(s => s === "Uploaded").length} / 3 ${t("badgeUploaded")}</strong></div>
            <div class="review-row"><span class="review-lbl">${t("titleEducationCert")}:</span><strong>${escapeHtml(state.documents.EducationCert?.status === "Uploaded" ? t("badgeUploaded") : t("badgeNotUploaded"))}</strong></div>
            <div class="review-row"><span class="review-lbl">${t("titlePassportPhoto1", null, "Employee Photograph")}:</span><strong>${escapeHtml(state.documents.PassportPhoto1?.status === "Uploaded" ? t("badgeUploaded") : t("badgeNotUploaded"))}</strong></div>
          </div>
        </div>
      `;

      container.innerHTML = html;
    } catch (e) {
      container.innerHTML = `<p style="color: var(--danger-color);">${escapeHtml(t("msgNetError", { error: e.message }))}</p>`;
    }
  }

  window.backFromReview = function () {
    if (state.questions && state.questions.length > 0) {
      state.currentQuestionIndex = state.questions.length - 1;
      updateStepper(4, "step4");
      showStage("stageQuestionnaire");
      renderCurrentQuestion();
    } else {
      updateStepper(3, "step3");
      showStage("stageDocuments");
      switchDocCategory("additional");
    }
  };

  window.handleFinalSubmit = async function () {
    hideGlobalAlert();
    const btn = $("btnFinalSubmit");
    btn.disabled = true;
    btn.innerText = t("btnFinalSubmitting");

    const cleanedAnswers = Object.assign({}, state.answers);
    if (cleanedAnswers.email_id) {
      const candHint = (state.answers && (state.answers.full_name || state.answers.name)) || (state.ocrContext && (state.ocrContext.candidate_name || state.ocrContext.name));
      cleanedAnswers.email_id = formatSpokenEmail(cleanedAnswers.email_id, candHint);
    }

    const payload = Object.assign({}, cleanedAnswers, {
      selected_language: state.language,
      discrepancies: state.discrepancies,
      professional_references: state.references || [],
      same_as_current_address: state.sameAsCurrentAddress ? 1 : 0
    });

    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.onboarding.submit_application", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Onboarding-Token": state.sessionToken
        },
        body: JSON.stringify({ payload: payload })
      });
      const data = await res.json();

      if (data.message && data.message.success) {
        const empId = data.message.employee_id;
        const empIdEl = $("successEmployeeId");
        if (empIdEl) empIdEl.innerText = empId;

        sessionStorage.removeItem("onb_token");
        sessionStorage.removeItem("onb_draft");
        sessionStorage.removeItem("onb_stage");

        showStage("stageSuccess");
      } else {
        const err = extractErrorMessage(data, "msgSubmissionFail");
        showGlobalAlert(err, true);
        btn.disabled = false;
        btn.innerText = t("btnFinalSubmit");
      }
    } catch (err) {
      showGlobalAlert(t("msgNetError", { error: err.message }), true);
      btn.disabled = false;
      btn.innerText = t("btnFinalSubmit");
    }
  };

  // Utility: Escape HTML
  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function checkSecureConnection() {
    const badge = document.querySelector(".portal-security-badge");
    if (!badge) return;
    const isSecure = window.location.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    if (!isSecure) {
      badge.style.display = "none";
    }
  }

  function resetDocumentCard(docType) {
    const badge = $("badge" + docType);
    if (badge) {
      badge.innerText = t("badgeNotUploaded");
      badge.className = "status-badge badge-pending";
    }
    const actions = $("actions" + docType);
    if (actions) actions.style.display = "flex";
    const progress = $("progress" + docType);
    if (progress) progress.style.display = "none";
    const results = $("results" + docType);
    if (results) results.style.display = "none";
    const fields = $("fields" + docType);
    if (fields) fields.innerHTML = "";
    const error = $("error" + docType);
    if (error) error.style.display = "none";
    const fileInput = $("fileInput" + docType);
    if (fileInput) fileInput.value = "";
    const card = $("card" + docType);
    if (card) card.classList.remove("dragover");
  }

  function clearSessionState() {
    state.sessionToken = null;
    state.draftName = null;
    state.phone = "";
    state.documents = getDefaultDocState();
    state.questions = [];
    state.currentQuestionIndex = 0;
    state.answers = {};
    state.discrepancies = [];
    state._currentDiscrepancy = null;
    state.previousStageBeforeLanguageChange = null;
    state.currentDocStepIndex = 0;
    state._lastSpokenDoc = null;
    state._lastSpokenLang = null;

    sessionStorage.removeItem("onb_token");
    sessionStorage.removeItem("onb_draft");
    sessionStorage.removeItem("onb_stage");
    sessionStorage.removeItem("onb_doc_step");

    resetDocumentCard("Aadhaar");
    resetDocumentCard("PAN");

    const phoneInput = $("phoneInput");
    if (phoneInput) phoneInput.value = "";
    const otpInput = $("otpInput");
    if (otpInput) otpInput.value = "";
    const otpCodeGroup = $("otpCodeGroup");
    if (otpCodeGroup) otpCodeGroup.style.display = "none";
    const otpPhoneGroup = $("otpPhoneGroup");
    if (otpPhoneGroup) otpPhoneGroup.style.display = "block";

    checkDocumentCompletion();
    initDragAndDrop();
  }

  // Initialize on DOM ready
  document.addEventListener("DOMContentLoaded", function () {
    checkSecureConnection();

    const savedLang = sessionStorage.getItem("onb_lang") || localStorage.getItem("onb_lang");
    if (savedLang && ["en", "mr", "hi", "gu", "bn"].includes(savedLang)) {
      state.language = savedLang;
    }
    applyTranslations(state.language);
    initSpeechSynthesis();
    setupDragAndDrop();

    const token = sessionStorage.getItem("onb_token");
    const draft = sessionStorage.getItem("onb_draft");
    const stage = sessionStorage.getItem("onb_stage");
    const docStep = sessionStorage.getItem("onb_doc_step");

    if (token) {
      state.sessionToken = token;
      state.draftName = draft;
      if (docStep !== null) {
        state.currentDocStepIndex = typeof clampDocStep === "function" ? clampDocStep(docStep) : (parseInt(docStep, 10) || 0);
      }
      if (stage && stage !== "stageLanguage" && stage !== "stageLogin") {
        showStage(stage);
        if (stage === "stageDocuments") {
          refreshDocumentState();
        }
      } else {
        updateStepper(3, "step3");
        showStage("stageDocuments");
        refreshDocumentState();
      }
    } else {
      clearSessionState();
      updateStepper(1, "step1");
      showStage("stageLanguage");
    }
  });

})();
