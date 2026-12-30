# Security Spec — Sutra Food Macro Overrides & Custom Foods

## 1. Data Invariants
1. Every document in `/users/{userId}/customFoods/{foodId}` and `/users/{userId}/foodOverrides/{foodId}` belongs strictly to the authenticated, email-verified user where `userId == request.auth.uid` and `data.ownerId == request.auth.uid`.
2. `id` must match the `{foodId}` path segment and conform to `^[a-zA-Z0-9_\-]+$` (max 128 chars).
3. `isCustom` is `true` for `/customFoods` and `false` for `/foodOverrides`, and is immutable after creation.
4. `ownerId`, `id`, and `createdAt` are immutable after creation.
5. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
6. All string lengths, numeric ranges (calories 0..950, macros 0..100, sodiumMg 0..20000, defaultServingGrams 1..2000), and enum fields are strictly enforced.
7. Unknown ("shadow") fields are rejected via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.
8. Zero PII is stored in these collections. List queries require `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Be Denied)
1. **Unauthenticated read/write** to `/users/uidA/foodOverrides/ifct-almond` -> DENIED.
2. **Unverified email** (`email_verified: false`) writing to own `/foodOverrides` -> DENIED.
3. **Cross-user get/list** (`uidB` reading `/users/uidA/customFoods`) -> DENIED.
4. **Identity spoofing on create** (`ownerId: "uidB"` inside `/users/uidA/customFoods/custom_1`) -> DENIED.
5. **Owner mutation on update** (changing `ownerId` from `uidA` to `uidB`) -> DENIED.
6. **Shadow/ghost field injection** (`isAdmin: true` or `extra: "x"`) on create or update -> DENIED.
7. **Path/ID mismatch or poisoning** (doc ID `../../evil` or 200-char string, or `data.id != foodId`) -> DENIED.
8. **Type poisoning** (`calories: "500"` string instead of number, or `name: 123`) -> DENIED.
9. **Out-of-bounds nutrition** (`calories: 9999` or `protein: -5` or `fat: 150`) -> DENIED.
10. **Client-forged timestamps** (`createdAt` or `updatedAt` != `request.time`) -> DENIED.
11. **Collection confusion** (`isCustom: true` written into `/foodOverrides`, or `isCustom: false` into `/customFoods`) -> DENIED.
12. **Arbitrary top-level collection access** (`/admin/flags` or `/test/connection`) -> DENIED by default catch-all.
