# APP-BOOT-001 — Customer API Version

| Item | Value |
| --- | --- |
| Functional group | 00 Application Bootstrap and Shared Services |
| Recovery batch | REC-B01 |
| Method and URL | `POST {base}/api/v1/customer/api_version` |
| Authentication | Public: encrypted `api-key` header only. No session token. |
| Source | `modules/v1/Customer/route.js:2392` → `config/common.js:1484` (`common.api_version`), commit `73ade41` |
| Status | **BACKEND_VERIFIED** 2026-12-07. Postman: ready, Desktop run pending. Mobile: not tested. |

## 1. Business purpose

The customer app asks the server which app version is current. The answer is the version number the company has published for the customer app on the Play Store, stored in the database. The app can compare it with its own version and tell the user to update.

How the app uses the answer (force update, optional prompt, or nothing) is decided in the mobile app, not in the backend. **PROPOSED:** the app calls this on the splash screen at start-up, before login. The mobile developers must confirm.

The value is controlled by the `customer_play_store` column of `tbl_api_version`, which the administrators maintain (the .NET admin panel or direct database update).

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key: <encrypted API key>`, `Accept-Language: en` (optional; has no effect here) |
| Body | Ignored. The route has no validation rules. Send the encrypted empty object `{}`, which is what the collection sends; an empty body also works. |

Readable request body (before encryption):

```json
{}
```

## 3. Business logic (from the code)

1. The middleware decrypts `api-key` and compares it with the server's API key. `api_version` is on the public list, so no token is checked.
2. The route decrypts the body (if any) and runs an empty validation.
3. It sets the user type to `Customer`.
4. `common.api_version` runs `SELECT customer_play_store AS version FROM tbl_api_version` and returns the first row.
5. The route sends `{ code, message, data }`, encrypted. `common.api_version` passes only the row, so `code` and `message` are undefined and are dropped from the JSON (KI-DEF-017).

## 4. Response

HTTP 200. Decrypted body (actual, local database):

```json
{
    "data": {
        "version": "1.0.0"
    }
}
```

| Situation | HTTP | Decrypted response |
| --- | --- | --- |
| Version row exists | 200 | `{"data":{"version":"<customer_play_store>"}}`. **No `code` and no `message`.** |
| `tbl_api_version` empty or query error | 200 | `{}` |
| Missing or invalid `api-key` | 401 | `{"code":"-1","message":"Invalid api-key","data":""}` |

The app must read `data.version` and must not require `code == 1` on this endpoint.

## 5. Database

| Table | Columns | Operation | Local data (2026-12-07) |
| --- | --- | --- | --- |
| `tbl_api_version` | `customer_play_store` | Read (first row, no `WHERE`) | 1 row, `1.0.0` |

`ios_customer` exists in the table but is never returned: an iOS customer app receives the Play Store value (KI-DEF-017).

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-07 against the Docker gateway `http://127.0.0.1:7071`, commit `73ade41`.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Valid request, `Accept-Language: en` | 200, `data.version` = `customer_play_store` | 200, `{"data":{"version":"1.0.0"}}` | Pass |
| `Accept-Language: bn` / no header | Same | Same | Pass |
| Empty body (no ciphertext) | Same | Same | Pass |
| Plain (unencrypted) body `{}` | Body ignored | Same; decryption error logged and ignored | Pass |
| Missing `api-key` | 401, `-1` | 401, `{"code":"-1","message":"Invalid api-key","data":""}` | Pass |
| Invalid `api-key` | 401, `-1` | 401, same | Pass |
| Database | Value equals `tbl_api_version.customer_play_store`; no row changed | `1.0.0` = `1.0.0`; table unchanged | Pass |

There is no "missing field" case: the endpoint has no required fields.

Postman: requests `APP-BOOT-001 — Customer API Version` and the two negative requests in `00 — Application Bootstrap and Shared Services`. The collection scripts were run in a Node.js stand-in for the Postman sandbox: all tests passed. A run in Postman Desktop is still required (KI-TOOL-004).

## 8. Known issues

- KI-DEF-017: no `code` or `message`; iOS version columns unused.
- KI-SEC-003 applies in general: public endpoints need only the API key that ships in the apps. Harmless here (read-only, non-sensitive).

## 9. Mobile integration

- Call before login with the API key only. Do not send a `token`.
- Read `data.version`. If `data` is missing, treat the version as unknown and do not block the user (PROPOSED behaviour; confirm with the mobile developers).
- Compare versions as text segments (`1.0.10` is newer than `1.0.9`).

## 10. Technical review

Not reviewed. Awaiting technical lead approval.
