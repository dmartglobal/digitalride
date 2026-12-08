# CUS-AUTH-004 — Register Customer

| Item | Value |
| --- | --- |
| Functional group | 01.01 Customer: Authentication and Registration |
| Recovery batch | REC-B02 (first verified in the session 1 recovery, 2026-12-06) |
| Method and URL | `POST {base}/api/v1/customer/signup` |
| Authentication | Public: encrypted `api-key` header only (whitelisted name `signup`). Returns a new customer session token. |
| Source | `modules/v1/Customer/route.js:374-532` → `customer_model.js:26` (`check_unique`), `:202` (`insertData`), `:2404` (`add_device_info`), `:319` (`details`); referral branch: `config/common.js:1395` (`get_user_data_for_referral`), `:1369` (`get_referral_amount_settings`), `common.get_google_matrix`, `common.add_to_table`; baseline `4643e5c` |
| Status | **BACKEND_VERIFIED** (without the referral bonus branch, which is blocked by KI-DEF-002). Postman Desktop: passed in the technical lead's run (`4643e5c`); Saiful's run pending. Mobile: not tested. |

## 1. Business purpose

Creates a customer account and signs the customer in on the current device. The response carries the new customer's profile and a session token that the app uses for every protected customer endpoint.

Optionally records who referred the customer, which starts the referral bonus (business rules in `tbl_referral_bonus`, maintained in the admin panel).

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key: <encrypted API key>`, `Accept-Language: en` or `bn` |
| Required | `name`, `email`, `country_code`, `phone`, `device_type`, `device_token`, `device_name` |
| Optional | `os_version`, `uuid`, `ip`, `city_id`, `blood_group`, `profile_image`, `emergency_country_code` + `emergency_phone`, `current_latitude`, `current_longitude` |
| Conditional | `referral_code` makes `referral_code_user_id` required (the referrer's user id from CUS-AUTH-003) |

```json
{
    "name": "Recovery Test",
    "email": "recovery+12345678@example.test",
    "country_code": "+880",
    "phone": "1012345678",
    "device_type": "A",
    "device_token": "postman-device-token",
    "device_name": "Postman Test Device",
    "os_version": "14",
    "uuid": "postman-device-uuid",
    "city_id": "1"
}
```

## 3. Business logic (from the code)

1. The middleware checks the encrypted `api-key`. A body that cannot be decrypted returns `'0'` "Invalid parameters provided" (recovery fix from session 1).
2. Validation of the required fields; first failure returns `'0'` with its message.
3. A new 8-character alphanumeric referral code is generated.
4. `check_unique` in this order: email (customers only), phone (customers only, as a number), the new referral code (all users). First match: `'0'` "Sorry! <value> is already registered".
5. Insert into `tbl_user`: `name`, `email`, `country_code`, `phone` (number), `user_type = 'Customer'`, `login = 'Online'`, `last_login`, `insertdate`, `referral_code`, and the optional fields when present. `status` is not set: the column is a `NOT NULL` ENUM without a default, so non-strict MySQL stores its first value, `Active`. Without `city_id` the column default `0` applies.
6. `add_device_info`: deletes the user's `tbl_user_device` rows, inserts one row with a new 43-character token (`randomHash.sha256`, base64url) and the device fields.
7. The response is the full `tbl_user` row of the new customer (without `password`), plus `token`.
8. **Referral branch** (both `referral_code` and `referral_code_user_id`): reads the referrer by id. If no such user exists, it answers success without any referral record. If the referrer exists, it reads `tbl_referral_bonus` filtered by `city_id`, a column that does not exist (KI-DEF-002); the code then reads a property of an undefined result inside a database callback, which can stop the API process. When it works, it calls Google Distance Matrix and writes `tbl_referral_use`.

Source-confirmed rules: no OTP is checked (KI-SEC-011); the referral code sent is not checked against `referral_code_user_id`; the customer row is written before the referral branch runs.

## 4. Response

`code` is a **string**.

| Situation | HTTP | `code` | `message` (en) | `data` |
| --- | --- | --- | --- | --- |
| Success | 200 | `'1'` | "You have successfully signed up" | `tbl_user` row (40 fields, no `password`) + `token` |
| Email or phone already registered | 200 | `'0'` | "Sorry! <value> is already registered" | absent |
| Missing field | 200 | `'0'` | "The name field is required." etc. | absent |
| Insert or session failure | 200 | `'0'` | error message | absent |
| Missing or invalid `api-key` | 401 | `'-1'` | "Invalid api-key" | `""` |

## 5. Database

| Table | Operation | Verified 2026-12-08 |
| --- | --- | --- |
| `tbl_user` | Read (uniqueness), insert one row | One row per successful signup; `status` Active, `login` Online, `referral_code` 8 characters, `city_id` 1 when sent, 0 when omitted |
| `tbl_user_device` | Delete user's rows, insert one | Exactly one row per new customer, `user_type` Customer, `api_version` v1; stored token equals the returned token (SHA-256 prefix compared) |
| `tbl_referral_use` | Insert (referral branch only) | 0 rows: the branch was not reached |
| `tbl_referral_bonus` | Read (referral branch only) | Not reached (KI-DEF-002) |

Rejected requests (duplicates, validation, api-key) wrote no row.

## 6. External dependencies

Google Distance Matrix, referral branch only (not reachable locally: no internet, no key).

## 7. Test cases and results

Executed 2026-12-08 through the local gateway, baseline `4643e5c`. Earlier runs: 2026-12-06 (native) and 2026-12-07 (collection scripts); technical lead's Postman Desktop run on `4643e5c`.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| New customer | `'1'`, token, no password | `'1'`, token 43 characters, no `password`, 40 data fields; customer 16 | Pass |
| New customer with `city_id` 1 | `city_id` stored | `city_id` 1 (customer 17) | Pass |
| Duplicate email | `'0'`, no row | `'0'`, no row | Pass |
| Duplicate phone | `'0'`, no row | `'0'`, no row | Pass |
| Missing name | `'0'`, no row | `'0'` "The name field is required.", no row | Pass |
| `referral_code` without `referral_code_user_id` | `'0'` | `'0'` "The referral code user id field is required.", no row | Pass |
| `referral_code` with an unknown `referral_code_user_id` | Document actual | `'1'`, customer 19 created, no `tbl_referral_use` row | Recorded |
| `referral_code` with an existing referrer | Referral record | **Not executed**: can stop the API (KI-DEF-002, KI-DEF-010) | Blocked |
| Missing `api-key` | 401, `'-1'` | 401, `'-1'`, no row | Pass |
| Collection stand-in run | Register + 4 negatives | All passed; customer 18 | Pass |

## 8. Known issues

KI-DEF-002 and KI-DEF-010 (referral branch), KI-SEC-011 (no OTP on the server), KI-SEC-012 (full user row in the response; token stored in plain text), KI-DEF-008 (`'1'` here, `1` on login).

## 9. Mobile integration

- Store `data.token` as the customer session; send it encrypted in the `token` header.
- `code` is the string `'1'` here but the number `1` on login: compare as text.
- Send `city_id` (from APP-BOOT-003) if the app has it; otherwise the customer has city 0 (KI-Q-015).
- Do not send `referral_code` until the referral branch is recovered.

## 10. Technical review

Not reviewed.
