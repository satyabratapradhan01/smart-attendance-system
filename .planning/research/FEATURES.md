# Feature Research

**Domain:** University / Classroom QR-Based Smart Attendance System
**Researched:** 2026-12-25
**Confidence:** HIGH

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist in any classroom QR attendance tool. Missing any of these causes classroom disruption, failed adoption, or broken data integrity.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| **Health-Check & Dev Connectivity Baseline** | Operational prerequisite: backend must listen reliably and frontend must reach `/api/*` without CORS/proxy friction before any feature works | LOW | Restore `backend/src/server.ts` (`import "dotenv/config"` before `app`), bind port `5000`, and wire Vite `/api` proxy to `GET /api/health` |
| **Email/Password Auth & RBAC (Teacher/Admin vs Student)** | Teachers must exclusively control courses/sessions/exports while students can only enroll and scan for themselves | MEDIUM | `bcryptjs` hashing + `jsonwebtoken` in HTTP-only cookies via `cookie-parser`; Zod validation + `express-rate-limit` on `/auth/*` |
| **Course Management & Join-Code Self-Enrollment** | Teachers need quick roster setup without manual CSV/SIS imports; students expect a 10-second self-join flow on day one | LOW | Teacher creates course and gets a shareable join code (with ability to regenerate/disable); student enters code to enroll uniquely (`{ courseId, studentId }`) |
| **Attendance Session Lifecycle (Open / Close / Auto-Expire)** | Teachers need explicit control over when check-in starts and ends so late or off-hour scans are blocked | LOW | Session scoped to a course with `OPEN` / `CLOSED` state, timestamps, and optional label (e.g., "Week 3 Lecture") |
| **Dynamic Rotating Time-Limited QR Codes** | Static QR codes are immediately defeated by taking a photo and sharing it in class group chats; dynamic rotation is the baseline expectation for modern QR attendance | MEDIUM | Server issues cryptographically signed/random short-lived token rotating every 10–15s, pushed to the teacher screen via Socket.IO (or deterministic short-window verification) with a brief previous-token grace overlap (e.g., 3–5s) so scans mid-rotation succeed |
| **In-Browser QR Code Scanner & Verification Feedback** | Students expect to scan directly from their mobile browser without installing a native app, and immediately know if their check-in succeeded | MEDIUM | Browser camera QR scanner (requires HTTPS in production or `localhost` in dev), explicit camera-permission prompt/recovery instructions, and clear status states (`Present`, `Already Marked`, `Token Expired`, `Not Enrolled`, `Session Closed`) |
| **Single-Scan-Per-Session Deduplication** | Prevents accidental double-taps and stops one student from re-scanning or spamming records for the same session | LOW | Enforce unique MongoDB compound index on `{ sessionId, studentId }` plus server-side enrollment check before insert |
| **Real-Time Teacher Live Feed & Headcount** | Teachers projecting a QR code in a lecture hall need immediate visual confirmation that check-ins are flowing (`42 / 60 present`) | MEDIUM | Socket.IO room scoped per `sessionId` (authorized to course teacher/admin) broadcasting live student check-in events and live present count |
| **Manual Attendance Override** | Camera failures, dead phone batteries, or excused absences happen in every class; without manual override, instructors cannot fix edge cases | LOW | Teacher/Admin can toggle or set a student's status (`Present` / `Absent` / `Excused`) on any session with an optional note/audit timestamp |
| **Attendance History & Summary Stats** | Students verify their attendance record to avoid grade surprises; teachers review per-session and per-course attendance rates | LOW | Student view: enrolled courses, session-by-session status, overall percentage. Teacher view: session counts, per-student totals and attendance % |
| **CSV Export** | Instructors must move attendance records into Excel, university portals, or LMS gradebooks | LOW | One-click CSV export per session and per course (student matrix), properly escaped and sanitized against spreadsheet formula injection |

### Differentiators (Competitive Advantage)

