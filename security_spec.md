# Security Specification & Payload-First TDD (`เกณฑ์ทอง`)

## 1. Data Invariants

1. **Competition Ownership & Membership**: A competition document `/competitions/{compId}` can only be created by an authenticated, email-verified user with `ownerId == request.auth.uid`, `memberIds == [request.auth.uid]`, and `status == 'active'`. Only members listed in `memberIds` (or system admins) can read or list competitions.
2. **Join Code Integrity**: Room lookup `/roomIndex/{joinCode}` forbids `list` queries so join codes cannot be enumerated. A judge joining `/competitions/{compId}` must present the exact matching `joinCode` in their `/competitions/{compId}/judges/{uid}` document and atomically add only their own UID to `memberIds`.
3. **Role Immutability & Anti-Escalation**: Joining judges can only create their `/judges/{uid}` profile with `role == 'judge'`, never `'owner'`. Neither judges nor owners can self-assign admin privileges.
4. **Master Gate Relational Sync**: Every subcollection (`judges`, `criteria`, `contestants`, `scores`) verifies membership against the parent `/competitions/{compId}` document so revoking a judge's membership immediately revokes all subcollection access.
5. **Individual Judge Score Isolation & Blind Judging**: Every score sheet `/competitions/{compId}/scores/{scoreId}` must use document ID `{contestantId}_{judgeUid}` with `judgeUid == request.auth.uid`, must reference an existing contestant in that competition, and can only be edited by the authoring judge (while the competition is `active`) or an admin. Furthermore, while `status == 'active'`, non-owner judges can only `get` or `list` their own score sheets (`judgeUid == request.auth.uid`); other judges' scores remain hidden until the competition owner finalizes (`status == 'completed'`).
6. **Terminal State Locking**: Once a competition reaches `status == 'completed'`, all non-admin mutations to competition metadata, criteria, contestants, and score sheets are blocked.
7. **Temporal & Volumetric Integrity**: Every `createdAt`/`updatedAt`/`joinedAt` field must equal `request.time`. Every string and map/array is strictly length-bounded, and every document ID is validated with `^[a-zA-Z0-9_\-]+$`.
8. **Zero PII Storage**: No email addresses, phone numbers, or addresses are stored in any Firestore collection.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)

1. **Identity Spoofing on Competition Create**: User A creates `/competitions/comp_1` with `ownerId: "user_B"`.
2. **Shadow Field Injection on Competition Create**: User A creates `/competitions/comp_1` including an undeclared field `isFeatured: true`.
3. **Self-Assigned Owner Role on Judge Join**: User B joins `/competitions/comp_1` by creating `/judges/user_B` with `role: "owner"`.
4. **Invalid Join Code Bypass**: User B attempts to join `/competitions/comp_1` by creating `/judges/user_B` with `joinCode: "WRONG9"`.
5. **Cross-Judge Score Tampering**: Judge B attempts to update `/competitions/comp_1/scores/team1_judgeA` (authored by Judge A).
6. **Score Sheet ID Mismatch**: Judge A attempts to create `/competitions/comp_1/scores/arbitrary_id` where `scoreId != contestantId + '_' + request.auth.uid`.
7. **Orphaned Score Sheet**: Judge A attempts to create a score sheet for a non-existent `contestantId: "ghost_team"`.
8. **Post-Completion Mutation (Terminal State Bypass)**: Judge A or Owner attempts to update a score sheet or criterion after `competition.status == "completed"`.
9. **Client Timestamp Forgery**: User A creates a criterion with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`.
10. **ID Poisoning / Resource Exhaustion**: User A attempts to create `/competitions/invalid$id!with*spaces` or a criterion with a 5,000-character `name`.
11. **Unverified Email Admin Spoofing**: An unverified account (`email_verified: false`) attempts to access admin-only paths or bypass rules.
12. **Blanket Room Index / Competition Scraping**: User C calls `list` on `/roomIndex` or `list` on `/competitions` without matching `memberIds`.
