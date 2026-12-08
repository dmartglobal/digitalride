# CUS-AUTH-002 — Check Email and Phone Availability

| Item | Value |
| --- | --- |
| Functional group | 01.01 Customer: Authentication and Registration |
| Recovery batch | REC-B02 |
| Method and URL | `POST {base}/api/v1/customer/verification` |
| Authentication | Public: encrypted `api-key` header only (whitelisted name `verification`). No session token. |
| Source | `modules/v1/Customer/route.js:182-227` → `modules/v1/Customer/customer_model.js:26` (`check_unique`); baseline `4643e5c` |
| Status | **BACKEND_VERIFIED** 2026-12-08 (native requests and collection scripts in the Node.js stand-in). Postman Desktop run pending. Mobile: not tested. |

## 1. Business purpose

Tells the app, before registration, whether an email address or phone number is still free for a new customer account.

**PROPOSED** (mobile developers to confirm): called from the registration form before `signup`.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key: <encrypted API key>`, `Accept-Language: en` or `bn` |
| Body (encrypted JSON) | `email` (optional), `phone` (optional). Send at least one. `referral_code` and `type` are accepted; `referral_code` is ignored, `type: "edit"` only changes the query form and has no effect with the fixed user id `"0"` |

```json
{
    "email": "recovery+available@example.test",
    "phone": "1099999999"
}
```

## 3. Business logic (from the code)

1. The middleware checks the encrypted `api-key`.
2. No field is required (all Validator rules are empty).
3. The keys present and non-empty are checked in order, email first, then phone (`phone` converted with `parseInt`, so a leading 0 is dropped):
   `SELECT * FROM tbl_user WHERE user_type = 'Customer' AND <key> = ?`
4. First key found: code `'0'` "Sorry! <value> is already registered". The remaining keys are not checked.
5. All keys free: code `'1'` "<last value> is available".
6. Query error: code `'0'` "Error occured, try after some time."

Source-confirmed rules:

- Uniqueness is per user type: an email or phone used by a **driver** is reported available for a customer.
- Comparison follows the column collation: email is case-insensitive.
- There is no unique index on `tbl_user.email` or `phone`; this check (repeated inside `signup`) is the only guard.

## 4. Response

`code` is a **string**. There is never a `data` field.

| Situation | HTTP | `code` | `message` (en) |
| --- | --- | --- | --- |
| All values available | 200 | `'1'` | "<value> is available" |
| Email or phone registered to a customer | 200 | `'0'` | "Sorry! <value> is already registered" |
| Neither email nor phone (or only `referral_code`) | 200 | `'0'` | "Error occured, try after some time." (SQL error, KI-DEF-021) |
| Missing or invalid `api-key` | 401 | `'-1'` | "Invalid api-key" |

Bangla (`bn`) example: `"দুঃখিত!  <email> টি  ইতিমধ্যে নিবন্ধনভুক্ত "`.

## 5. Database

| Table | Columns | Operation |
| --- | --- | --- |
| `tbl_user` | `user_type`, `email`, `phone` | Read only |

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-08 through the local gateway (`127.0.0.1:7071`), baseline `4643e5c`, synthetic identities.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Unregistered email and phone | `'1'` | `'1'` "1013368517 is available" | Pass |
| Registered email | `'0'` | `'0'` "Sorry! … is already registered" | Pass |
| Registered phone | `'0'` | `'0'` | Pass |
| Registered phone with leading 0 | Document actual | `'0'` (leading 0 dropped) | Recorded |
| Registered email in upper case | Document actual | `'0'` (case-insensitive) | Recorded |
| New email, registered phone | `'0'` | `'0'` naming the phone | Pass |
| Empty body `{}` | Document actual | `'0'` "Error occured, try after some time."; API log `ER_PARSE_ERROR` | Recorded (KI-DEF-021) |
| Only `referral_code` | Document actual | Same as empty body | Recorded |
| Bangla, registered email | Bangla message | Bangla message, `'0'` | Pass |
| Missing / invalid `api-key` | 401, `'-1'` | 401, `'-1'` | Pass |
| Database | No change | No change | Pass |

Postman: `CUS-AUTH-002 — Check Email and Phone Available` and five negative requests (registered email, registered phone, empty body, missing and invalid api-key); all passed in the Node.js stand-in.

## 8. Known issues

KI-DEF-021 (empty body SQL error), KI-SEC-012 (lets anyone with the app API key test whether an email or phone is registered).

## 9. Mobile integration

- Compare `code` as text: `String(code) === '1'` means available.
- Send `phone` without the leading 0 for a readable message.
- Do not call it without email or phone.

## 10. Technical review

Not reviewed.
