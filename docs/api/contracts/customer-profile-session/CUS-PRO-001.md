# CUS-PRO-001 — Customer Details

| Item | Value |
| --- | --- |
| Functional group | 01.02 Customer: Profile and Account |
| Recovery batch | REC-B03 |
| Method and URL | `POST {base}/api/v1/customer/details` |
| Authentication | API key + session token. The intended caller is a signed-in customer, but the middleware does not check the role (KI-SEC-001). |
| Source | `modules/v1/Customer/route.js:592-630` → `modules/v1/Customer/customer_model.js:319` (`details`); baseline `41a15ec` |
| Status | **BACKEND_VERIFIED** 2026-12-08 (native requests with DB verification and collection scripts in the Node.js stand-in). Postman Desktop run pending. Mobile: not tested. |

## 1. Business purpose

Returns the profile of the signed-in user: the full `tbl_user` row, used to fill the account and profile screens. The caller is identified only by the session token, so no id is sent in the body.

**PROPOSED** (mobile developers to confirm): the profile screen and any screen that refreshes the account after sign-in.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key: <encrypted>`, `token: <encrypted session token>`, `Accept-Language: en` or `bn` |
| Body (encrypted JSON) | none (Validator has no rules; an empty body or encrypted `{}` both work) |

## 3. Business logic (from the code)

1. The middleware validates the `api-key` and resolves the `token` to `req.user_id` via `tbl_user_device` joined to `tbl_user` (no `user_type` check: KI-SEC-001).
2. `details(user_id)` runs `SELECT * FROM tbl_user WHERE id = '<user_id>' AND status = 'Active'` (the id is concatenated).
3. Found: deletes `password`, prefixes `profile_image` with `globals.CUSTOMER_IMAGE`, returns code `1` (number), `data` = the row.
4. Not found (no Active row, e.g. a deactivated account): code `2` (number) "Customer details not found", no data.
5. Query error: code `0` (number).

## 4. Response

| Situation | HTTP | `code` | `message` (en) | `data` |
| --- | --- | --- | --- | --- |
| Signed-in customer | 200 | `1` | "Customer details found" | full `tbl_user` row (no `password`, no `token`) |
| Account not Active | 200 | `2` | "Customer details not found" | absent |
| Missing or invalid `token` | 401 | `'-1'` | "Invalid token" | `""` |
| Missing or invalid `api-key` | 401 | `'-1'` | "Invalid api-key" | `""` |

`code` is a **number** here (login/signup use strings: KI-DEF-008).

## 5. Database

| Table | Columns | Operation |
| --- | --- | --- |
| `tbl_user` | `*` filtered by `id`, `status` | Read only |

## 6. External dependencies

None at request time. `profile_image` is prefixed with `globals.CUSTOMER_IMAGE`, unset locally, so the value is `"undefineddefault.jpeg"` (KI-DEF-023).

## 7. Test cases and results

Executed 2026-12-08 through the local gateway, baseline `41a15ec`, synthetic customer 33.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Own profile | `1`, full row, no password/token | `1` (number), 41 fields, no `password`, no `token` | Pass |
| Bangla locale | localized message | `1`, "গ্রাহকের বিস্তারিত বিবরণ পাওয়া গেছে" | Pass |
| Empty body / no body | same as `{}` | `1` | Pass |
| Deactivated account (fixture) | `2` | `2` (number) "Customer details not found" | Pass |
| Missing `token` | 401, `'-1'` | 401, `'-1'` "Invalid token" | Pass |
| Invalid `token` | 401, `'-1'` | 401, `'-1'` | Pass |
| Missing `api-key` | 401, `'-1'` | 401, `'-1'` "Invalid api-key" | Pass |

Postman: `CUS-PRO-001 — Customer Details` and two token negatives; all passed in the stand-in.

## 8. Known issues

KI-SEC-001 (role not enforced), KI-SEC-012 (full row returned), KI-SEC-014 (empty-token lookup), KI-SEC-015 (deactivated session still passes the middleware), KI-DEF-023 (image path with `undefined`).

## 9. Mobile integration

- Compare `code` as text: both `1` (number) and `'-1'` (string) occur.
- A base image URL (`CUSTOMER_IMAGE`) must be configured, or `profile_image` is unusable.
- No id is sent; the token identifies the customer.

## 10. Technical review

Not reviewed.

## 11. Post-recovery fix (REC-FIX-001, 2026-12-08)

After REC-FIX-001 a request with a missing, blank or malformed token, or for a deactivated account, is rejected by the middleware with HTTP 401 `'-1'` "Invalid token" (previously a deactivated account reached `details` and returned code 2; now the session lookup requires `status = 'Active'`). A valid Active session is unchanged (code 1). (KI-SEC-014, KI-SEC-015, KI-DEF-016 resolved.) See `reports/REC-FIX-001_CUSTOMER_AUTH_FIXES.md`.
