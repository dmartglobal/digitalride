# APP-BOOT-004 — Driver Service City List

| Item | Value |
| --- | --- |
| Functional group | 00 Application Bootstrap and Shared Services |
| Recovery batch | REC-B01 |
| Method and URL | `POST {base}/api/v1/driver/get_service_city_list` |
| Authentication | Public: encrypted `api-key` header only. No session token. |
| Source | `modules/v1/Driver/route.js:2223` → `config/common.js:1412` (`common.get_service_city_list`), commit `73ade41` |
| Status | **BACKEND_VERIFIED** 2026-12-07. Postman: ready, Desktop run pending. Mobile: not tested. |

## 1. Business purpose

The same list of active service cities as APP-BOOT-003, for the driver app. Drivers work in a city the company serves; the city `id` links the driver to that city's fares and vehicles.

**PROPOSED** (mobile developers to confirm): shown during driver registration or profile setup.

Controlled by `tbl_city` (`name`, `name_bn`, `status`), maintained by the administrators. Customer and driver lists always match because both call the same function.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key: <encrypted API key>`, `Accept-Language: en` or `bn` |
| Body | Ignored. Send encrypted `{}`; an empty body also works. |

```json
{}
```

## 3. Business logic (from the code)

Identical to APP-BOOT-003: active cities from `tbl_city`, `name` in English, `name_bn` in Bangla; code `1` also when the list is empty; code `0` on query error.

## 4. Response

HTTP 200, `code` is a number. Decrypted (actual):

```json
{
    "code": 1,
    "message": "Service city found",
    "data": [
        { "id": 1, "name": "Dhaka" }
    ]
}
```

With `Accept-Language: bn`: `{"code":1,"message":"পরিষেবা শহর পাওয়া গেছে","data":[{"id":1,"name_bn":"ঢাকা"}]}`.

| Situation | HTTP | `code` | `data` |
| --- | --- | --- | --- |
| Active cities exist | 200 | `1` | `{id, name}` or `{id, name_bn}` |
| No active city | 200 | `1` | absent |
| Query error / unsupported language | 200 | `0` | absent |
| Missing or invalid `api-key` | 401 | `"-1"` | `""` |

## 5. Database

| Table | Columns | Operation | Local data (2026-12-07) |
| --- | --- | --- | --- |
| `tbl_city` | `id`, `name`, `name_bn`, `status` | Read | 1 active row (Dhaka) |

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-07, Docker gateway `http://127.0.0.1:7071`, commit `73ade41`.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Valid, `en` | 200, `1`, `{id, name}` | 200, `1` (number), `[{"id":1,"name":"Dhaka"}]` | Pass |
| Valid, `bn` | 200, `1`, `{id, name_bn}` | 200, `1`, `[{"id":1,"name_bn":"ঢাকা"}]` | Pass |
| No language / empty body / plain body | English list | English list | Pass |
| Missing `api-key` | 401, `-1` | 401, `"-1"` | Pass |
| Invalid `api-key` | 401, `-1` | 401, `"-1"` | Pass |
| Database | Equals active rows of `tbl_city` | Equal | Pass |

Postman: `APP-BOOT-004 — Driver Service City List` and two negative requests; all tests passed in the Node.js harness. Postman Desktop run pending (KI-TOOL-004).

## 8. Known issues

KI-DEF-020 (Bangla key `name_bn`; empty list code `1`; other locales code `0`).

## 9. Mobile integration

As APP-BOOT-003, in the driver app.

## 10. Technical review

Not reviewed. Awaiting technical lead approval.
