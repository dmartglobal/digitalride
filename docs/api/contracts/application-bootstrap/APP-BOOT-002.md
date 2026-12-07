# APP-BOOT-002 — Driver API Version

| Item | Value |
| --- | --- |
| Functional group | 00 Application Bootstrap and Shared Services |
| Recovery batch | REC-B01 |
| Method and URL | `POST {base}/api/v1/driver/api_version` |
| Authentication | Public: encrypted `api-key` header only. No session token. |
| Source | `modules/v1/Driver/route.js:2440` → `config/common.js:1484` (`common.api_version`), commit `73ade41` |
| Status | **BACKEND_VERIFIED** 2026-12-07. Postman: ready, Desktop run pending. Mobile: not tested. |

## 1. Business purpose

The driver app asks the server which driver app version is current, so it can tell drivers to update. It is the driver-app twin of APP-BOOT-001 and uses the same backend function; only the column differs.

**PROPOSED:** called on the driver app's splash screen before login. The mobile developers must confirm.

Controlled by `tbl_api_version.driver_play_store`, maintained by the administrators.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key: <encrypted API key>`, `Accept-Language` optional (no effect) |
| Body | Ignored (no validation rules). Send encrypted `{}`; an empty body also works. |

```json
{}
```

## 3. Business logic (from the code)

1. The middleware checks the encrypted `api-key`; `api_version` is public, so no token is checked.
2. The route decrypts the body and runs an empty validation.
3. It sets the user type to `Driver`.
4. `common.api_version` runs `SELECT driver_play_store AS version FROM tbl_api_version` and returns the first row.
5. The response carries only `data` (KI-DEF-017).

## 4. Response

HTTP 200. Decrypted body (actual):

```json
{
    "data": {
        "version": "1.0.0"
    }
}
```

| Situation | HTTP | Decrypted response |
| --- | --- | --- |
| Version row exists | 200 | `{"data":{"version":"<driver_play_store>"}}`, no `code`, no `message` |
| `tbl_api_version` empty or query error | 200 | `{}` |
| Missing or invalid `api-key` | 401 | `{"code":"-1","message":"Invalid api-key","data":""}` |

## 5. Database

| Table | Columns | Operation | Local data (2026-12-07) |
| --- | --- | --- | --- |
| `tbl_api_version` | `driver_play_store` | Read (first row) | 1 row, `1.0.0` |

`ios_driver` is never returned (KI-DEF-017).

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-07, Docker gateway `http://127.0.0.1:7071`, commit `73ade41`.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Valid request (`en`) | 200, `data.version` = `driver_play_store` | 200, `{"data":{"version":"1.0.0"}}` | Pass |
| `bn` / no language / empty body / plain body | Same | Same | Pass |
| Missing `api-key` | 401, `-1` | 401, `-1` "Invalid api-key" | Pass |
| Invalid `api-key` | 401, `-1` | 401, `-1` "Invalid api-key" | Pass |
| Database | Value equals `driver_play_store`; no change | Equal; unchanged | Pass |

Postman: `APP-BOOT-002 — Driver API Version` and its two negative requests; all tests passed in the Node.js harness. Postman Desktop run pending (KI-TOOL-004).

## 8. Known issues

KI-DEF-017 (no `code`/`message`; iOS column unused).

## 9. Mobile integration

As APP-BOOT-001, in the driver app: API key only, read `data.version`, do not require `code`.

## 10. Technical review

Not reviewed. Awaiting technical lead approval.
