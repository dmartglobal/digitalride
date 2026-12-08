# CUS-PRO-002 — Edit Profile

| Item | Value |
| --- | --- |
| Functional group | 01.02 Customer: Profile and Account |
| Recovery batch | REC-B03 |
| Method and URL | `POST {base}/api/v1/customer/edit_profile` |
| Authentication | API key + session token. Intended caller: a signed-in customer; role not enforced (KI-SEC-001). |
| Source | `modules/v1/Customer/route.js:633-696` → `customer_model.js:26` (`check_unique`), `:2885` (`edit_profile`); baseline `41a15ec` |
| Status | **BACKEND_VERIFIED** 2026-12-08 (native requests with DB verification and collection scripts in the Node.js stand-in). Postman Desktop run pending. Mobile: not tested. |

## 1. Business purpose

Updates the signed-in customer's name, email, phone and emergency contact (and optionally the profile image). The account is identified by the session token; the body carries the new values.

**PROPOSED** (mobile developers to confirm): the edit-profile screen.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key`, `token`, `Accept-Language` |
| Body (encrypted JSON) | required: `name`, `email`, `country_code`, `phone`, `emergency_country_code`, `emergency_phone`; optional: `profile_image` |

```json
{
    "name": "Recovery Customer Edited",
    "email": "<synthetic .test email>",
    "country_code": "+880",
    "phone": "<synthetic phone>",
    "emergency_country_code": "+880",
    "emergency_phone": "<synthetic phone>"
}
```

## 3. Business logic (from the code)

1. Middleware resolves `req.user_id` from the token.
2. Validation: all six fields required, otherwise code `'0'` (string) with the field message.
3. `check_unique({email, phone}, 'edit', user_id)` runs `SELECT * FROM tbl_user WHERE id != '<user_id>' AND user_type = 'Customer' AND email = ?` (then the same for `phone`). A match on another customer returns code `'0'` (string) "Sorry! `<value>` is already registered". The value comparison follows the column collation, so case and a leading `0` on the phone are normalised the same way as elsewhere.
4. On success, `edit_profile` runs `UPDATE tbl_user SET ? WHERE id = '<user_id>'` with `name, email, country_code, phone (parseInt), emergency_country_code, emergency_phone (parseInt)` and `profile_image` when provided, then reloads via `details`.
5. Returns code `1` (number) with the updated profile; `0` (number) "Profile not updated successfully" on a query error.

There is no email-format check (KI-DEF-028) and no re-verification of the new email or phone (KI-SEC-016).

## 4. Response

| Situation | HTTP | `code` | `message` (en) | `data` |
| --- | --- | --- | --- | --- |
| Updated | 200 | `1` | "Profile updated successfully" | updated `tbl_user` row (no password) |
| Email or phone belongs to another customer | 200 | `'0'` | "Sorry! `<value>` is already registered" | absent |
| Missing a required field | 200 | `'0'` | "The `<field>` field is required" | absent |
| Update failed (e.g. non-numeric `emergency_phone`) | 200 | `0` | "Profile not updated successfully" | absent |
| Missing or invalid `token` | 401 | `'-1'` | "Invalid token" | `""` |

## 5. Database

| Table | Columns | Operation |
| --- | --- | --- |
| `tbl_user` | `name, email, country_code, phone, emergency_country_code, emergency_phone, profile_image` | Read (uniqueness, reload) and update |

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-08 through the local gateway, baseline `41a15ec`, synthetic customer 33. Email and phone were restored to the registered values after the rejection tests.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| New name + emergency contact | `1`, updated row | `1` (number); DB showed the new name, `emergency_country_code = +880` | Pass |
| Phone with leading `0` | stored normalised | `1`; DB stored the phone without the leading `0` (`parseInt`) | Pass |
| Email of another customer | `'0'` | `'0'` "Sorry! ... already registered" | Pass |
| Same email upper-case | document actual | `'0'` (matched; collation) | Recorded (KI-Q-014) |
| Phone of another customer | `'0'` | `'0'` already registered | Pass |
| Missing `name` | `'0'` | `'0'` "The name field is required" | Pass |
| Missing `emergency_phone` | `'0'` | `'0'` "The emergency phone field is required" | Pass |
| Non-numeric `emergency_phone` | update fails | `0` (number) "Profile not updated successfully" | Pass |
| Invalid email format (`not-an-email`) | document actual | `1`; stored as-is (KI-DEF-028) | Recorded |
| After rejected edits | no change | DB `email`/`phone` unchanged | Pass |
| Missing / invalid `token` | 401, `'-1'` | 401, `'-1'` | Pass |

Postman: `CUS-PRO-002 — Edit Profile`, a missing-name negative, and two token negatives; all passed in the stand-in.

## 8. Known issues

KI-SEC-001, KI-SEC-014, KI-SEC-016 (email/phone change without re-verification), KI-DEF-023 (image path), KI-DEF-028 (no email-format check).

## 9. Mobile integration

- Compare `code` as text: `1` (number) and `'0'`/`'-1'` (string) both occur.
- All six fields must be sent on every edit, or the update is rejected; send the current values for fields the user did not change.
- `emergency_phone` and `phone` are stored through `parseInt`: a leading `0` is dropped; non-numeric text makes the update fail with code `0`.

## 10. Technical review

Not reviewed.

## 11. Post-recovery fix (REC-FIX-001, 2026-12-08)

After REC-FIX-001 the `email` rule is `required|email`: a malformed email returns code `'0'` "The email must be a valid email address." instead of being stored (KI-DEF-028 resolved). The success path is unchanged. See `reports/REC-FIX-001_CUSTOMER_AUTH_FIXES.md`.
