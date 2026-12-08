# CUS-AUTH-001 — Request OTP

| Item | Value |
| --- | --- |
| Functional group | 01.01 Customer: Authentication and Registration |
| Recovery batch | REC-B02 |
| Method and URL | `POST {base}/api/v1/customer/otp_verification` |
| Authentication | Public: encrypted `api-key` header only (whitelisted name `otp_verification`). No session token. |
| Source | `modules/v1/Customer/route.js:19-155` (anonymous handler) → `config/common.js:1335` (`get_static_otp`), `config/common.js:248` (`send_sms`); baseline `4643e5c` |
| Status | **BLOCKED** 2026-12-08: OTP issuance needs an approved static test number (`tbl_static_otp` is empty) or the production SMS providers, which local testing must not contact. Validation and api-key behaviour verified. Postman: ready. Mobile: not tested. |

## 1. Business purpose

Sends a 4-digit one-time password to a customer's phone before registration or login, so the app can confirm the customer owns the number.

Source-confirmed: the server does **not** verify the OTP later. It returns the OTP in the response, and no customer endpoint takes an OTP field. The comparison happens only in the app (KI-SEC-011).

**PROPOSED** (mobile developers to confirm): called from the phone-number screen before `verification`, `signup` or `login`.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key: <encrypted API key>`, `Accept-Language: en` or `bn` |
| Body (encrypted JSON) | `country_code` (required, for example `+880`), `phone` (required, national number without the leading 0) |

```json
{
    "country_code": "+880",
    "phone": "1099999999"
}
```

## 3. Business logic (from the code)

1. The middleware checks the encrypted `api-key`.
2. Validation: `country_code` and `phone` required, otherwise code `'0'` with the first validation message.
3. `get_static_otp` looks for a `tbl_static_otp` row with this `country_code`, `phone` (as a number) and `user_type = 'customer'`.
4. **Static number found:** code `'1'`, `data.otp = "1234"`. No SMS. The `otp` column of the row is not used.
5. **Not found (or the lookup fails):** a random 4-digit OTP is generated and `send_sms` is called:
   - numbers starting `13` or `17` go to the Grameenphone API;
   - every other number goes to SSL Wireless.
   Both are production endpoints with hard-coded credentials (KI-SEC-005, KI-SEC-006).
6. SMS accepted: code `'1'` with `data.otp` = the generated OTP. SMS failed: code `'0'` "Sorry! The sms could not be sent".

No row is written. A commented-out older version listed static numbers in the code (KI-SEC-013).

## 4. Response

`code` is a **string**.

| Situation | HTTP | `code` | `message` (en) | `data` |
| --- | --- | --- | --- | --- |
| Static number | 200 | `'1'` | "OTP sent successfully" | `{ "otp": "1234" }` |
| SMS sent | 200 | `'1'` | "OTP sent successfully" | `{ "otp": "<4 digits>" }` |
| SMS failed | 200 | `'0'` | "Sorry! The sms could not be sent" | absent |
| Missing field | 200 | `'0'` | "The phone field is required." / "The country code field is required." | absent |
| Missing or invalid `api-key` | 401 | `'-1'` | "Invalid api-key" | `""` |

## 5. Database

| Table | Columns | Operation | Local state (2026-12-08) |
| --- | --- | --- | --- |
| `tbl_static_otp` | `country_code`, `phone`, `user_type` | Read | **0 rows**. Not written by any code in this repository (KI-DEP-007). |

## 6. External dependencies

| Dependency | When | Local behaviour |
| --- | --- | --- |
| Grameenphone SMS API (production) | Non-static numbers starting 13 or 17 | Unreachable: the API container is on an internal Docker network (`Internal: true`, checked 2026-12-08). Not executed. |
| SSL Wireless SMS API (production) | Other non-static numbers | Same. Not executed. |

## 7. Test cases and results

Executed 2026-12-08 through the local gateway, baseline `4643e5c`, synthetic values.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Static number | `'1'`, `data.otp` = `1234` | Not executed: no approved static number | **Blocked** (KI-DEP-007) |
| Non-static number | Would call the SMS provider | Not executed by design | **Blocked** (production SMS) |
| Missing `phone` | `'0'` | `'0'` "The phone field is required." | Pass |
| Missing `country_code` | `'0'` | `'0'` "The country code field is required." | Pass |
| Empty body | `'0'` | `'0'` "The country code field is required." | Pass |
| Missing `api-key` | 401, `'-1'` | 401, `'-1'` | Pass |
| Invalid `api-key` | 401, `'-1'` | 401, `'-1'` | Pass |
| Database | No change | No change | Pass |

Postman: `CUS-AUTH-001 — Request OTP (Static Test Number)` is skipped (not failed) until `static_otp_country_code` and `static_otp_phone` are set (`X-DR-Requires`). Set them only to a number that has a `tbl_static_otp` row for `customer`. Four negative requests run always.

## 8. Known issues

KI-SEC-010 (SMS abuse, no rate limit), KI-SEC-011 (OTP returned to the client, not checked by the server), KI-SEC-005 and KI-SEC-006 (production SMS credentials and URLs), KI-SEC-013 (phone numbers in commented-out code), KI-DEP-007 (no static numbers).

## 9. Unblocking (needs approval)

| Option | What it needs | Effect |
| --- | --- | --- |
| A. Approved static test numbers (recommended for local and demo) | Technical lead approves a short list of synthetic numbers (for example in the unallocated `10` range) and a data script inserting them into `tbl_static_otp` for `customer` (and `driver` for REC-B04) | OTP flow testable with no SMS. Data change only; no code change |
| B. SMS sandbox | A provider test account and a code or configuration change (the URLs are hard-coded) | Real SMS path testable. Code change: needs approval |

## 10. Mobile integration

- Send `country_code` with `+` and `phone` without the leading 0; the server stores and compares `phone` as a number.
- The app receives the OTP in `data.otp` and must compare it itself (existing behaviour). Do not display it.
- Treat `'0'` as "SMS could not be sent".

## 11. Technical review

Not reviewed.
