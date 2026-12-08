# CUS-SES-004 — Logout

| Item | Value |
| --- | --- |
| Functional group | 01.03 Customer: Device and Session Management |
| Recovery batch | REC-B03 |
| Method and URL | `POST {base}/api/v1/customer/logout` |
| Authentication | API key + session token. Intended caller: a signed-in customer; role not enforced (KI-SEC-001). |
| Source | `modules/v1/Customer/route.js:1945-1975` → `customer_model.js:3200` (`logout`); baseline `41a15ec` |
| Status | **BACKEND_VERIFIED** 2026-12-08 (native requests with DB verification and collection scripts in the Node.js stand-in). Postman Desktop run pending. Mobile: not tested. |

## 1. Business purpose

Ends the signed-in customer's session: sets the user Offline and blanks the device's session and push tokens so the token stops working. The app calls it from the settings/logout action.

**PROPOSED** (mobile developers to confirm): the settings/logout action.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key`, `token`, `Accept-Language` |
| Body (encrypted JSON) | none (no Validator rules; an empty body or no body both work) |

## 3. Business logic (from the code)

1. Middleware resolves `req.user_id` from the token.
2. `logout(user_id)`:
   - `update_customer(user_id, { login: 'Offline' })` → `UPDATE tbl_user SET ? WHERE user_type = 'Customer' AND id = <user_id>`.
   - `update_user_device(user_id, { token: '', device_token: '' })` → `UPDATE tbl_user_device SET ? WHERE user_type = 'Customer' AND user_id = <user_id>`.
   - Both run without callbacks; the handler then calls back with code `1` immediately.
3. The device row is kept, with its tokens blanked.

Because the updates have no callback, the response is sent before they finish: for roughly 50 ms the old token still passes (KI-DEF-027). Blanking the token to `''` rather than removing the row is what enables the empty-token lookup issue (KI-SEC-014).

## 4. Response

| Situation | HTTP | `code` | `message` (en) | `data` |
| --- | --- | --- | --- | --- |
| Logged out | 200 | `1` | "You are logout" | absent |
| Missing or invalid `token` | 401 | `'-1'` | "Invalid token" | `""` |

After logout, the same token returns 401 "Invalid token" on protected endpoints (once the update settles).

## 5. Database

| Table | Columns | Operation |
| --- | --- | --- |
| `tbl_user` | `login` by `id` (+ `user_type = 'Customer'`) | Update |
| `tbl_user_device` | `token`, `device_token` set to `''` by `user_id` (+ `user_type = 'Customer'`) | Update (row kept) |

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-08 through the local gateway, baseline `41a15ec`, synthetic customers 32 and 33.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Logout | `1`, login Offline, tokens blanked, row kept | `1` (number) "You are logout"; DB `login=Offline`, `token=''`, `device_token=''`, device row present | Pass |
| `details` with the ended token | 401 after it settles | `1` for about 50 ms, then 401 "Invalid token" (KI-DEF-027); stand-in waits 1 s | Pass (recorded) |
| Logout again with the ended token | 401 | 401 "Invalid token" | Pass |
| Logout with no body | `1` | `1` (customer 32); DB updated | Pass |
| Login again after logout | new token works | `1`, new token; `details` with it returned `1` | Pass |
| Missing / invalid `token` | 401, `'-1'` | 401, `'-1'` | Pass |

Separately confirmed (KI-SEC-014, synthetic accounts): after logout the blanked-token row can be matched by a token header that resolves to an empty string.

Postman: `CUS-SES-004 — Logout`, a "Details After Logout (Token Rejected)" check (1-second wait), "Login Again After Logout", and two token negatives; all passed in the stand-in.

## 8. Known issues

KI-SEC-001, KI-SEC-014 (blanked token enables empty-token lookup), KI-DEF-027 (response sent before the session is cleared).

## 9. Mobile integration

- The response is `{ code, message }` with no `data`.
- After logout, obtain a new token with CUS-AUTH-005 (login); the old token is rejected once the update settles.
- Do not assume the token is invalid the instant logout returns (KI-DEF-027): a brief window exists; the app should discard the token locally on logout.

## 10. Technical review

Not reviewed.

## 11. Post-recovery fix (REC-FIX-001, 2026-12-08)

After REC-FIX-001 `logout` clears the device token before responding, so the ended token is rejected (401) on the very next request with no race window (KI-DEF-027 resolved), and an empty-token header no longer matches the blanked row (KI-SEC-014 resolved). See `reports/REC-FIX-001_CUSTOMER_AUTH_FIXES.md`.
