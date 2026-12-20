# Security Specification — Oakridge School Portal

## 1. Data Invariants
1. Every document inside `/schools/{schoolId}/**` belongs strictly to the authenticated school administrator (`schoolId == request.auth.uid` or verified bootstrapped admin `htaseer12145@gmail.com`).
2. Write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. Every `ownerId` field must match `request.auth.uid` on create and remain immutable on update.
4. `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on create and update.
5. `obtainedMarks` must satisfy `0 <= obtainedMarks <= totalMarks` and `totalMarks > 0 && totalMarks <= 1000`.
6. Every document ID path parameter must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
7. Every string field is bounded by strict `size()` limits matching `firebase-blueprint.json`.
8. Child records (`dailyTests`, `annualExams`, `studentAttendance`) must verify the referenced student exists in `/schools/{schoolId}/students/{studentId}`; `teacherAttendance` must verify the referenced teacher exists in `/schools/{schoolId}/teachers/{teacherId}`.
9. Update operations use explicit `affectedKeys().hasOnly([...])` action allowlists and call the entity validation helper first.
10. List queries enforce `resource.data.ownerId == request.auth.uid` or `isOwnerOrAdmin(schoolId)` directly in rules — never delegating filtering to the client.

## 2. Dirty Dozen Adversarial Payloads (all must fail with `PERMISSION_DENIED`)
1. Unauthenticated read of `/schools/uidA/students/s1`.
2. Verified user B reading user A's `/schools/uidA/students/s1` (cross-tenant PII leak).
3. Unverified email spoof matching admin email (`email_verified: false`).
4. Creating a student with `ownerId` set to another user's UID (identity spoofing).
5. Creating a student with shadow field `{ "isAdmin": true }` (schema poisoning).
6. Creating a student with 2000-character `name` or `fatherName` (resource exhaustion).
7. Creating a daily test with `obtainedMarks: 120, totalMarks: 100` (score integrity bypass).
8. Creating a daily test referencing a non-existent `studentId` (orphaned record).
9. Updating a student to mutate immutable `ownerId` or `createdAt` (immortal field tampering).
10. Updating a teacher attendance record with invalid `status: "excused_fake"` (enum poisoning).
11. Injecting a 500-character or punctuation-filled document ID (`bad$id!`) on create.
12. Passing a forged client timestamp for `updatedAt` instead of `serverTimestamp()`.
