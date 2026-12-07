# APP-BOOT-003 — Customer Service City List

| Item | Value |
| --- | --- |
| Functional group | 00 Application Bootstrap and Shared Services |
| Recovery batch | REC-B01 |
| Method and URL | `POST {base}/api/v1/customer/get_service_city_list` |
| Authentication | Public: encrypted `api-key` header only. No session token. |
| Source | `modules/v1/Customer/route.js:2250` → `config/common.js:1412` (`common.get_service_city_list`), commit `73ade41` |
| Status | **BACKEND_VERIFIED** 2026-12-07. Postman: ready, Desktop run pending. Mobile: not tested. |

## 1. Business purpose

Returns the cities where Digital Ride currently operates. Only cities the administrators have marked **Active** are listed, so the company controls where the service is offered without changing the apps. The city `id` is what other APIs use to link a user, fare or vehicle to a city (for example `city_id` on customer signup).

**PROPOSED** (mobile developers to confirm): the customer app shows this list on a city selection screen, or during registration, and sends the chosen `id` back in later requests.

Controlled by `tbl_city`: `name`, `name_bn` (Bangla name) and `status` (`Active`/`Inactive`), maintained by the administrators.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key: <encrypted API key>`, `Accept-Language: en` or `bn` |
| Body | Ignored (no validation rules). Send encrypted `{}`; an empty body also works. |

```json
{}
```

`Accept-Language` decides the language of the list and of the message. Without the header the server uses English.

## 3. Business logic (from the code)

1. The middleware checks the encrypted `api-key`; the endpoint is public.
2. The route decrypts the body and runs an empty validation.
3. With English: `SELECT id, name FROM tbl_city WHERE status = 'Active'`. With Bangla: `SELECT id, name_bn FROM tbl_city WHERE status = 'Active'`.
4. Rows found: code `1`, "Service city found", `data` = the rows.
5. No active city: code `1`, "Service city not found", no `data`.
6. Query error (also for a language other than `en` or `bn`, see KI-DEF-020): code `0`, "Error occured, try after some time."

## 4. Response

HTTP 200. `code` is a **number**. Decrypted (actual, local database):

English:

```json
{
    "code": 1,
    "message": "Service city found",
    "data": [
        { "id": 1, "name": "Dhaka" }
    ]
}
```

Bangla (`Accept-Language: bn`), note the key `name_bn`:

```json
{
    "code": 1,
    "message": "পরিষেবা শহর পাওয়া গেছে",
    "data": [
        { "id": 1, "name_bn": "ঢাকা" }
    ]
}
```

| Situation | HTTP | `code` | `data` |
| --- | --- | --- | --- |
| Active cities exist | 200 | `1` | Array of `{id, name}` (English) or `{id, name_bn}` (Bangla) |
| No active city | 200 | `1` | absent; message "Service city not found" |
| Query error / unsupported language | 200 | `0` | absent |
| Missing or invalid `api-key` | 401 | `"-1"` | `""` |

## 5. Database

| Table | Columns | Operation | Local data (2026-12-07) |
| --- | --- | --- | --- |
| `tbl_city` | `id`, `name`, `name_bn`, `status` | Read | 1 row: id 1, Dhaka / ঢাকা, Active |

Whether Dhaka is the complete list for the demonstration is a business decision (KI-Q-010). No data was changed.

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-07, Docker gateway `http://127.0.0.1:7071`, commit `73ade41`.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Valid, `en` | 200, code `1`, active cities with `name` | 200, `1` (number), `[{"id":1,"name":"Dhaka"}]` | Pass |
| Valid, `bn` | 200, code `1`, cities with `name_bn` | 200, `1`, `[{"id":1,"name_bn":"ঢাকা"}]` | Pass |
| No `Accept-Language` | English list | English list | Pass |
| Empty body / plain body | Body ignored | Same as valid | Pass |
| Missing `api-key` | 401, `-1` | 401, `"-1"` "Invalid api-key" | Pass |
| Invalid `api-key` | 401, `-1` | 401, `"-1"` "Invalid api-key" | Pass |
| Database | List equals active rows of `tbl_city` | Equal (1 active row) | Pass |

Not executed: "no active city" (would need a data change) and an unsupported locale. Both are read from the code.

Postman: `APP-BOOT-003 — Customer Service City List`, `... (Bangla)` and two negative requests; all tests passed in the Node.js harness, including the check that `code` stays a number. Postman Desktop run pending (KI-TOOL-004).

## 8. Known issues

KI-DEF-020: the Bangla response uses `name_bn` instead of `name`; empty list returns code `1`; other locales return code `0`.

## 9. Mobile integration

- Call with the API key only; send `Accept-Language` matching the app language.
- Read `name` in English and `name_bn` in Bangla.
- Treat a missing `data` as "no service city available".
- Compare `String(code) === '1'`.

## 10. Technical review

Not reviewed. Awaiting technical lead approval.
