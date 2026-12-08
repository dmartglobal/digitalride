# CUS-AUTH-005 — Customer Login

| Item | Value |
| --- | --- |
| Functional group | 01.01 Customer: Authentication and Registration |
| Recovery batch | REC-B02 (first verified in the session 1 recovery, 2026-12-06) |
| Method and URL | `POST {base}/api/v1/customer/login` |
| Authentication | Public: encrypted `api-key` header only (whitelisted name `login`). Returns a new customer session token. |
| Source | `modules/v1/Customer/route.js:535-585` → `customer_model.js:256` (`login`), `:2404` (`add_device_info`), `:319` (`details`), `:3017` (`update_customer`); baseline `4643e5c` |
| Status | **BACKEND_VERIFIED**. Postman Desktop: passed in the technical lead's run (`4643e5c`); Saiful's run pending. Mobile: not tested. |

## 1. Business purpose

Signs an existing customer in on a device, by phone number or by email, and returns the profile and a new session token. Signing in on a device ends the customer's session on any other device.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key: <encrypted API key>`, `Accept-Language: en` or `bn` |
| Required | `device_type`, `device_token`, `os_version`, `device_name`, and either `email`, or `country_code` + `phone` |
| Optional | `uuid`, `ip` |

```json
{
    "country_code": "+880",
    "phone": "1012345678",
    "device_type": "A",
    "device_token": "postman-device-token",
    "device_name": "Postman Test Device",
    "os_version": "14",
    "uuid": "postman-device-uuid"
}
```

## 3. Business logic (from the code)

1. The middleware checks the encrypted `api-key`.
2. If `email` is a non-blank string, the login is by email (trimmed); otherwise `phone` and `country_code` are required. Device fields are required either way.
3. Lookup with placeholders: `user_type = 'Customer'` and the email, or the `country_code` and `phone` (as a number, so a leading 0 is dropped). Email comparison is case-insensitive (collation).
4. Not found: `'11'` "This customer is not register". The same answer is given when the query fails (KI-DEF-022).
5. Found but `status` is not `Active` (Inactive, Deleted, Not Approved): `'3'` "Your account has been inactivated…".
6. Active: `add_device_info` deletes **all** of the customer's `tbl_user_device` rows and inserts one with a new token. The previous token stops working at once.
7. The profile is read; if `name` is empty the code is `12` (message key `text_customer_detail_found`, untranslated: KI-DEF-009), otherwise `1` "Login successfully". `last_login` and `login = 'Online'` are updated.

No OTP or password is checked (KI-SEC-011).

## 4. Response

`code` is a **number** on success (`1`, `12`) and a **string** otherwise.

| Situation | HTTP | `code` | `message` (en) | `data` |
| --- | --- | --- | --- | --- |
| Success | 200 | `1` | "Login successfully" | `tbl_user` row (no `password`) + `token` |
| Success, customer without name | 200 | `12` | `text_customer_detail_found` | same |
| Not registered (or query error) | 200 | `'11'` | "This customer is not register" | absent |
| Not active | 200 | `'3'` | "Your account has been inactivated. Please contact to admin…" | absent |
| Missing field | 200 | `'0'` | "The os version field is required" etc. | absent |
| Session could not be created | 200 | `0` | "Error occured, try after some time." | absent |
| Missing or invalid `api-key` | 401 | `'-1'` | "Invalid api-key" | `""` |

## 5. Database

| Table | Operation | Verified 2026-12-08 |
| --- | --- | --- |
| `tbl_user` | Read; update `last_login`, `login` | Customer 16: `login` Online |
| `tbl_user_device` | Delete the customer's rows, insert one | After signup and 5 logins: exactly 1 row; its token equals the last returned token |

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-08 through the local gateway, baseline `4643e5c`, synthetic customer 16. Tokens compared only as SHA-256 prefixes.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Login by phone | `1`, token | `1` (number), token 43 characters, same customer id | Pass |
| Login by email | `1`, new token | `1`, token different from the phone login | Pass |
| Previous token after a new login | Rejected | `customer/details` with the phone-login token: HTTP 401 "Invalid token" | Pass |
| Current token | Accepted | `customer/details` with the email-login token: `1`, customer 16 | Pass |
| Phone with a leading 0 | Document actual | `1`, same customer | Recorded |
| Email upper case with spaces | Document actual | `1`, same customer | Recorded |
| Wrong country code | `'11'` | `'11'` | Pass |
| Unregistered email | `'11'` | `'11'` | Pass |
| Unregistered, Bangla | Bangla message | `'11'` "এই গ্রাহক নিবন্ধিত নয় " | Pass |
| Missing `os_version` | `'0'` | `'0'` "The os version field is required" | Pass |
| Neither phone nor email | `'0'` | `'0'` "The phone field is required" | Pass |
| Missing `api-key` | 401, `'-1'` | 401, `'-1'` | Pass |
| Inactive customer | `'3'` | **Not executed**: needs a status change in the data (approval) | Open |
| Customer without name | `12` | **Not executed**: signup requires a name; needs a data change | Open |
| Collection stand-in run | Phone and email login + 5 negatives | All passed | Pass |

Customer/driver session isolation: the middleware accepts a customer token on driver endpoints and the reverse (KI-SEC-001). Not re-tested here; driver login is REC-B04.

## 8. Known issues

KI-SEC-011 (no OTP or password), KI-SEC-012 (full user row; plain-text token), KI-SEC-001 (role not enforced), KI-DEF-008 (number code), KI-DEF-009 (`12` message), KI-DEF-022 (query error reported as `'11'`).

## 9. Mobile integration

- Compare `code` as text; treat `12` as success that needs the profile completed.
- Replace the stored token after every login; a login on another device signs this one out.
- Send `phone` without the leading 0 (both forms work).

## 10. Technical review

Not reviewed.
