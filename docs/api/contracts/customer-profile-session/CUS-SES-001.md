# CUS-SES-001 — Update Device

| Item | Value |
| --- | --- |
| Functional group | 01.03 Customer: Device and Session Management |
| Recovery batch | REC-B03 |
| Method and URL | `POST {base}/api/v1/customer/update_device` |
| Authentication | API key + session token. Intended caller: a signed-in customer; role not enforced (KI-SEC-001). |
| Source | `modules/v1/Customer/route.js:742-790` → `customer_model.js:3049` (`update_device`); baseline `41a15ec` |
| Status | **BACKEND_VERIFIED** 2026-12-08 (native requests with DB verification and collection scripts in the Node.js stand-in). Postman Desktop run pending. Mobile: not tested. |

## 1. Business purpose

Refreshes the device and push-notification details on the signed-in customer's device row: the push `device_token`, platform, device name, UUID, OS version, model, IP and app version. Used when the push token rotates or the app is reinstalled. The session token is kept.

**PROPOSED** (mobile developers to confirm): background push-token refresh after sign-in.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key`, `token`, `Accept-Language` |
| Body (encrypted JSON) | required: `device_token`, `device_type`; optional: `device_name`, `uuid`, `os_version`, `model_name`, `ip`, `api_version` |

## 3. Business logic (from the code)

1. Middleware resolves `req.user_id` from the token.
2. Validation: `device_token` and `device_type` required, otherwise code `'0'` (string).
3. Builds a params object from the fields present and runs `UPDATE tbl_user_device SET ? WHERE user_id = '<user_id>'` **without a callback**, then immediately calls back with code `1`.
4. Because there is no callback, the response is sent before the update finishes and always reports success, even on error (KI-DEF-024).

## 4. Response

| Situation | HTTP | `code` | `message` (en) | `data` |
| --- | --- | --- | --- | --- |
| Device fields sent | 200 | `1` | "Device details updated successfully" | absent |
| Missing `device_token` or `device_type` | 200 | `'0'` | "The `<field>` field is required" | absent |
| Missing or invalid `token` | 401 | `'-1'` | "Invalid token" | `""` |

## 5. Database

| Table | Columns | Operation |
| --- | --- | --- |
| `tbl_user_device` | `device_type, device_token, device_name, uuid, os_version, model_name, ip, api_version` by `user_id` | Update (no callback) |

`os_version` is `varchar(8)`; in non-strict MySQL a longer value is silently truncated to 8 characters (runtime-confirmed). The customer's device row keeps its `token`, so the session still works.

## 6. External dependencies

None. (The push token stored here is used later by push services, which are not reached locally.)

## 7. Test cases and results

Executed 2026-12-08 through the local gateway, baseline `41a15ec`, synthetic customer 33.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Full device update | `1`, row updated, token kept | `1` (number); DB showed new `device_token`, `device_type`, `uuid`, `model_name`, `ip`, `api_version`; `token` unchanged | Pass |
| 12-char `os_version` | stored within `varchar(8)` | `1`; DB stored `12345678` (8 chars) | Pass (KI-DEF-015 class) |
| Missing `device_token` | `'0'` | `'0'` "The device token field is required" | Pass |
| `details` after update | still works | `1`, same token | Pass |
| Missing / invalid `token` | 401, `'-1'` | 401, `'-1'` | Pass |

Postman: `CUS-SES-001 — Update Device`, a missing-device-token negative, and two token negatives; all passed in the stand-in.

## 8. Known issues

KI-SEC-014, KI-DEF-024 (response sent before the write; success always reported).

## 9. Mobile integration

- The response is `{ code, message }` with no `data`.
- Code `1` does not guarantee the write succeeded (KI-DEF-024); treat it as "request accepted".
- `os_version` over 8 characters is truncated; send a short value (e.g. `14`, `17.1`).

## 10. Technical review

Not reviewed.

## 11. Post-recovery fix (REC-FIX-001, 2026-12-08)

After REC-FIX-001 `update_device` waits for the UPDATE and reports its result: success is still code `1`, but a genuine database error now returns code `0` instead of a false success (KI-DEF-024 resolved). The write is now guaranteed complete before the response. See `reports/REC-FIX-001_CUSTOMER_AUTH_FIXES.md`.
