# Mobile Handover — REC-B01 Application Bootstrap

For: customer app and driver app developers. Prepared 2026-12-07, backend commit `73ade41`, local Docker stack.

**Status: backend-verified, not yet reviewed by the technical lead, not yet tested in the apps.** Saiful will confirm each endpoint with you; please report results with the feedback format in `MOBILE_INTEGRATION_GUIDE.md` section 8.

## Endpoints

| API ID | App | Endpoint | Backend status | Ready for you to integrate |
| --- | --- | --- | --- | --- |
| APP-BOOT-001 | Customer | `POST /api/v1/customer/api_version` | BACKEND_VERIFIED | Yes, after technical lead review |
| APP-BOOT-002 | Driver | `POST /api/v1/driver/api_version` | BACKEND_VERIFIED | Yes, after technical lead review |
| APP-BOOT-003 | Customer | `POST /api/v1/customer/get_service_city_list` | BACKEND_VERIFIED | Yes, after technical lead review |
| APP-BOOT-004 | Driver | `POST /api/v1/driver/get_service_city_list` | BACKEND_VERIFIED | Yes, after technical lead review |
| APP-BOOT-005 | Customer | `POST /api/v1/customer/terms_and_condition` | BLOCKED | **No.** No terms text in the database; Bangla column missing |

All five are public: send the encrypted `api-key` header, no `token`. Full contracts: `docs/api/contracts/application-bootstrap/`.

## Request format (all five)

| Header | Value |
| --- | --- |
| `Content-Type` | `text/plain` |
| `api-key` | encrypted app API key |
| `Accept-Language` | `en` or `bn` (used by city list and terms) |

Body: no fields are required and the body is ignored. Send the encrypted empty object:

```json
{}
```

Encryption is unchanged from the existing apps: AES-256-CBC, PKCS7, Base64; key = first 32 characters of the hex SHA-256 of `KEY`; IV = the 16-character `IV`. Responses are a JSON string holding Base64 ciphertext; decrypt it to get the object below. Local `KEY`, `IV` and `API_KEY` values come privately from the technical lead.

## Responses (actual, local synthetic database)

### API version (APP-BOOT-001 customer, APP-BOOT-002 driver)

```json
{ "data": { "version": "1.0.0" } }
```

- **There is no `code` and no `message`** in this response. Read `data.version`; do not require `code == 1`.
- If the server has no version configured the response is `{}`.
- iOS apps receive the same (Play Store) value.

### Service city list (APP-BOOT-003 customer, APP-BOOT-004 driver)

English:

```json
{ "code": 1, "message": "Service city found", "data": [ { "id": 1, "name": "Dhaka" } ] }
```

Bangla (`Accept-Language: bn`), the key is **`name_bn`**:

```json
{ "code": 1, "message": "পরিষেবা শহর পাওয়া গেছে", "data": [ { "id": 1, "name_bn": "ঢাকা" } ] }
```

- `code` is a number here; compare `String(code) === '1'`.
- No active city: code `1` with no `data`.
- The local database lists only Dhaka. The demonstration list is still to be confirmed by the business.

### Terms and conditions (APP-BOOT-005), not ready

Today: English returns `{"code":"1","message":"Complain added successfully."}` with no `data`; Bangla, or no `Accept-Language`, returns code `"0"`. When fixed, the content will be in `data.title` and `data.contents`. Send exactly `en` for English: `en-US` selects Bangla.

### Errors (all five)

Missing or wrong API key: HTTP 401, `{"code":"-1","message":"Invalid api-key","data":""}`.

## Connectivity

The backend runs on the developer computer at `http://127.0.0.1:7071/api/v1`. That address works only on that computer. See `MOBILE_INTEGRATION_GUIDE.md` section 2: Android emulator `10.0.2.2`, USB device with `adb reverse` (proposals, to be confirmed); Wi-Fi or public exposure is not approved.

## Please confirm

1. When each app calls these endpoints (splash, registration, settings) and what it does with the version.
2. Whether the apps read `code` on `api_version` today.
3. Which key the Bangla city list is read from (`name` or `name_bn`).
4. Which `Accept-Language` value the apps send (`en`, `en-US`, `bn`, none).
5. Test result per endpoint: device or emulator, app version, pass or the problem.
