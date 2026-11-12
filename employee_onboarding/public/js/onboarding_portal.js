// Copyright (c) 2026, Avdhoot Hande and contributors
// For license information, please see license.txt

(function () {
  "use strict";

  // Application State
  const state = {
    language: sessionStorage.getItem("onb_lang") || localStorage.getItem("onb_lang") || "en",
    currentStep: 1,
    currentStageId: "stageLanguage",
    currentTitleKey: "step1",
    sessionToken: sessionStorage.getItem("onb_token") || null,
    draftName: sessionStorage.getItem("onb_draft") || null,
    phone: "",
    documents: {
      Aadhaar: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      PAN: { status: "pending", data: {}, failureReason: null, retryCount: 0 }
    },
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
    _currentDiscrepancy: null
  };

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
    "btnVerifyOtp": "Verify & Continue →",
    "btnVerifying": "Verifying...",
    "btnResendOtp": "Resend Code",
    "digilockerTitle": "🔒 DigiLocker Verification",
    "badgeComingSoon": "Available in Phase 2",
    "digilockerDesc": "Direct government credential verification via DigiLocker will be enabled once production API credentials are authorized. Mobile OTP is required for Phase 1.",
    "docHeading": "Identity Document Intake",
    "docSubheading": "Please upload or photograph your identity documents. Our automated OCR system will extract your details to save you from manual typing.",
    "docTipPrefix": "Tip:",
    "docTip": "Position documents flat, avoid flash glare, and ensure all corners and text are sharp and readable.",
    "titleAadhaar": "Aadhaar Card",
    "descAadhaar": "Front side showing your photo, name, date of birth, gender, and Aadhaar number.",
    "titlePAN": "Income Tax PAN Card",
    "descPAN": "Clear image showing your 10-character alphanumeric PAN number and name.",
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
    "btnReupload": "🔄 Re-upload / Retake",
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
    "statusPendingBadge": "Status: Pending HR Verification",
    "successHeading": "Application Received - Pending Review",
    "successSubheading": "Welcome to Sheetal Jewellery! Your onboarding documents and responses have been received and are currently Pending verification by HR.",
    "empIdLabel": "Application Reference:",
    "successNote": "Please retain your reference number. Our HR Operations team will review your application details, verify documents, and finalize your submission.",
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
    "dropToUpload": "Drop file to upload"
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
    "btnVerifyOtp": "पडताळणी करा आणि पुढे जा →",
    "btnVerifying": "पडताळणी चालू आहे...",
    "btnResendOtp": "कोड पुन्हा पाठवा",
    "digilockerTitle": "🔒 डिजीलॉकर पडताळणी",
    "badgeComingSoon": "टप्पा २ मध्ये उपलब्ध",
    "digilockerDesc": "डिजीलॉकरद्वारे थेट पडताळणी उत्पादन एपीआय क्रेडेंशियल अधिकृत झाल्यावर सक्षम केली जाईल. टप्पा १ साठी मोबाइल OTP आवश्यक आहे.",
    "docHeading": "ओळखपत्र कागदपत्रे अपलोड",
    "docSubheading": "कृपया तुमची ओळखपत्रे अपलोड करा किंवा फोटो घ्या. आमची स्वयंचलित OCR प्रणाली तुमचे तपशील वाचून घेईल जेणेकरून तुम्हाला टाईप करावे लागणार नाही.",
    "docTipPrefix": "टीप:",
    "docTip": "कागदपत्र सपाट ठेवा, प्रकाशाची चमक टाळा आणि सर्व कोपरे व मजकूर स्पष्ट असल्याची खात्री करा.",
    "titleAadhaar": "आधार कार्ड",
    "descAadhaar": "समोरची बाजू ज्यावर तुमचा फोटो, नाव, जन्मतारीख, लिंग आणि आधार क्रमांक दिसेल.",
    "titlePAN": "इन्कम टॅक्स पॅन कार्ड",
    "descPAN": "तुमचा १०-अंकी पॅन क्रमांक आणि नाव स्पष्ट दिसणारा फोटो.",
    "docAccepted": "स्वीकृत स्वरूप:",
    "docAcceptedFormats": "स्वीकृत स्वरूप: <strong>JPG, PNG, PDF</strong>",
    "docMaxSize": "कमाल आकार: १५ MB",
    "btnUploadFileText": "फाईल निवडा",
    "btnTakePhotoText": "फोटो घ्या",
    "ariaUploadAadhaar": "डिव्हाइसवरून आधार फाईल अपलोड करा",
    "ariaCameraAadhaar": "कॅमेऱ्याने आधार फोटो घ्या",
    "ariaUploadPAN": "डिव्हाइसवरून पॅन फाईल अपलोड करा",
    "ariaCameraPAN": "कॅमेऱ्याने पॅन फोटो घ्या",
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
    "tagOCRRead": "वाचले",
    "tagMissing": "मिळाले नाही",
    "tagUncertain": "तपासणी आवश्यक",
    "tagConfirmed": "पुष्टीकृत",
    "tagUserEdited": "दुरुस्त केलेले",
    "tagNotDetected": "[मिळाले नाही]",
    "uncertaintyWarning": "⚠️ काही तपशील पूर्णपणे वाचता आले नाहीत. कृपया खात्री करा किंवा 'माहिती दुरुस्त करा' वर क्लिक करून अपडेट करा.",
    "btnConfirmDetails": "✔ माहितीची खात्री करा",
    "btnEditValues": "✏️ माहिती दुरुस्त करा",
    "btnReupload": "🔄 पुन्हा फोटो घ्या / अपलोड करा",
    "errorTitleExtraction": "माहिती अपूर्ण वाचली गेली",
    "btnTryAgain": "पुन्हा प्रयत्न करा",
    "btnEnterManually": "मॅन्युअली प्रविष्ट करा",
    "btnContinueToQuestions": "प्रश्नावलीकडे जा →",
    "docCompletionHint": "पुढे जाण्यापूर्वी आधार आणि पॅन दोन्ही कागदपत्रांची खात्री करणे आवश्यक आहे.",
    "docCompletionReady": "✓ दोन्ही कागदपत्रांची खात्री झाली! पुढे जाण्यास सज्ज.",
    "badgeNotUploaded": "अपलोड बाकी",
    "badgeExtracted": "माहिती प्राप्त",
    "badgeNeedsReupload": "पुन्हा अपलोड करा",
    "badgeConfirmed": "उमेदवाराने पुष्टी केली",
    "badgeManuallyEntered": "मॅन्युअल नोंद",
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
    "statusPendingBadge": "स्थिती: प्रलंबित (Pending HR Review)",
    "successHeading": "अर्ज प्राप्त झाला - पडताळणी प्रलंबित",
    "successSubheading": "शीतल ज्वेलरी मध्ये आपले स्वागत आहे! आपली ऑनबोर्डिंग कागदपत्रे आणि तपशील प्राप्त झाले असून ते सध्या एचआर पडताळणीसाठी प्रलंबित आहेत.",
    "empIdLabel": "अर्ज संदर्भ क्रमांक:",
    "successNote": "कृपया तुमचा संदर्भ क्रमांक जपून ठेवा. आमची एचआर टीम आपल्या अर्जाची पडताळणी करून अंतिम मंजुरी देईल.",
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
    "dropToUpload": "अपलोड करण्यासाठी फाइल ड्रॉप करा"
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
    "btnVerifyOtp": "सत्यापित करें और आगे बढ़ें →",
    "btnVerifying": "सत्यापित हो रहा है...",
    "btnResendOtp": "कोड दोबारा भेजें",
    "digilockerTitle": "🔒 डिजिलॉकर सत्यापन",
    "badgeComingSoon": "चरण 2 में उपलब्ध",
    "digilockerDesc": "डिजिलॉकर के माध्यम से सीधा सत्यापन उत्पादन API क्रेडेंशियल अधिकृत होने पर सक्षम किया जाएगा। चरण 1 के लिए मोबाइल OTP आवश्यक है।",
    "docHeading": "पहचान दस्तावेज़ अपलोड",
    "docSubheading": "कृपया अपने पहचान दस्तावेज़ अपलोड करें या फोटो लें। हमारी स्वचालित प्रणाली आपका विवरण पढ़कर आपको टाइपिंग से बचाएगी।",
    "docTipPrefix": "सुझाव:",
    "docTip": "दस्तावेज़ को समतल रखें, चकाचौंध से बचें और सुनिश्चित करें कि सभी कोने और पाठ स्पष्ट हैं।",
    "titleAadhaar": "आधार कार्ड",
    "descAadhaar": "सामने का भाग जिस पर आपकी तस्वीर, नाम, जन्म तिथि, लिंग और आधार नंबर दिखाई दे।",
    "titlePAN": "आयकर पैन कार्ड",
    "descPAN": "10-वर्णों का अल्फ़ान्यूमेरिक पैन नंबर और नाम दर्शाने वाली स्पष्ट तस्वीर।",
    "docAccepted": "स्वीकृत प्रारूप:",
    "docAcceptedFormats": "स्वीकृत प्रारूप: <strong>JPG, PNG, PDF</strong>",
    "docMaxSize": "अधिकतम आकार: 15 MB",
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
    "btnReupload": "🔄 दोबारा अपलोड / फोटो लें",
    "errorTitleExtraction": "विवरण अधूरा रहा",
    "btnTryAgain": "पुनः प्रयास करें",
    "btnEnterManually": "मैन्युअल दर्ज करें",
    "btnContinueToQuestions": "प्रश्नोत्तरी जारी रखें →",
    "docCompletionHint": "आगे बढ़ने से पहले आधार और पैन दोनों दस्तावेज़ों की पुष्टि करना अनिवार्य है।",
    "docCompletionReady": "✓ दोनों दस्तावेज़ पुष्टीकृत हैं! आगे बढ़ने के लिए तैयार।",
    "badgeNotUploaded": "अपलोड नहीं हुआ",
    "badgeExtracted": "निकाला गया",
    "badgeNeedsReupload": "पुनः अपलोड आवश्यक",
    "badgeConfirmed": "उम्मीदवार द्वारा पुष्टीकृत",
    "badgeManuallyEntered": "मैन्युअल दर्ज",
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
    "statusPendingBadge": "स्थिति: लंबित (Pending HR Review)",
    "successHeading": "आवेदन प्राप्त हुआ - सत्यापन लंबित",
    "successSubheading": "शीतल ज्वैलरी में आपका स्वागत है! आपके ऑनबोर्डिंग दस्तावेज और विवरण प्राप्त हो गए हैं और वर्तमान में एचआर सत्यापन के लिए लंबित हैं।",
    "empIdLabel": "आवेदन संदर्भ संख्या:",
    "successNote": "कृपया अपनी संदर्भ संख्या संभाल कर रखें। हमारी एचआर टीम आपके आवेदन की समीक्षा करेगी और अंतिम रूप देगी।",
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
    "dropToUpload": "अपलोड करने के लिए फ़ाइल छोड़ें"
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
    "btnVerifyOtp": "ચકાસો અને આગળ વધો →",
    "btnVerifying": "ચકાસણી ચાલુ છે...",
    "btnResendOtp": "કોડ ફરીથી મોકલો",
    "digilockerTitle": "🔒 ડિજીલોકર વેરિફિકેશન",
    "badgeComingSoon": "તબક્કા ૨ માં ઉપલબ્ધ",
    "digilockerDesc": "ડિજીલોકર દ્વારા સીધી સરકારી ઓળખપત્ર ચકાસણી ઉત્પાદન API ઓળખપત્રો અધિકૃત થયા પછી સક્ષમ થશે. તબક્કા ૧ માટે મોબાઇલ OTP જરૂરી છે.",
    "docHeading": "ઓળખ દસ્તાવેજ અપલોડ",
    "docSubheading": "કૃપા કરીને તમારા ઓળખ દસ્તાવેજો અપલોડ કરો અથવા ફોટો લો. અમારું ઓટોમેટેડ OCR સિસ્ટમ તમારી વિગતો વાંચી લેશે જેથી તમારે મેન્યુઅલ ટાઇપિંગ ન કરવું પડે.",
    "docTipPrefix": "સૂચના:",
    "docTip": "દસ્તાવેજ સપાટ રાખો, ઝગઝગાટ ટાળો અને તમામ ખૂણાઓ અને લખાણ સ્પષ્ટ છે તેની ખાતરી કરો.",
    "titleAadhaar": "આધાર કાર્ડ",
    "descAadhaar": "આગળનો ભાગ જ્યાં તમારો ફોટો, નામ, જન્મ તારીખ, જાતિ અને આધાર નંબર દેખાય.",
    "titlePAN": "આવકવેરા પાન કાર્ડ",
    "descPAN": "તમારો ૧૦-અક્ષરનો પાન નંબર અને નામ દર્શાવતો સ્પષ્ટ ફોટો.",
    "docAccepted": "સ્વીકૃત ફોર્મેટ:",
    "docAcceptedFormats": "સ્વીકૃત ફોર્મેટ: <strong>JPG, PNG, PDF</strong>",
    "docMaxSize": "મહત્તમ કદ: ૧૫ MB",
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
    "tagOCRRead": "વાંચેલ",
    "tagMissing": "ગેરહાજર",
    "tagUncertain": "ચકાસણી જરૂરી",
    "tagConfirmed": "પુષ્ટિ થયેલ",
    "tagUserEdited": "સુધારેલ",
    "tagNotDetected": "[મળ્યું નથી]",
    "uncertaintyWarning": "⚠️ કેટલીક વિગતો સંપૂર્ણ સ્પષ્ટતાથી વાંચી શકાઈ નથી. પુષ્ટિ કરતા પહેલાં 'વિગતો સુધારો' નો ઉપયોગ કરો.",
    "btnConfirmDetails": "✔ વિગતોની પુષ્ટિ કરો",
    "btnEditValues": "✏️ વિગતો સુધારો",
    "btnReupload": "🔄 ફરીથી અપલોડ / ફોટો લો",
    "errorTitleExtraction": "અધૂરી વિગત",
    "btnTryAgain": "ફરી પ્રયાસ કરો",
    "btnEnterManually": "મેન્યુઅલી દાખલ કરો",
    "btnContinueToQuestions": "પ્રશ્નાવલી તરફ આગળ વધો →",
    "docCompletionHint": "આગળ વધતા પહેલા આધાર અને પાન બંને દસ્તાવેજોની પુષ્ટિ કરવી જરૂરી છે.",
    "docCompletionReady": "✓ બંને દસ્તાવેજોની પુષ્ટિ થઈ ગઈ છે! આગળ વધવા માટે તૈયાર.",
    "badgeNotUploaded": "બાકી",
    "badgeExtracted": "વિગતો મળી",
    "badgeNeedsReupload": "ફરી અપલોડ જરૂરી",
    "badgeConfirmed": "ઉમેદવાર દ્વારા પુષ્ટિ થયેલ",
    "badgeManuallyEntered": "મેન્યુઅલ નોંધ",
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
    "statusPendingBadge": "સ્થિતિ: પેન્ડિંગ (Pending HR Review)",
    "successHeading": "અરજી પ્રાપ્ત થઈ - ચકાસણી પેન્ડિંગ",
    "successSubheading": "શીતલ જ્વેલરીમાં આપનું સ્વાગત છે! તમારા ઓનબોર્ડિંગ દસ્તાવેજો અને વિગતો પ્રાપ્ત થઈ છે અને હાલમાં એચઆર ચકાસણી માટે પેન્ડિંગ છે.",
    "empIdLabel": "અરજી સંદર્ભ નંબર:",
    "successNote": "કૃપા કરીને તમારો સંદર્ભ નંબર સાચવી રાખો. અમારી એચઆર ટીમ તમારી અરજીની સમીક્ષા કરશે અને અંતિમ મંજૂરી આપશે.",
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
    "dropToUpload": "અપલોડ કરવા માટે ફાઇલ મૂકો"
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
    "btnVerifyOtp": "যাচাই করুন এবং এগিয়ে যান →",
    "btnVerifying": "যাচাই করা হচ্ছে...",
    "btnResendOtp": "কোড পুনরায় পাঠান",
    "digilockerTitle": "🔒 ডিজিলকার যাচাইকরণ",
    "badgeComingSoon": "পর্যায় ২-এ উপলব্ধ",
    "digilockerDesc": "ডিজিলকারের মাধ্যমে সরাসরি সরকারি শংসাপত্র যাচাইকরণ অনুমোদন পেলে সক্ষম করা হবে। পর্যায় ১-এর জন্য মোবাইল OTP আবশ্যক।",
    "docHeading": "পরিচয় নথি আপলোড",
    "docSubheading": "দয়া করে আপনার পরিচয় নথি আপলোড করুন বা ছবি তুলুন। আমাদের স্বয়ংক্রিয় OCR সিস্টেম আপনার বিবরণ সংগ্রহ করবে যাতে ম্যানুয়াল টাইপ করতে না হয়।",
    "docTipPrefix": "পরামর্শ:",
    "docTip": "নথিটি সমতল রাখুন, আলোর ঝলকানি এড়িয়ে চলুন এবং নিশ্চিত করুন যে সব কোণ ও লেখা স্পষ্ট।",
    "titleAadhaar": "আধার কার্ড",
    "descAadhaar": "সামনের অংশ যেখানে আপনার ছবি, নাম, জন্ম তারিখ, লিঙ্গ এবং আধার নম্বর দেখা যায়।",
    "titlePAN": "আয়কর প্যান কার্ড",
    "descPAN": "আপনার ১০-সংখ্যার প্যান নম্বর এবং নাম স্পষ্টভাবে দেখা যায় এমন ছবি।",
    "docAccepted": "অনুমোদিত ফরম্যাট:",
    "docAcceptedFormats": "অনুমোদিত ফরম্যাট: <strong>JPG, PNG, PDF</strong>",
    "docMaxSize": "সর্বোচ্চ আকার: ১৫ MB",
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
    "tagOCRRead": "পঠিত",
    "tagMissing": "অনুপস্থিত",
    "tagUncertain": "পর্যালোচনা প্রয়োজন",
    "tagConfirmed": "নিশ্চিতকৃত",
    "tagUserEdited": "সংশোধিত",
    "tagNotDetected": "[পাওয়া যায়নি]",
    "uncertaintyWarning": "⚠️ কিছু তথ্য সম্পূর্ণ স্পষ্টতায় সনাক্ত করা যায়নি। নিশ্চিত করার আগে দয়া করে 'তথ্য সংশোধন করুন' ব্যবহার করুন।",
    "btnConfirmDetails": "✔ বিবরণের নিশ্চিতকরণ করুন",
    "btnEditValues": "✏️ মান সংশোধন করুন",
    "btnReupload": "🔄 পুনরায় আপলোড / ছবি তুলুন",
    "errorTitleExtraction": "তথ্য অপূর্ণ রয়েছে",
    "btnTryAgain": "আবার চেষ্টা করুন",
    "btnEnterManually": "ম্যানুয়াল লিখুন",
    "btnContinueToQuestions": "প্রশ্নাবলীতে যান →",
    "docCompletionHint": "এগিয়ে যাওয়ার আগে আধার এবং প্যান উভয় নথির নিশ্চিতকরণ প্রয়োজন।",
    "docCompletionReady": "✓ উভয় নথি নিশ্চিত করা হয়েছে! এগিয়ে যেতে প্রস্তুত।",
    "badgeNotUploaded": "আপলোড বাকি",
    "badgeExtracted": "তথ্য প্রাপ্ত",
    "badgeNeedsReupload": "পুনরায় আপলোড প্রয়োজন",
    "badgeConfirmed": "প্রার্থী দ্বারা নিশ্চিতকৃত",
    "badgeManuallyEntered": "ম্যানুয়াল এন্ট্রি",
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
    "statusPendingBadge": "স্থিতি: অপেক্ষমান (Pending HR Review)",
    "successHeading": "আবেদন গৃহীত হয়েছে - পর্যালোচনা অপেক্ষমান",
    "successSubheading": "শীতল জুয়েলারিতে স্বাগতম! আপনার অনবোর্ডিং নথি এবং বিবরণ প্রাপ্ত হয়েছে এবং বর্তমানে এইচআর পর্যালোচনার জন্য অপেক্ষমান।",
    "empIdLabel": "আবেদন রেফারেন্স নম্বর:",
    "successNote": "দয়া করে আপনার রেফারেন্স নম্বর সংরক্ষণ করুন। আমাদের এইচআর টিম আপনার আবেদন পর্যালোচনা করে চূড়ান্ত করবে।",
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
    "dropToUpload": "আপলোড করতে ফাইল ড্রপ করুন"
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
          processDocumentFile(docType, file);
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
    const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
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
      const parts = data.exception.split(":");
      msg = parts.length > 1 ? parts.slice(1).join(":").trim() : data.exception;
    }
    if (!msg && data.error) msg = data.error;

    if (!msg) return t(fallbackKey, null, fallbackKey);

    // Map known backend error strings to localized translations
    if (msg.includes("valid 10-digit Indian mobile number")) return t("msgValidPhone");
    if (msg.includes("Too many attempts") || msg.includes("wait 15 minutes")) return t("msgRateLimitWait");
    if (msg.includes("Account temporarily locked") || msg.includes("temporarily locked")) return t("msgAccountLocked");
    if (msg.includes("OTP has expired") || msg.includes("not requested")) return t("sessionExpired");
    if (msg.includes("Invalid verification code") || msg.includes("Invalid OTP")) return t("msgInvalidOtp");
    if (msg.includes("Maximum verification attempts exceeded")) return t("msgAccountLocked");
    if (msg.includes("Missing authentication token") || msg.includes("Invalid or expired onboarding session")) return t("sessionExpired");
    if (msg.includes("File exceeds") || msg.includes("15 MB limit")) return t("fileTooLarge");
    if (msg.includes("Unsupported file format")) return t("invalidFileType");
    if (msg.includes("Please enter Aadhaar number")) return t("msgEnterAadhaar");
    if (msg.includes("Invalid PAN number format")) return t("msgEnterValidPAN");

    return msg;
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

  function showGlobalAlert(message, isError) {
    const box = $("globalAlert");
    const text = $("globalAlertText");
    const icon = $("globalAlertIcon");
    if (!box || !text) return;
    text.innerText = message;
    icon.innerText = isError ? "⚠️" : "ℹ️";
    box.className = "alert-banner " + (isError ? "alert-danger" : "alert-info");
    box.style.display = "flex";
  }

  window.hideGlobalAlert = function () {
    const box = $("globalAlert");
    if (box) box.style.display = "none";
  };

  function showStage(stageId) {
    state.currentStageId = stageId;
    sessionStorage.setItem("onb_stage", stageId);
    document.querySelectorAll(".stage-card").forEach(el => el.classList.remove("active"));
    const target = $(stageId);
    if (target) target.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });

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
        el.textContent = t(key);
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
    ["Aadhaar", "PAN"].forEach(docType => {
      const docState = state.documents[docType];
      if (docState && docState.data && Object.keys(docState.data).length > 0) {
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
        const confirmActions = $("confirmActions" + docType);
        if (confirmActions) {
          confirmActions.innerHTML = `
            <div class="confirmed-check-row">
              <span class="confirmed-check-icon">&check;</span>
              <span>${t("detailsConfirmedCandidate")}</span>
              <button type="button" class="btn-link-sm" onclick="retryDocument('${docType}')">${t("btnChange")}</button>
            </div>
          `;
        }
      }
    });

    checkDocumentCompletion();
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
        state.documents.Aadhaar = { status: "pending", data: {}, failureReason: null, retryCount: 0 };
        state.documents.PAN = { status: "pending", data: {}, failureReason: null, retryCount: 0 };
        checkDocumentCompletion();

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

    processDocumentFile(docType, file);
  };

  let uploadQueuePromise = Promise.resolve();

  async function processDocumentFile(docType, fileOrBlob, isBlobFilename = "capture.jpg") {
    hideGlobalAlert();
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

    const formData = new FormData();
    formData.append("file", uploadFile, uploadFile.name || isBlobFilename);
    formData.append("doc_type", docType);

    const doUpload = async () => {
      try {
        const res = await apiFetch("/api/method/employee_onboarding.api.ocr.upload_and_process_document", {
          method: "POST",
          headers: { "X-Onboarding-Token": state.sessionToken },
          body: formData
        });
        const data = await res.json();
        const msg = data.message;

        if (progressEl) progressEl.style.display = "none";

        if (msg && msg.success) {
          state.documents[docType].status = msg.extraction_status;
          state.documents[docType].data = msg.extracted_data || {};
          state.documents[docType].doc_id = msg.doc_id;
          state.documents[docType].failureReason = msg.failure_reason;
          state.documents[docType].retryCount = msg.retry_count || 1;

          if (msg.extraction_status === "Extracted") {
            renderExtractedResults(docType, msg.extracted_data);
            if (badge) {
              badge.innerText = t("badgeExtracted");
              badge.className = "status-badge badge-extracted";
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
        renderExtractionFailure(docType, t("msgNetError", { error: err.message }), {});
      } finally {
        checkDocumentCompletion();
      }
    };

    uploadQueuePromise = uploadQueuePromise.then(doUpload).catch(doUpload);
    return uploadQueuePromise;
  }

  function renderExtractedResults(docType, data) {
    const resultsEl = $("results" + docType);
    const fieldsEl = $("fields" + docType);
    if (!resultsEl || !fieldsEl) return;

    let html = "";
    const meta = data.fields_meta || {};
    if (docType === "Aadhaar") {
      html += createFieldItem(t("fieldAadhaarNumber"), data.aadhaar_masked || "[Masked]", meta.aadhaar_masked);
      html += createFieldItem(t("fieldName"), data.name || t("tagNotDetected"), meta.name);
      html += createFieldItem(t("fieldDOB"), data.dob || t("tagNotDetected"), meta.dob);
      const genderRaw = (data.gender || "").toLowerCase();
      const localizedGender = genderRaw === "male" ? t("optMale") : genderRaw === "female" ? t("optFemale") : genderRaw === "other" ? t("optOther") : (data.gender || t("tagNotDetected"));
      html += createFieldItem(t("fieldGender"), localizedGender, meta.gender);
    } else {
      html += createFieldItem(t("fieldPANNumber"), data.pan_id || t("tagNotDetected"), meta.pan_id);
      html += createFieldItem(t("fieldName"), data.name || t("tagNotDetected"), meta.name);
      html += createFieldItem(t("fieldDOB"), data.dob || t("tagNotDetected"), meta.dob);
      if (data.father_name) {
        html += createFieldItem(t("fieldFatherName"), data.father_name, meta.father_name);
      }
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
  }

  function createFieldItem(label, value, fieldMeta) {
    const isMissing = !value || value === t("tagNotDetected") || value.includes("[Not Detected]") || value.includes("[मिळाले नाही]") || value.includes("[प्राप्त नहीं हुआ]") || value.includes("[મળ્યું નથી]") || value.includes("[পাওয়া যায়নি]");
    const isUncertain = fieldMeta && (fieldMeta.status === "uncertain" || fieldMeta.status === "missing");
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

    return `
      <div class="extracted-field-row" style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
        <span class="extracted-field-label" style="font-size: 13px; color: #64748b; font-weight: 500;">${escapeHtml(label)}</span>
        <div style="display: flex; align-items: center; gap: 8px;">
          <span class="${cssClass}" style="font-weight: 600; font-size: 14px;">${escapeHtml(value)}</span>
          ${statusBadge}
        </div>
      </div>
    `;
  }

  function renderExtractionFailure(docType, reason, partialData) {
    const errorEl = $("error" + docType);
    const errorMsg = $("errorMsg" + docType);
    const actions = $("actions" + docType);

    if (errorEl && errorMsg) {
      errorMsg.innerText = reason || t("msgDocBlurry");
      errorEl.style.display = "flex";
    }
    if (actions) actions.style.display = "flex";
  }

  window.retryDocument = function (docType) {
    const resultsEl = $("results" + docType);
    const errorEl = $("error" + docType);
    const actions = $("actions" + docType);
    const badge = $("badge" + docType);

    if (resultsEl) resultsEl.style.display = "none";
    if (errorEl) errorEl.style.display = "none";
    if (actions) actions.style.display = "flex";
    if (badge) {
      badge.innerText = t("badgeNotUploaded");
      badge.className = "status-badge badge-pending";
    }

    state.documents[docType].status = "pending";
    state.documents[docType].data = {};
    checkDocumentCompletion();
  };

  window.confirmDocument = async function (docType) {
    hideGlobalAlert();
    const docData = state.documents[docType]?.data;
    if (!docData) {
      showGlobalAlert(t("msgNoDocData"), true);
      return;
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

    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.ocr.confirm_document_fields", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Onboarding-Token": state.sessionToken
        },
        body: JSON.stringify({
          doc_type: docType,
          confirmed_data: docData
        })
      });
      const data = await res.json();

      if (res.ok && data.message && data.message.success) {
        state.documents[docType].status = "User Confirmed";
        const badge = $("badge" + docType);
        if (badge) {
          badge.innerText = t("badgeConfirmed");
          badge.className = "status-badge badge-confirmed";
        }

        if (confirmActions) {
          confirmActions.innerHTML = `
            <div class="confirmed-check-row">
              <span class="confirmed-check-icon">&check;</span>
              <span>${t("detailsConfirmedCandidate")}</span>
              <button type="button" class="btn-link-sm" onclick="retryDocument('${docType}')">${t("btnChange")}</button>
            </div>
          `;
        }
        checkDocumentCompletion();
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
    const aadhaarStatus = state.documents.Aadhaar.status;
    const panStatus = state.documents.PAN.status;

    const aadhaarOk = ["User Confirmed", "Manually Entered"].includes(aadhaarStatus);
    const panOk = ["User Confirmed", "Manually Entered"].includes(panStatus);

    const btn = $("btnContinueToQuestions");
    const hint = $("docCompletionHint");

    if (btn) btn.disabled = !(aadhaarOk && panOk);
    if (hint) {
      if (aadhaarOk && panOk) {
        hint.innerText = t("docCompletionReady");
        hint.style.color = "var(--success-color)";
      } else {
        hint.innerText = t("docCompletionHint");
        hint.style.color = "var(--text-muted)";
      }
    }
  }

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

        data.message.documents.forEach(d => {
          const type = (d.type || "").toUpperCase() === "AADHAAR" ? "Aadhaar" : "PAN";
          state.documents[type].status = d.extraction_status;
          state.documents[type].data = d.extracted_data || {};
          state.documents[type].doc_id = d.doc_id;

          if (d.extraction_status === "User Confirmed" || d.extraction_status === "Manually Entered") {
            const badge = $("badge" + type);
            if (badge) {
              badge.innerText = d.extraction_status === "User Confirmed" ? t("badgeConfirmed") : t("badgeManuallyEntered");
              badge.className = "status-badge badge-confirmed";
            }
            renderExtractedResults(type, d.extracted_data || {});
            const confirmActions = $("confirmActions" + type);
            if (confirmActions) {
              confirmActions.innerHTML = `
                <div class="confirmed-check-row">
                  <span class="confirmed-check-icon">&check;</span>
                  <span>${t("detailsConfirmedCandidate")}</span>
                  <button type="button" class="btn-link-sm" onclick="retryDocument('${type}')">${t("btnChange")}</button>
                </div>
              `;
            }
          } else if (d.extraction_status === "Extracted") {
            renderExtractedResults(type, d.extracted_data || {});
            const badge = $("badge" + type);
            if (badge) {
              badge.innerText = t("badgeExtracted");
              badge.className = "status-badge badge-extracted";
            }
          }
        });
        checkDocumentCompletion();
        updateStepper(3, "step3");
        showStage("stageDocuments");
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
          torchBtn.innerText = "⚡ Torch On";
        } else {
          torchBtn.classList.remove("active");
          torchBtn.innerText = "⚡ Torch";
        }
      }
    } catch (e) {
      console.warn("Torch toggle error:", e);
    }
  };

  window.openCameraModal = async function (docType) {
    state.activeCameraDoc = docType;
    state.cameraZoom = 1;
    state.torchOn = false;
    state.hasHardwareZoom = false;

    const modal = $("cameraModal");
    const video = $("cameraVideo");
    const title = $("cameraModalTitle");
    const errorBox = $("cameraErrorBox");
    const viewport = $("cameraViewport");
    const snapshotContainer = $("cameraSnapshotContainer");
    const liveControls = $("cameraLiveControls");
    const reviewControls = $("cameraReviewControls");
    const torchBtn = $("btnTorch");
    const btn1 = $("btnZoom1x");
    const btn2 = $("btnZoom2x");

    if (btn1 && btn2) {
      btn1.classList.add("active");
      btn2.classList.remove("active");
    }
    if (torchBtn) {
      torchBtn.classList.remove("active");
      torchBtn.innerText = "⚡ Torch";
      torchBtn.style.display = "none";
    }

    const localizedDocType = docType === "Aadhaar" ? t("titleAadhaar") : t("titlePAN");
    if (title) title.innerText = t("takePhotoTitle", { docType: localizedDocType });

    if (errorBox) errorBox.style.display = "none";
    if (viewport) viewport.style.display = "block";
    if (snapshotContainer) snapshotContainer.style.display = "none";
    if (liveControls) liveControls.style.display = "flex";
    if (reviewControls) reviewControls.style.display = "none";
    if (modal) modal.style.display = "flex";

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
    const modal = $("cameraModal");
    if (modal) modal.style.display = "none";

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

    if (targetBox && viewport) {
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
    window.closeCameraModal();
    processDocumentFile(docType, blob, `${docType.toLowerCase()}_camera.jpg`);
  };

  // ============================================================
  // MANUAL CORRECTION MODAL
  // ============================================================
  window.openManualCorrection = function (docType) {
    state.activeEditDoc = docType;
    const modal = $("manualEditModal");
    const title = $("manualModalTitle");
    const container = $("manualFormFields");
    const existing = state.documents[docType].data || {};

    const localizedDocType = docType === "Aadhaar" ? t("titleAadhaar") : t("titlePAN");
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
    } else {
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
    }

    if (container) container.innerHTML = html;
    if (modal) modal.style.display = "flex";
  };

  window.closeManualModal = function () {
    const modal = $("manualEditModal");
    if (modal) modal.style.display = "none";
    state.activeEditDoc = null;
  };

  window.saveManualCorrection = async function () {
    const docType = state.activeEditDoc;
    if (!docType) return;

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
    } else {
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
    }

    try {
      const res = await apiFetch("/api/method/employee_onboarding.api.onboarding.submit_manual_document", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Onboarding-Token": state.sessionToken
        },
        body: JSON.stringify({
          doc_type: docType,
          manual_fields: payload
        })
      });
      const data = await res.json();

      if (data.message && data.message.success) {
        state.documents[docType].status = "Manually Entered";
        state.documents[docType].data = payload;
        window.closeManualModal();

        const badge = $("badge" + docType);
        if (badge) {
          badge.innerText = t("badgeManuallyEntered");
          badge.className = "status-badge badge-confirmed";
        }
        renderExtractedResults(docType, payload);

        const confirmActions = $("confirmActions" + docType);
        if (confirmActions) {
          confirmActions.innerHTML = `
            <div class="confirmed-check-row">
              <span class="confirmed-check-icon">&check;</span>
              <span>${t("detailsConfirmedCandidate")}</span>
              <button type="button" class="btn-link-sm" onclick="retryDocument('${docType}')">${t("btnChange")}</button>
            </div>
          `;
        }
        checkDocumentCompletion();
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
  window.proceedToQuestions = async function () {
    hideGlobalAlert();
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
  };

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
    if (btnPrev) btnPrev.style.visibility = state.currentQuestionIndex === 0 ? "hidden" : "visible";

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
    } else {
      showReviewStage();
    }
  }

  window.previousQuestion = function () {
    if (state.currentQuestionIndex > 0) {
      state.currentQuestionIndex--;
      renderCurrentQuestion();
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
    if (modal) modal.style.display = "flex";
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

      // Section 1: Identity Documents
      html += `
        <div class="review-section-card">
          <div class="review-section-header">
            <h3>${t("secIdentityDocs")}</h3>
            <button type="button" class="btn-link-sm" onclick="showStage('stageDocuments')">${t("btnEdit")}</button>
          </div>
          <div class="review-grid">
            <div class="review-row"><span class="review-lbl">${t("fieldAadhaarNumber")}:</span><strong>${escapeHtml(ctx.aadhaar_number || state.documents.Aadhaar.doc_id || t("tagConfirmed"))}</strong></div>
            <div class="review-row"><span class="review-lbl">${t("fieldPANNumber")}:</span><strong>${escapeHtml(ctx.pan_number || state.documents.PAN.doc_id || t("tagConfirmed"))}</strong></div>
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

      // Section 3: Contact & Questionnaire Answers
      html += `
        <div class="review-section-card">
          <div class="review-section-header">
            <h3>${t("contactInfo")}</h3>
          </div>
          <div class="review-grid">
            <div class="review-row"><span class="review-lbl">${t("mobileNumber")}:</span><strong>+91 ${escapeHtml(state.phone || ctx.phone_no || "")}</strong></div>
      `;

      for (const [k, v] of Object.entries(state.answers)) {
        if (["full_name", "date_of_birth", "gender"].includes(k)) continue;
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

      container.innerHTML = html;
    } catch (e) {
      container.innerHTML = `<p style="color: var(--danger-color);">${escapeHtml(t("msgNetError", { error: e.message }))}</p>`;
    }
  }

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
      discrepancies: state.discrepancies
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
    state.documents = {
      Aadhaar: { status: "pending", data: {}, failureReason: null, retryCount: 0 },
      PAN: { status: "pending", data: {}, failureReason: null, retryCount: 0 }
    };
    state.questions = [];
    state.currentQuestionIndex = 0;
    state.answers = {};
    state.discrepancies = [];
    state._currentDiscrepancy = null;
    state.previousStageBeforeLanguageChange = null;

    sessionStorage.removeItem("onb_token");
    sessionStorage.removeItem("onb_draft");
    sessionStorage.removeItem("onb_stage");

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
  }

  // Initialize on DOM ready
  document.addEventListener("DOMContentLoaded", function () {
    checkSecureConnection();
    // Flush cached tokens & previous OCR document states on initial load or reload
    clearSessionState();

    const savedLang = sessionStorage.getItem("onb_lang") || localStorage.getItem("onb_lang");
    if (savedLang && ["en", "mr", "hi", "gu", "bn"].includes(savedLang)) {
      state.language = savedLang;
    }
    applyTranslations(state.language);
    initSpeechSynthesis();
    setupDragAndDrop();

    updateStepper(1, "step1");
    showStage("stageLanguage");
  });

})();
