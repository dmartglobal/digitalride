# CUS-AUTH-003 — Verify Referral Code

| Item | Value |
| --- | --- |
| Functional group | 01.01 Customer: Authentication and Registration |
| Recovery batch | REC-B02 |
| Method and URL | `POST {base}/api/v1/customer/verify_referral_code` |
| Authentication | Public: encrypted `api-key` header only (whitelisted name `verify_referral_code`). No session token. |
| Source | `modules/v1/Customer/route.js:231-270` → `modules/v1/Customer/customer_model.js:164` (`verify_referral_code`); baseline `4643e5c` |
| Status | **BACKEND_VERIFIED** 2026-12-08 (native requests and collection scripts in the Node.js stand-in). Postman Desktop run pending. Mobile: not tested. |

## 1. Business purpose

Checks a referral code a new customer enters at registration and returns the user it belongs to. The app then sends that user's id as `referral_code_user_id` with `signup`, which links the new customer to the referrer for the referral bonus.

Every customer receives an 8-character alphanumeric referral code at signup (`Customer/route.js:412`). The lookup covers all users, so a driver's code is also valid.

**PROPOSED** (mobile developers to confirm): called from the referral field on the registration screen.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key: <encrypted API key>`, `Accept-Language: en` or `bn` |
| Body (encrypted JSON) | `referral_code` (required) |

```json
{
    "referral_code": "<code of a synthetic customer>"
}
```

## 3. Business logic (from the code)

1. The middleware checks the encrypted `api-key`.
2. Validation: `referral_code` required, otherwise code `'0'` (string).
3. `SELECT id, referral_code FROM tbl_user WHERE referral_code = '<code>'` (the value is concatenated into the SQL: KI-SEC-012). No filter on user type or status.
4. Found: code `1` (number), `data = { id, referral_code }` of the first match.
5. Not found: code `0` (number) "Referral Code is invalid". Query error: code `0`.

Source-confirmed: the comparison follows the column collation, so a code in different letter case matches. Referral limits and bonus amounts are **not** checked here; they apply in `signup` (KI-DEF-002, KI-DEF-010).

## 4. Response

`code` type depends on the path: **number** from the model, **string** from validation.

| Situation | HTTP | `code` | `message` (en) | `data` |
| --- | --- | --- | --- | --- |
| Code exists | 200 | `1` | "Referral Code is available" | `{ "id": <user id>, "referral_code": "<code>" }` |
| Unknown code | 200 | `0` | "Referral Code is invalid" | absent |
| Missing `referral_code` | 200 | `'0'` | "The referral code field is required" | absent |
| Missing or invalid `api-key` | 401 | `'-1'` | "Invalid api-key" | `""` |

## 5. Database

| Table | Columns | Operation |
| --- | --- | --- |
| `tbl_user` | `id`, `referral_code` | Read only |

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-08 through the local gateway, baseline `4643e5c`, synthetic customer 16.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Own code of a new synthetic customer | `1`, `data.id` = that customer | `1` (number), `{id: 16, referral_code}` | Pass |
| Same code in lower case | Document actual | `1`, same customer | Recorded (KI-Q-014) |
| Unknown code | `0` | `0` (number) "Referral Code is invalid" | Pass |
| Missing `referral_code` | `'0'` | `'0'` (string) | Pass |
| Missing / invalid `api-key` | 401, `'-1'` | 401, `'-1'` | Pass |
| Database | No change | No change | Pass |

Postman: `CUS-AUTH-003 — Verify Referral Code` (uses `customer_referral_code`, saved by CUS-AUTH-004) and four negative requests; all passed in the Node.js stand-in.

## 8. Known issues

KI-SEC-012 (returns the owner's internal user id; SQL built by concatenation), KI-Q-014 (case-insensitive match, returned id).

## 9. Mobile integration

- Compare `code` as text: `1` and `'0'` both occur.
- Pass `data.id` as `referral_code_user_id` to `signup`. The full referral signup is not recovered yet (KI-DEF-002).

## 10. Technical review

Not reviewed.
