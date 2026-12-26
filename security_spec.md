# Security Specification — Geometry Dash 2.2 Cloud Sync

## 1. Data Invariants
1. All documents in `/communityLevels/{levelId}` are strictly PII-free (no email, phone, or address fields) and must carry `isPublic == true` to be readable or listed.
2. Only verified Google-authenticated users (`request.auth != null && request.auth.token.email_verified == true`) can publish, edit, delete, like, or increment counters on maps or upload public ghost duels.
3. `authorUid` and `createdAt` are immutable after creation; `authorUid` must equal `request.auth.uid` on create, and `createdAt`/`updatedAt` must equal `request.time`.
4. `likes` on `/communityLevels/{levelId}` changes atomically by `+1` or `-1` synchronized with creating/deleting `/communityLevels/{levelId}/likes/{request.auth.uid}` via `getAfter()`.
5. All IDs match `^[a-zA-Z0-9_\-]+$` and are bounded to `<= 128` characters. All strings and arrays have explicit size bounds (`objects.size() <= 1500`, `pts.size() <= 360`).

## 2. The "Dirty Dozen" Attack Payloads (All MUST fail with PERMISSION_DENIED)
1. **Unauthenticated publish**: create `/communityLevels/evil-1` with `auth: null`.
2. **Unverified email publish**: create `/communityLevels/evil-2` with `email_verified: false`.
3. **Identity spoofing**: create `/communityLevels/evil-3` with `authorUid: "someone-else"`.
4. **Shadow/ghost field injection**: create `/communityLevels/evil-4` with extra field `isAdmin: true`.
5. **Non-zero initial counters**: create `/communityLevels/evil-5` with `likes: 9999`.
6. **ID poisoning**: create `/communityLevels/bad$id/../../../etc` or 200-char ID.
7. **Timestamp spoofing**: create `/communityLevels/evil-7` with client `createdAt` instead of `request.time`.
8. **Unauthorized map edit**: update `/communityLevels/map-1` title as non-owner.
9. **Unauthorized map delete**: delete `/communityLevels/map-1` as non-owner.
10. **Like inflation without subcollection doc**: update `/communityLevels/map-1` `likes` by `+100` without matching `/likes/{uid}`.
11. **Value poisoning on update**: update `title` to a number or 500-char string.
12. **Unbounded array DoS**: create `/communityLevels/evil-12` with `objects` exceeding 1500 items or `/duels/evil-12` with `pts` exceeding 360 items.
