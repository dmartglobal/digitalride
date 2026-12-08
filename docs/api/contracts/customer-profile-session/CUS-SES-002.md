# CUS-SES-002 — Update UUID

| Item | Value |
| --- | --- |
| Functional group | 01.03 Customer: Device and Session Management |
| Recovery batch | REC-B03 |
| Method and URL | `POST {base}/api/v1/customer/update_uuid` |
| Authentication | API key + session token. Intended caller: a signed-in customer; role not enforced (KI-SEC-001). |
| Source | `modules/v1/Customer/route.js:2692-2730` → `config/common.js:1672` (`update_uuid`); baseline `41a15ec` |
| Status | **BACKEND_VERIFIED** 2026-12-08 (native requests with DB verification and collection scripts in the Node.js stand-in). Postman Desktop run pending. Mobile: not tested. |

## 1. Business purpose

Stores the device UUID on the signed-in customer's device row. A small background call, separate from `update_device`, that the app uses to set or correct the device identifier.

**PROPOSED** (mobile developers to confirm): background device-id set after sign-in.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key`, `token`, `Accept-Language` |
| Body (encrypted JSON) | required: `uuid` |

## 3. Business logic (from the code)

1. Middleware resolves `req.user_id` from the token.
2. Validation: `uuid` required, otherwise code `'0'` (string).
3. `update_uuid` runs `UPDATE tbl_user_device SET ? WHERE user_id = ?` with `{ uuid }` and the user id (parameterised).
4. Success: code `1` (number), `data` = `'success'`. Query error: code `2` (number), `data` = `'error'`.
5. The `message` is `t(req.uuid)` — the uuid string itself, because there is no translation for it (KI-DEF-026). It is not a status message.

## 4. Response

| Situation | HTTP | `code` | `message` (en) | `data` |
| --- | --- | --- | --- | --- |
| UUID stored | 200 | `1` | the uuid value (KI-DEF-026) | `"success"` |
| Query error | 200 | `2` | the uuid value | `"error"` |
| Missing `uuid` | 200 | `'0'` | "The uuid field is required" | absent |
| Missing or invalid `token` | 401 | `'-1'` | "Invalid token" | `""` |

## 5. Database

| Table | Columns | Operation |
| --- | --- | --- |
| `tbl_user_device` | `uuid` by `user_id` | Update (parameterised) |

Note: the update has no `user_type` filter, so it changes the matching `user_id` row; one device row per customer exists in practice.

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-08 through the local gateway, baseline `41a15ec`, synthetic customer 33.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| New uuid | `1`, data `success`, uuid stored | `1` (number), `data` `"success"`; DB `uuid` updated | Pass |
| Response `message` | the uuid string | message equalled the uuid (KI-DEF-026) | Recorded |
| Missing `uuid` | `'0'` | `'0'` "The uuid field is required" | Pass |
| Missing / invalid `token` | 401, `'-1'` | 401, `'-1'` | Pass |

Postman: `CUS-SES-002 — Update UUID`, a missing-uuid negative, and two token negatives; all passed in the stand-in.

## 8. Known issues

KI-SEC-014, KI-DEF-026 (`message` is the uuid, not a status).

## 9. Mobile integration

- Read status from `code` (`1`) and `data` (`"success"`), not from `message`.
- The call changes only the UUID; use `update_device` for the push token and other fields.

## 10. Technical review

Not reviewed.

## 11. Post-recovery fix (REC-FIX-001, 2026-12-08)

After REC-FIX-001 the response `message` is a real status string ("Device details updated successfully") instead of the uuid value; `code` (`1`) and `data` (`"success"`) are unchanged (KI-DEF-026 resolved). See `reports/REC-FIX-001_CUSTOMER_AUTH_FIXES.md`.