Features that elevate classroom reliability and align directly with the core value of tamper-resistant, friction-free live check-ins without adding heavy external dependencies.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Projector-Optimized Fullscreen Mode + Rotation Progress Ring** | Solves lecture-hall glare and back-row readability issues while reassuring students when a token is about to refresh | LOW | Full-viewport pure black-on-white QR canvas, large session header, live present counter, and visual countdown bar/ring synchronized with token TTL |
| **Rotating Alphanumeric Fallback Code (Optional Toggle)** | Prevents classroom bottlenecks when 1–2 students have broken cameras or blocked browser permissions, while preserving anti-screenshot protection | LOW | Teacher-toggleable 6-character code displayed beside the QR that rotates on the exact same short window and validates against the same server-side token store |
| **Grace-Period / Late Status Tagging** | Balances strict anti-proxy windows with real-world transit delays instead of forcing binary Present/Absent friction | LOW | Optional per-session `lateAfterMinutes` threshold automatically tagging check-ins after the grace window as `Late` rather than rejecting or marking `Present` |
| **Live "Present vs. Not Yet Checked In" Split Roster** | Lets teachers spot missing students or confirm a specific student's scan in seconds without waiting for the session to close | LOW | Combine enrolled course roster with live Socket.IO check-in set so teachers see both incoming check-ins and remaining unchecked students |
| **At-Risk / Low-Attendance Threshold Flags** | Surfaces chronically absent students early for instructor intervention, matching commercial tools like Qwickly/ClassGini | LOW | Configurable or default threshold (e.g., `< 75%` or `< 80%`) highlighting students in the course summary view and CSV summary |
| **Previous-Token Overlap Grace Window** | Eliminates the #1 UX complaint with rotating QR codes: scanning at second 14.9 and hitting "Expired" while the network request is in flight | LOW | Server accepts current active token *and* the immediately preceding token for a 3–5 second overlap window, preventing false rejections without enabling off-campus screenshot sharing |

### Anti-Features (Commonly Requested, Often Problematic)

Features that sound appealing on paper but introduce severe reliability, privacy, complexity, or scope issues—and are deliberately excluded from v1.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| **Browser Geolocation / Campus Geofencing** | Seems like an easy way to prove physical classroom presence | Explicitly **Out of Scope** in `PROJECT.md`. Indoor GPS inside multi-story buildings suffers 20–100m drift and vertical blindness, triggers OS/browser permission failures, and is trivially bypassed via browser dev tools or mock-GPS apps | Combine short-lived rotating QR tokens (10–15s) with enrollment verification and single-scan deduplication |
| **Device / IP Fingerprinting & Hardware Binding** | Intended to stop one student from logging into a friend's account on the same phone | Explicitly **Out of Scope** in `PROJECT.md`. Browsers cannot access IMEI/hardware IDs; campus Wi-Fi NAT places hundreds of students behind the same public IP; browser privacy protections constantly rotate fingerprints and lock out legitimate students | Strict HTTP-only JWT cookie auth, rate-limiting on `/auth` and `/scan`, and visible live teacher headcount (`scans == heads in room`) |
| **Google OAuth / Institutional SAML SSO** | Perceived as convenient one-click login | Explicitly **Out of Scope** in `PROJECT.md`. Adds OAuth app verification, callback URL fragility across local/prod environments, and delays core attendance features | Clean email/password registration & login with `bcryptjs` and HTTP-only JWT cookies (`.env` placeholders kept unused for future v2) |
| **Biometric / Facial Recognition Liveness** | Marketed as maximum anti-proxy security | High privacy/FERPA/GDPR compliance burden, heavy ML dependencies, high false-rejection rate in dim lecture halls, and slow check-in throughput | Rotating QR + live teacher headcount + optional rotating short code |
| **Bluetooth (BLE) Beacons or Ultrasonic Proximity** | Used by native-app competitors like Top Hat and Attendance Radar | Web Bluetooth is unsupported on iOS Safari and requires physical classroom beacon hardware + native mobile apps | Browser-native QR scanning works cross-platform on iOS and Android with zero hardware |
| **Paid Third-Party SaaS (SMS alerts, external auth/DB/push)** | Automated parent/student absence SMS or cloud analytics | Explicitly **Out of Scope** in `PROJECT.md` (self-contained MongoDB + Express + Socket.IO stack only) | In-app student attendance history & teacher summary dashboard |
| **Static / Permanent Course QR Codes** | Simpler to implement and print on syllabus PDFs | Defeats the Core Value in `PROJECT.md`: one student can photograph the code and share it via WhatsApp/Discord to absent peers | Time-limited rotating QR tokens bound to an active session |
| **Full LMS Gradebook Sync (Canvas / Blackboard LTI)** | Automated grade passback to institutional LMS | Requires institutional admin LTI keys, OAuth handshakes, and vendor-specific schemas | Clean, formula-safe CSV export compatible with Excel and LMS CSV imports |

## Feature Dependencies

