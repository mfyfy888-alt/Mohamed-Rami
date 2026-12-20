# Security Specification — Mohamed Rami Portfolio (`/admin` + Firestore)

## 1. Data Invariants
1. Default-deny catch-all at the root of `/databases/{database}/documents`.
2. Public visitors (`auth == null` or non-admin authenticated users) can only `get` or `list` `/projects/{projectId}` documents where `resource.data.published == true`.
3. Public visitors can `get` only the singleton `/settings/site` document; `list` on `/settings` and writes are forbidden.
4. Only the verified site owner account (`request.auth.token.email_verified == true && request.auth.token.email == 'mfyfy888@gmail.com'`) or a UID present in the server-managed `/admins/{uid}` collection can read draft projects, create, update, or delete `/projects/{projectId}`, or update `/settings/site`.
5. Every document ID path variable on single-doc operations passes `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
6. Every string, list, and map field enforces strict type, boundary sizes, and allowed keys (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` + `isValid[Entity]()` on update).
7. `createdAt` is immutable on update and must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
8. Client writes to `/admins/{uid}` are strictly forbidden (`allow write: if false`).
9. No hardcoded passwords, secrets, or admin credentials exist in client code.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Project Create**: Anonymous user calls `setDoc(doc(db, 'projects', 'p1'), validProject)` -> DENIED.
2. **Unauthenticated Project Update**: Anonymous user modifies `al-atawla` `liveUrl` -> DENIED.
3. **Unauthenticated Project Delete**: Anonymous user deletes `al-atawla` -> DENIED.
4. **Public Draft Read**: Visitor queries `projects` without `where('published', '==', true)` or calls `getDoc` on a draft (`published: false`) -> DENIED.
5. **Non-Admin Authenticated Write**: User signed in as `attacker@example.com` (even with `email_verified: true`) tries to write `/projects/hack` or `/settings/site` -> DENIED.
6. **Unverified Admin Email Spoof**: User with `email: 'mfyfy888@gmail.com'` and `email_verified: false` attempts any admin read/write -> DENIED.
7. **Self-Assigned Admin Escalation**: Authenticated user tries `setDoc(doc(db, 'admins', uid), { enabled: true })` -> DENIED.
8. **Shadow Ghost Field Injection**: Admin creates a project with an extra `isVerified: true` field -> DENIED by `hasOnly(...)`.
9. **ID Poisoning**: Admin creates `/projects/bad$id%20with!chars` or a 200-character ID -> DENIED by `isValidId()`.
10. **Value Poisoning (Type/Size)**: Admin updates `year` to `"20269"` or `order` to `"abc"` or `technologies` to `['invalid_tech']` -> DENIED by `isValidProject()`.
11. **Timestamp Forgery / Mutation**: Admin writes `createdAt` to a client-chosen past date or changes `createdAt` on update -> DENIED by `== request.time` and immutability gate.
12. **Settings List/Delete Attack**: Visitor calls `getDocs(collection(db, 'settings'))` or admin calls `deleteDoc(doc(db, 'settings', 'site'))` -> DENIED.

## 3. Red Team Audit Checklist
- Identity Spoofing: Blocked via `email_verified == true` and strict admin email match / server-managed `/admins/{uid}`.
- State Shortcutting / Shadow Updates: Blocked via explicit `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` + `isValid[Entity]()` on update.
- Resource Poisoning: Blocked via `isValidId()` + `.size()` caps on every string and array.
- Query Trust: Blocked because `allow list` on `/projects` explicitly requires `resource.data.published == true || isAdmin()`.
- PII Isolation: Zero user PII collections exist; public contact info is intentionally public in `/settings/site`.
