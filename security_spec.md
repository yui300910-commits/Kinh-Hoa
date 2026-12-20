# Security Specification — Kinh Hoa Văn Khố

## 1. Data Invariants
1. **Exclusive Admin Isolation**: Only `yui300910@gmail.com` with `email_verified == true` may read, list, create, update, or delete `/admin_backups/{backupId}` and `/admin_audits/{auditId}`.
2. **Default-Deny Catch-All**: Any path outside explicitly declared collections is denied for all reads and writes.
3. **Owner & Identity Integrity**: Every created document must record `ownerId == request.auth.uid` and `createdAt == request.time`. `ownerId` and `createdAt` are immutable.
4. **Strict Payload Boundaries**: Every string and document ID is strictly validated for type, regex (`^[a-zA-Z0-9_\\-]+$`), and maximum length matching `firebase-blueprint.json`. No shadow fields are permitted (`hasAll` + `hasOnly`).
5. **No Client-Delegated Queries**: Every `allow list` rule enforces server-side RBAC (`isAdmin()` and `resource.data.ownerId == request.auth.uid`).

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read of `/admin_backups/b1`.
2. Authenticated non-admin player attempting to read `/admin_backups/b1`.
3. Spoofed admin email (`yui300910@gmail.com`) with `email_verified: false`.
4. Admin create with extra shadow field `{ isVerified: true }`.
5. Admin create with spoofed `ownerId` (`ownerId: "someone-else"`).
6. Admin create with invalid `summaryNote` exceeding 500 characters.
7. Admin create with malformed `backupId` containing spaces or special characters (`bad id!`).
8. Admin create with client-forged `createdAt` timestamp instead of `request.time`.
9. Admin create with negative `announcementsCount: -1`.
10. Admin update attempting to mutate immutable `ownerId` or `createdAt`.
11. Unauthenticated or non-admin write to `/admin_audits/a1`.
12. Any read or write to undeclared collection `/secret_collection/x1`.
