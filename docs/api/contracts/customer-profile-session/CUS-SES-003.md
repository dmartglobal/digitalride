# CUS-SES-003 — Update Location

| Item | Value |
| --- | --- |
| Functional group | 01.03 Customer: Device and Session Management |
| Recovery batch | REC-B03 |
| Method and URL | `POST {base}/api/v1/customer/update_location` |
| Authentication | API key + session token. Intended caller: a signed-in customer; role not enforced (KI-SEC-001). |
| Source | `modules/v1/Customer/route.js:697-741` → `customer_model.js:3028` (`update_location`); baseline `41a15ec` |
| Status | **BACKEND_VERIFIED** 2026-12-08 (native requests with DB verification and collection scripts in the Node.js stand-in). Postman Desktop run pending. Mobile: not tested. |

## 1. Business purpose

Stores the signed-in customer's last known location (free-text `location` and `latitude`/`longitude`) on the `tbl_user` row. The app sends it in the background so the home map and booking flow can start from the customer's position.

**PROPOSED** (mobile developers to confirm): background location update on the home map.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key`, `token`, `Accept-Language` |
| Body (encrypted JSON) | optional: `location`, `latitude`, `longitude` (at least one required in practice) |

## 3. Business logic (from the code)

1. Middleware resolves `req.user_id` from the token.
2. Validation rules are empty, so the body is not validated.
3. Builds a params object from whichever of `location`, `latitude`, `longitude` are present and non-empty, then runs `UPDATE tbl_user SET ? WHERE id = '<user_id>'`.
4. Success: code `1` (number), `data` echoes the stored fields. Query error: code `0` (number) "Location not updated."
5. With no field present, the params object is empty, producing `SET` with nothing: an SQL syntax error returned as code `0` (KI-DEF-025).

The values are stored as sent; there is no numeric check, and `latitude`/`longitude` are `varchar(13)`, so a longer value is silently truncated.

## 4. Response

| Situation | HTTP | `code` | `message` (en) | `data` |
| --- | --- | --- | --- | --- |
| At least one field sent | 200 | `1` | "Location updated successfully" | the fields that were stored |
| No field sent | 200 | `0` | "Location not updated." | absent |
| Missing or invalid `token` | 401 | `'-1'` | "Invalid token" | `""` |

## 5. Database

| Table | Columns | Operation |
| --- | --- | --- |
| `tbl_user` | `location, latitude, longitude` by `id` | Update |

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-08 through the local gateway, baseline `41a15ec`, synthetic customer 33.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| location + lat + long | `1`, all stored | `1` (number); DB showed all three | Pass |
| latitude only | `1`, only latitude changed | `1`; DB latitude updated | Pass |
| 16-char latitude | stored within `varchar(13)` | `1`; DB stored 13 chars | Pass (truncation) |
| Empty body | `0` | `0` (number) "Location not updated." | Pass (KI-DEF-025) |
| Non-numeric latitude (`abc`) | document actual | `1`; stored `abc` (no numeric check) | Recorded |
| Missing / invalid `token` | 401, `'-1'` | 401, `'-1'` | Pass |

Postman: `CUS-SES-003 — Update Location`, an empty-body negative, and two token negatives; all passed in the stand-in.

## 8. Known issues

KI-SEC-014, KI-SEC-015 (a deactivated account can still write location — runtime-confirmed on a fixture), KI-DEF-025 (empty body fails in SQL).

## 9. Mobile integration

- Always send at least one of `location`, `latitude`, `longitude`; an empty body returns code `0`.
- `latitude`/`longitude` are `varchar(13)`; round coordinates to fit (6 decimal places is within the limit).
- No server-side numeric validation; send well-formed values.

## 10. Technical review

Not reviewed.

## 11. Post-recovery fix (REC-FIX-001, 2026-12-08)

After REC-FIX-001 an empty body returns the same code `0` "Location not updated." without running an invalid SQL statement (KI-DEF-025 resolved). A deactivated account can no longer write location: the middleware rejects it with 401 (KI-SEC-015 resolved). See `reports/REC-FIX-001_CUSTOMER_AUTH_FIXES.md`.
