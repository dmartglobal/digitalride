# Mobile API configuration (legacy contract, Release 1)

For: Android and iOS developers of the DigitalRide customer and driver apps.

This document describes the contract **as the backend implements it** at release `629690d` (backend code as of `d18feab`). It has been checked against the backend source and the committed Postman scripts.

The technical lead confirmed it on staging on 15 Dec 2026. Authenticated, encrypted requests made from the VPS itself returned the responses in §6 for all four endpoints, and a review against the contract found them correct.

External HTTPS access is active. The technical lead's 9 unauthenticated external checks passed, with SSL certificate verification: the four Release 1 endpoints returned 401, and five blocked endpoints returned 403. The first authenticated external request also succeeded: the technical lead ran `APP-BOOT-001 — Customer API Version` (row P1) against live staging from Postman Desktop on 15 Dec 2026: HTTP 200 OK in 72 ms, api-key authentication succeeded, the encrypted response decrypted, and it returned API version `1.0.0`. The remaining authenticated Postman Desktop tests and all testing from the apps are still pending.

It has **not** been checked against the mobile app source code; open questions are listed in §9. No credential values appear here.

## 1. Staging endpoint

| Item | Value |
| --- | --- |
| Base URL | `https://stagingapi.digitalrideglobal.com/api/v1` |
| URL form | `<base URL>/<module>/<endpoint>`, for example `<base URL>/customer/api_version` |
| Method | `POST` only. Any other method gets HTTP 405 from the staging gateway. |
| Path rules | Exact, lower-case path. No trailing slash, no query string (`?…`), no percent-encoding, no `//`. Anything else gets HTTP 403. |
| Request body limit | 256 KiB at the gateway (Release 1 bodies are tiny) |

The four Release 1 paths: `/customer/api_version`, `/customer/get_service_city_list`, `/driver/api_version`, `/driver/get_service_city_list`.

## 2. Request headers

| Header | Value | Required |
| --- | --- | --- |
| `Content-Type` | `text/plain` | Yes (see the note below) |
| `api-key` | The staging API key, **encrypted** (§4) and Base64-encoded | Yes |
| `Accept-Language` | `en` or `bn` | Recommended. With no header the server uses English. Any other value breaks the city list (§7). |
| `token` | The encrypted session token | Not used in Release 1 (login is not available) |

Note on `Content-Type`: the body is a bare Base64 string. Express reads it with `bodyParser.text()` (`server.js:63`). With `application/json`, Express's JSON parser in strict mode rejects a top-level string with HTTP 400 before the API sees it. This conclusion comes from reading the code; it was not tested live. Use `text/plain`.

## 3. Encryption: algorithm (cryptlib 1.0.3 compatible)

The backend uses the npm package `cryptlib` 1.0.3. The same key and IV are used for the `api-key` header, the `token` header, the request body and the response.

| Parameter | Value |
| --- | --- |
| Cipher | AES-256-CBC |
| Key derivation | `key = first 32 characters of lowercase hex(SHA-256(KEY))`. The 32 **ASCII characters** are the 32-byte AES key; they are **not** the raw hash bytes. |
| IV | The `IV` string's characters as bytes. The staging IV is exactly 16 ASCII characters. (cryptlib takes the first 16 characters and pads a shorter IV with 0x00 bytes. Do not rely on that: use exactly 16.) |
| IV per message | **Static.** The same IV for every message; no random IV is generated or sent. |
| Padding | PKCS#7 |
| Plaintext | UTF-8 |
| Ciphertext encoding | Standard Base64 (with `+`, `/` and `=` padding; not URL-safe) |

`KEY`, `IV` and `API_KEY` are three separate staging values, supplied privately by the technical lead (§8).

Because the key and IV are static, a given plaintext always produces the same ciphertext. In particular, the encrypted `api-key` header is always the same value.

Reference implementation (Postman, CryptoJS), equivalent to the backend:

```js
key = CryptoJS.enc.Utf8.parse(CryptoJS.SHA256(KEY).toString(CryptoJS.enc.Hex).substring(0, 32));
iv  = CryptoJS.enc.Utf8.parse(IV);
cipherBase64 = CryptoJS.AES.encrypt(plain, key, { iv, mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 })
                 .ciphertext.toString(CryptoJS.enc.Base64);
```

Compatibility test vector (synthetic values used by the Postman self-test, not real credentials):
- KEY `digitalride-recovery-test-key`
- IV `1234567890abcdef`
- plaintext `digitalride-test-api-key`
- expected Base64 ciphertext `u4/FKfethRMO9PNOpP1siIG+QWXyszwlhyh26KHDlKM=`

An Android or iOS implementation that reproduces this output is compatible.

## 4. The `api-key` header

`api-key = Base64(AES(API_KEY))`, using the key and IV above.

The server decrypts the header and compares it with its `API_KEY` exactly (`config/common.js:75`, `validate_token`). A missing, undecryptable or different value gets HTTP **401** with the encrypted body `{"code":"-1","message":"Invalid api-key","data":""}`.

The four Release 1 endpoints are on the server's public list: they need `api-key` only, no `token`.

## 5. Request body

1. Build the JSON object. For all four Release 1 endpoints it is `{}`, since the routes have no input fields.
2. Serialize it: `{}`.
3. Encrypt (§3) and send the Base64 string as the raw body with `Content-Type: text/plain`.