```
[Health-Check & Express/Vite Proxy Baseline]
    └──requires──> (All API & Frontend Features)

[Email/Password Auth & RBAC (Teacher/Admin, Student)]
    └──requires──> [Health-Check & Express/Vite Proxy Baseline]

[Course Management & Join-Code Enrollment]
    └──requires──> [Email/Password Auth & RBAC]

[Attendance Session Lifecycle (Open/Close)]
    └──requires──> [Course Management & Join-Code Enrollment]

[Dynamic Rotating QR Generation]
    └──requires──> [Attendance Session Lifecycle]

[Student In-Browser QR Scan & Deduplication]
    └──requires──> [Dynamic Rotating QR Generation]
    └──requires──> [Course Management & Join-Code Enrollment] (enrollment check)

[Real-Time Teacher Live Feed (Socket.IO)]
    └──requires──> [Attendance Session Lifecycle]
    └──enhances──> [Student In-Browser QR Scan & Deduplication]

[Manual Attendance Override]
    └──requires──> [Attendance Session Lifecycle]
    └──enhances──> [Student In-Browser QR Scan & Deduplication] (fallback when scan fails)

[Attendance History, Summary Stats & CSV Export]
    └──requires──> [Student In-Browser QR Scan & Deduplication]
    └──requires──> [Manual Attendance Override]

[Projector Fullscreen Mode + Progress Ring] ──enhances──> [Dynamic Rotating QR Generation]
[Rotating Fallback Short Code] ──enhances──> [Student In-Browser QR Scan & Deduplication]
[Grace-Period / Late Status Tagging] ──enhances──> [Attendance Session Lifecycle]
[Geolocation / Fingerprinting / OAuth] ──conflicts──> [v1 Scope & Cross-Device Reliability]
```

### Dependency Notes

- **Auth & RBAC gates everything:** Join codes, session opening, live Socket.IO room authorization, scan attribution, and CSV exports all depend on verified `userId` and `role` from HTTP-only JWT cookies.
- **Course enrollment gates scanning:** A student scan must verify not only that the rotating QR token is valid, but also that the authenticated `studentId` is actively enrolled in `session.courseId`—otherwise any authenticated user on campus could scan a leaked/walk-by code.
- **Manual Override enhances Scanning:** Treating manual override as a first-class status entry alongside QR scans ensures `History`, `Stats`, and `CSV Export` reflect one unified `AttendanceRecord` model (`QR` vs `MANUAL` source).
- **Socket.IO enhances both QR Projection and Live Feed:** The same authenticated Socket.IO session room can drive teacher QR token rotation updates (or keep the server/client rotation clock in sync) and stream student check-in events to the teacher dashboard.

## MVP Definition

### Launch With (v1)

Minimum viable product required to deliver the Core Value in `PROJECT.md`:

- [ ] **Health-Check & Dev Proxy Baseline** — `backend/src/server.ts` listening on port `5000` with eager `dotenv/config` and Vite `/api` proxy connected to `GET /api/health`
- [ ] **Email/Password Auth & RBAC** — Register/login/logout/me endpoints with `bcryptjs`, HTTP-only JWT cookies, Zod validation, rate limiting, and `teacher`/`admin`/`student` role enforcement
- [ ] **Course & Join-Code Enrollment** — Teachers create courses with generated join codes (and regenerate option); students self-enroll via join code; teachers view course roster
- [ ] **Attendance Session & Rotating QR Engine** — Teachers open/close live attendance sessions; server issues and rotates time-limited tokens (10–15s TTL + short overlap window); fullscreen projector-friendly QR view with countdown indicator
- [ ] **In-Browser Student QR Scanner & Check-In** — Mobile-friendly camera QR scanner with permission error guidance, enrollment verification, token expiry check, and `{ sessionId, studentId }` unique deduplication
- [ ] **Real-Time Teacher Live Feed & Manual Override** — Socket.IO live check-in stream + headcount on the active session page, plus manual Present/Absent/Excused toggle for edge cases
- [ ] **Attendance History, Summary Stats & CSV Export** — Student attendance log & % per course; teacher per-session and per-course stats; one-click CSV download

### Add After Validation (v1.x)

High-leverage polish features to add once the v1 core loop is verified in real sessions:

- [ ] **Rotating Alphanumeric Fallback Short Code** — Triggered if students hit camera hardware/permission issues in lecture halls
- [ ] **Configurable Grace Period (`Late` Status)** — Triggered if instructors want automatic `Present` vs `Late` differentiation
- [ ] **At-Risk Attendance Threshold Alerts** — Triggered when teachers manage larger courses (>50 students) and need quick flagging of <75% attendance
- [ ] **Course Archiving & Join-Code Locking** — Triggered after add/drop period closes so uninvited users cannot join mid-semester

### Future Consideration (v2+)

Features to defer unless project constraints and scope explicitly expand:

