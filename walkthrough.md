# Security Summary

SMIT Edu is a React 19 + Vite + TypeScript + Tailwind CSS v4 SPA backed by Firebase Authentication and Cloud Firestore (`ai-studio-a6ee08f1-d233-4539-8ac0-ef2be94730af`). All authoritative access control, schema checks, and data isolation are enforced server-side in `firestore.rules`, paired with client-side defense-in-depth utilities in `src/utils/security.ts`.

## Reviewed Files

- `firestore.rules` (deployed via `DeployRules`)
- `src/utils/security.ts` and `src/utils/security.test.ts`
- `src/utils/imageUpload.ts`
- `src/utils/academicLogic.ts` and `src/utils/academicLogic.test.ts`
- `src/lib/firebase.ts`
- `src/context/CampusContext.tsx`
- `src/components/auth/SignInScreen.tsx` and `src/components/auth/AdminLoginScreen.tsx`
- `src/components/forms/ShareableFormView.tsx`
- `src/components/teacher/AddStudentPage.tsx` and `src/components/teacher/TeacherStaff.tsx`
- `src/components/student/StudentProfilePage.tsx`
- `index.html`, `public/_headers`, `.env.example`

## Issues Resolved

| Severity | Issue | Fix Applied |
| --- | --- | --- |
| High | Student self-updates could modify cohort/roll fields (`course`, `batchName`, `batchNumber`, `session`, `studentId`) or overwrite `uid` | Locked academic/cohort fields once `profileCompleted == true` in `firestore.rules`; restricted `uid` linking to a one-time verified-email operation when `uid` is empty/null. |
| High | Students could submit against unpublished/missing assignments or overwrite already-`approved` submissions back to `pending_review` | Added `exists()` and `status == 'published'` assignment checks on submission `create`, blocked student updates when `existing().evaluationStatus == 'approved'`, and bounded `marks` (`0..1000`). |
| High | Non-owner staff could delete teacher `/users/{uid}` docs (or themselves) and modify/delete full `admin` entries in `/staff_admins` | Prevented self-deletion, protected the owner email record, restricted deleting teacher accounts and editing/deleting `staffRole == 'admin'` docs to the bootstrapped owner. |
| High | `handleFirestoreError` serialized full `uid`, `email`, `tenantId`, and `providerInfo` into logs and thrown UI errors | Redacted PII from Firestore error handling; detailed metadata logs only in dev mode, while thrown errors return generic user-safe messages. |
| Medium | Weak 6-character minimum passwords and no client-side login cooldown throttling | Enforced 8+ char mixed-case + numeric password policy (with common-password blocklist and inline strength meter); added progressive `LoginThrottle` cooldowns on student and admin sign-in plus 60-minute idle session auto-logout. |
| Medium | Image upload trusted `file.type` only, allowing disguised SVG/HTML files | Added binary magic-byte header validation (JPEG, PNG, WebP, GIF only), strict SVG/HTML rejection, 10 MB cap, 8000px dimension cap, and canvas JPEG re-encoding. |
| Medium | Missing URL/data-URI checks in `firestore.rules` and `ShareableFormView` (which also blocked legitimate JPEG banners) | Added `isValidOptionalUrl` (`^https?://.+`) and `isValidOptionalImageUrl` (blocking `javascript:`, `vbscript:`, `data:image/svg+xml`, `//`) in `firestore.rules`; updated `ShareableFormView` to use `isSafeImageDataOrUrl`, enforce `opensAt`, and cap answer lengths. |
| Medium | Missing browser security meta tags and edge HTTP header template | Added `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin` to `index.html`, and added `public/_headers` (CSP Report-Only, HSTS, Permissions-Policy, iframe-safe). |
| Low | Missing bounds on `settings` (`defaultMaxFileMb`, `defaultLatePolicy`, `portalNotice`) | Tightened `isValidSettings` in `firestore.rules` (`1..250` MB, enum check, `portalNotice <= 450`, `updatedAt`). |

## Safeguards Verified

- Static sink scan across `src/`: zero `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval(`, `new Function`, hardcoded secrets, or shell/exec calls.
- Dependency scan (`bun audit`): 0 vulnerabilities across 391 packages.
- CSV export formula-injection neutralization verified in `academicLogic.test.ts`.
- All 21 automated unit tests passing (`academicLogic.test.ts` + `security.test.ts`).
- `firestore.rules` deployed successfully to Firebase (`ai-studio-a6ee08f1-d233-4539-8ac0-ef2be94730af`).

## PoC Verification

1. **Student Cohort Lockout (`firestore.rules` `/students/{studentId}`)**:
   - *Scenario*: An authenticated student attempts `updateDoc` on their own document modifying `batchName`, `course`, or `studentId` after `profileCompleted == true`.
   - *Trace*: Rule evaluates `existing().get('profileCompleted', false) == true` and checks `incoming().diff(existing()).affectedKeys().hasOnly(['fullName', 'fatherName', 'whatsapp', 'gender', 'city', 'address', 'bio', 'avatarUrl', 'profileCompleted', 'uid', 'updatedAt'])`. Because cohort keys are excluded from the allowlist, Firestore denies the write.
2. **Approved Submission & Unpublished Assignment Guard (`firestore.rules` `/submissions/{submissionId}`)**:
   - *Scenario*: A student tries to create a submission referencing a draft assignment ID or reset an already-`approved` submission to `pending_review`.
   - *Trace*: `create` enforces `exists(.../assignments/{id}) && get(...).data.status == 'published'`. `update` enforces `existing().evaluationStatus != 'approved'`. Both attempts are rejected server-side.
3. **Staff Privilege & Self-Delete Guard (`firestore.rules` `/users` & `/staff_admins`)**:
   - *Scenario*: A co-instructor tries to delete their own `/users/{uid}` doc or demote/delete an `admin` doc in `/staff_admins`.
   - *Trace*: `/users` requires `userId != request.auth.uid` and `existing().role == 'student'` for non-owner deletes; `/staff_admins` requires `isBootstrappedAdmin()` when modifying or deleting `staffRole == 'admin'` or the owner email. Both are denied.
4. **Magic-Byte SVG Upload Rejection (`src/utils/imageUpload.ts` & `src/utils/security.test.ts`)**:
   - *Scenario*: Uploading an SVG file renamed to `disguised.png` with spoofed MIME header.
   - *Trace*: `validateImageMagicBytes` inspects the leading bytes, detects `<` (`0x3c`) / missing raster header, and rejects the file before `FileReader` or `<canvas>` runs (verified in `security.test.ts`).
5. **Safe Image & Form URL Rendering (`src/components/forms/ShareableFormView.tsx`)**:
   - *Scenario*: Rendering a `data:image/svg+xml;base64,...` banner or submitting a `javascript:alert(1)` link in a `file_upload` field.
   - *Trace*: `isSafeImageDataOrUrl` blocks SVG/HTML data URIs and `//` protocol-relative paths while permitting compressed JPEG/PNG/WebP/GIF banners; `isSafeExternalUrl` rejects non-`http(s)` links both in client validation and `firestore.rules`.
6. **Brute-Force Throttle & Strong Password Policy (`src/utils/security.ts` & `CampusContext.tsx`)**:
   - *Scenario*: Five repeated failed login attempts against the same email, or attempting to set `123456` / `Password123`.
   - *Trace*: `LoginThrottle` locks further client-side attempts for 30s (escalating to 2m at 8 failures and 5m at 10) while Firebase Auth enforces backend `auth/too-many-requests`. `validatePasswordStrength` rejects weak/common passwords across Add Student, Staff Admin, and Profile password change flows (verified in `security.test.ts`).