The server decrypts the body (`config/common.js:203`). If the body cannot be decrypted, the server treats it as an empty request; the Release 1 endpoints still answer.

## 6. Response

- The response is HTTP JSON whose body is **one JSON string**, holding the Base64 ciphertext, for example `"q1w2…=="`.
- Strip the JSON string quoting (parse it as JSON), Base64-decode, decrypt with the same key and IV, then parse the UTF-8 plaintext as JSON.
- The decrypted shape is normally `{ "code", "message", "data" }` (`config/common.js:229`).

**Release 1 exceptions** (legacy behaviour, kept as is):

| Endpoint | Decrypted success response | Notes |
| --- | --- | --- |
| `customer/api_version`, `driver/api_version` | `{"data":{"version":"1.0.0"}}` | **No `code` and no `message`** (KI-DEF-017). Read `data.version`; do not require `code`. If the version table is empty the body is `{}`. |
| `customer/get_service_city_list`, `driver/get_service_city_list` | `{"code":1,"message":"Service city found","data":[{"id":1,"name":"Dhaka"}]}` | `code` is a **number** here. With `Accept-Language: bn`, the message is Bangla and each item has `name_bn` instead of `name`. With no active city: `code` 1, "Service city not found", no `data`. |

The example values are the ones the technical lead observed on staging (15 Dec 2026). They come from the staging database and can change. Full contracts: `docs/api/contracts/application-bootstrap/APP-BOOT-001.md` to `APP-BOOT-004.md`.

## 7. Business codes and HTTP status

The HTTP status and the business `code` are separate. Read both.

| HTTP | Source | Business `code` | Meaning |
| --- | --- | --- | --- |
| 200 | API | `1` | Success |
| 200 | API | `0` | Error, including a database error ("Error occured, try after some time."). The city list also returns this for an `Accept-Language` other than `en` or `bn` (KI-DEF-020). |
| 200 | API | `2`, `3`, … | Other business states on later endpoints (not found, inactive, …) |
| 200 | API | (none) | `api_version` only (§6) |
| 401 | API | `-1` | Invalid or missing `api-key` (or `token` on session endpoints) |
| 403 | Staging gateway | none (HTML) | The path is not enabled in this release, or is not in canonical form |
| 405 | Staging gateway | none (HTML) | The method is not POST |
| 413 | Gateway | none | Body over 256 KiB |
| 502, 504 | Gateway | none | The API is unavailable |

Rules for app code:
- `code` is usually a **string** (`"1"`, `"0"`, `"-1"`), but the city list returns the **number** `1`. Compare values as strings, or accept both.
- Gateway errors (403, 405, 413, 502, 504) are **not** encrypted. Check the HTTP status before trying to decrypt.

## 8. Android and iOS configuration requirements

Each app needs a **staging build configuration** (build flavour, scheme or config file) with:

| Setting | Staging value |
| --- | --- |
| API base URL | `https://stagingapi.digitalrideglobal.com/api/v1` |
| `API_KEY` | Staging value (from the technical lead) |
| `KEY` | Staging value |
| `IV` | Staging value, 16 ASCII characters |

Requirements:
- The staging values must be kept apart from production and local values. A staging build must never contain production keys, and the reverse.
- Do not commit the values to the mobile repositories in plain text. Use the build system's secret mechanism (for example `local.properties` or CI secrets for Android, an untracked `.xcconfig` or CI secrets for iOS).
- HTTPS only. The staging certificate is a standard Let's Encrypt certificate; no certificate pinning exceptions or cleartext settings are needed.
- Send `Content-Type: text/plain` and `Accept-Language: en` or `bn`.
- Handle `api_version` without `code`, and a numeric `code` on the city list.
- Release 1 has no login. Do not test session flows against staging yet.

## 9. Not yet verified (mobile side)

These items need answers from the mobile source code, with exact file and line references:

1. Which encryption implementation each app uses (CryptLib.java or CryptLib.m, or another library), and whether it reproduces the test vector in §3.
2. Where the base URL, `API_KEY`, `KEY` and `IV` are defined for each app, and whether a staging build can be produced without code changes.
3. Which `Content-Type` and `Accept-Language` the apps send.
4. How the apps handle `api_version` without `code`, and a numeric `code` on the city list.
5. Whether the customer and driver apps differ in any of the points above.
6. For Release 2: whether `profile_image` is used as an absolute URL, a relative path or a file name.

## Source references

- `config/common.js:4-6`: cryptlib, and the key derivation `getHashSha256(KEY, 32)`.
- `config/common.js:75-200`: `validate_token`, api-key check, 401 responses.
- `config/common.js:203`: decryption; `config/common.js:229`: encryption.
- `config/common.js:1416`: `get_service_city_list`; `config/common.js:1488`: `api_version`.
- `modules/v1/Customer/route.js:2264, 2406`; `modules/v1/Driver/route.js:2223, 2440`.
- `server.js:61-63`: body parsers; `server.js:68-74`: locale.
- `node_modules/cryptlib` 1.0.3 `_encryptDecrypt`: AES-256-CBC, key and IV taken from characters.
- `testing/postman/DigitalRide.postman_collection.json` (shown in Postman as **DigitalRide API - Release 1**; do not use an earlier **DigitalRide API** import, which may be localhost-only): collection pre-request (`deriveKey`, `encrypt`, self-test vector, and the staging destination guard) and test script (`decrypt`).
- `docker/nginx/staging.conf`: allowlist, POST-only, 256 KiB limit.