- [ ] **Google OAuth / Institutional SSO** — Explicitly deferred in `PROJECT.md` (`.env` placeholders kept unused)
- [ ] **LMS Integrations (Canvas / Blackboard / Moodle CSV or LTI)** — Useful only when deploying institution-wide
- [ ] **Multi-Session Analytics & Scheduled Recurring Sessions** — Useful for semester-long departmental rollouts

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Health-Check & Vite Proxy Baseline | HIGH | LOW | P1 |
| Email/Password JWT Cookie Auth + RBAC | HIGH | MEDIUM | P1 |
| Course Creation & Join-Code Self-Enrollment | HIGH | LOW | P1 |
| Session Lifecycle + Rotating QR Tokens | HIGH | MEDIUM | P1 |
| Browser QR Scanner + 1-Scan Deduplication | HIGH | MEDIUM | P1 |
| Socket.IO Live Session Feed & Headcount | HIGH | MEDIUM | P1 |
| Student History, Stats & CSV Export | HIGH | LOW | P1 |
| Manual Override (Present/Absent/Excused) | MEDIUM | LOW | P1 |
| Projector Fullscreen Mode + Countdown Ring | MEDIUM | LOW | P2 |
| Rotating Alphanumeric Fallback Code | MEDIUM | LOW | P2 |
| Grace-Period `Late` Tagging | MEDIUM | LOW | P2 |
| At-Risk Low-Attendance Highlighting | MEDIUM | LOW | P2 |
| Geolocation / Fingerprinting / Biometrics | LOW (High Friction) | HIGH | Anti-Feature |
| Google OAuth / Paid Third-Party Services | LOW (Out of Scope) | MEDIUM | Anti-Feature |

**Priority key:**
- P1: Must have for launch
- P2: Should have, add when possible
- P3: Nice to have, future consideration

## Competitor Feature Analysis

| Feature | Qwickly Attendance | Top Hat | Attendance Radar | Our Approach (v1) |
|---------|-------------------|---------|------------------|-------------------|
| **Check-In Method** | Rotating QR (mobile app) or card swipe | Rotating QR + 4-digit code + Bluetooth proximity | Bluetooth Low Energy (BLE) broadcast via native app | Browser-native rotating QR (10–15s TTL + short overlap) — zero app install |
| **Anti-Proxy Strategy** | Rotating QR + optional GPS geofence + SSO device lock | Rotating QR + Bluetooth peer-cluster check | BLE proximity radius | Rotating QR + enrollment check + unique `{ sessionId, studentId }` index + live headcount |
| **Roster Onboarding** | Institutional LMS sync (Canvas/Blackboard) | LMS sync or course join code | Course code / institutional roster | Teacher-generated course join code with student self-enrollment |
| **Live Instructor View** | Live check-in list & status grid | Live attendance counter & gradebook sync | Real-time attendee list | Socket.IO live check-in feed + present/enrolled counter |
| **Error / Edge Recovery** | Manual cell toggle + comments in Records view | Manual Gradebook edit + 4-digit fallback code | Manual check-in via instructor dashboard | Manual Present/Absent/Excused override (v1); optional rotating short code (v1.x) |
| **Reporting & Export** | CSV/Excel export + LMS gradebook sync | CSV/XLS export + LMS sync | CSV/Excel/PDF export | Formula-safe CSV export per session & course + summary stats |
| **Auth Model** | Institutional SSO / LMS LTI | Institutional SSO / Email | Email / Institutional SSO | Email/password with `bcryptjs` + HTTP-only JWT cookies |

## Sources

- **Project Scope & Constraints:** `.planning/PROJECT.md` (Core Value, Active Requirements, Out of Scope constraints) and `.planning/codebase/CONCERNS.md`
- **Commercial QR & Classroom Attendance Platforms:**
  - Qwickly Attendance QR Check-In, manual overrides, and CSV exports (`goqwickly.com`, `zendesk.com`, `uts.edu.au` documentation summaries)
  - Top Hat Secure Attendance, rotating QR + 4-digit fallback + manual gradebook override & CSV/XLS export (`tophat.com`, `arizona.edu`, `service-now.com`)
  - Attendance Radar BLE check-in & manual fallback (`attendanceradar.com`)
- **Domain Research on Anti-Proxy & Classroom UX:**
  - Dynamic rotating QR codes vs static screenshot sharing (`ijraset.com`, `acubeinnovations.com`, `nialabs.in`)
  - Classroom QR friction: projector glare, browser camera permissions, fallback codes, and grace periods (`clipform.io`, `classgini.com`, `getveevo.io`, `teachngo.com`)

---
*Feature research for: QR-Based Smart Attendance System*
*Researched: 2026-12-25*
