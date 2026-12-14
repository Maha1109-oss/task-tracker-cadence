# Security Specification & Threat Model — Cadence

## 1. Data Invariants
1. **PII Isolation**: User email addresses reside exclusively in `/users/{userId}` and are readable/writable only by `userId == request.auth.uid` (or `isAdmin()`). Public display names and avatar URLs live in `/users_public/{userId}` without any email or phone PII.
2. **Master Gate Membership**: Every task inside `/projects/{projectId}/tasks/{taskId}` and member inside `/projects/{projectId}/members/{memberId}` derives access from `/projects/{projectId}/members/{request.auth.uid}`. Removing a member immediately revokes all read and write access.
3. **Atomic Project Creation**: Creating `/projects/{projectId}` requires `existsAfter(/databases/$(database)/documents/projects/$(projectId)/members/$(request.auth.uid))` so no orphaned project can exist without an owner membership record.
4. **Tiered Identity Logic**:
   - `owner`: Full project settings, member role management, and task CRUD.
   - `editor`: Create tasks, edit task fields, delete tasks they created.
   - `viewer`: Read-only access, except updating `status` and `updatedAt` on tasks explicitly assigned to them (`existing().assigneeId == request.auth.uid`).
5. **Terminal State Locking**: Once a task's `status` becomes `'archived'` (or a project's `status` becomes `'archived'`), non-admin updates are permanently blocked.
6. **Temporal & Identity Immutability**: `createdAt`, `joinedAt`, `ownerId`, `creatorId`, `projectId`, and `uid` cannot be forged on create (`== request.time`, `== request.auth.uid`) or mutated on update.
7. **Volumetric Bounds**: Every string has strict `.size()` bounds matching `firebase-blueprint.json`, IDs match `^[a-zA-Z0-9_\-]+$` and `<= 128` chars, and `tags` is bounded to `<= 5` items.

## 2. The "Dirty Dozen" Adversarial Payloads
All 12 payloads below MUST fail with `PERMISSION_DENIED`:
1. **Identity Spoofing on Task Create**: Authenticated user `userB` creates a task with `creatorId: "userA"`.
2. **Shadow / Ghost Field Injection**: Authenticated owner creates a task including an undeclared field `isVerified: true`.
3. **Email Spoofing Admin Bypass**: User with `email: "rajusrinivasan1970@gmail.com"` and `email_verified: false` attempts admin-level read/write.
4. **PII Blanket Read**: Authenticated `userB` attempts `get` on `/users/userA` to read `userA`'s private email.
5. **Unscoped List Query**: Authenticated user attempts `list` on `/projects` without `where('ownerId', '==', uid)`.
6. **Privilege Escalation on Member Update**: An `editor` attempts to update `/projects/p1/members/{editorUid}` to `role: "owner"`.
7. **Viewer Arbitrary Field Mutation**: A `viewer` assigned to a task attempts to update `title` or `priority` instead of only `status` and `updatedAt`.
8. **Terminal State Bypass**: An `editor` attempts to update a task whose existing `status` is `'archived'`.
9. **Resource Exhaustion / ID Poisoning**: Attacker attempts to create `/projects/{200-char-invalid-id}` or a task with a `title` > 140 chars or `tags` array with 6 elements.
10. **Temporal Forgery**: User creates a task with client-backdated `createdAt` instead of `request.time`.
11. **Orphaned Task Creation**: User attempts to create `/projects/nonexistent_proj/tasks/t1`.
12. **Immortal Field Tampering**: Editor updates a task and changes `creatorId` or `createdAt` or `projectId`.
