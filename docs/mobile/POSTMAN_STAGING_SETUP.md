# Postman staging setup (Release 1)

For: Saiful and the mobile developers. You need only Postman Desktop. No Node.js, Docker, MySQL or Redis.

Staging base URL: `https://stagingapi.digitalrideglobal.com/api/v1`.

> **Status (15 Dec 2026).**
> - Staging API: verified by the technical lead from the VPS. Authenticated requests to all four endpoints returned correct encrypted responses.
> - External HTTPS access: **active**. The technical lead ran 9 external checks from an authorized computer, without credentials, and all passed with SSL certificate verification:
>   - the four Release 1 endpoints returned HTTP 401;
>   - `customer/login`, `customer/signup`, `customer/otp_verification`, `driver/login` and `customer/gp_send_sms` returned HTTP 403.
> - Authenticated Postman Desktop testing (§5): **in progress**.
>   - First authenticated external request succeeded. The technical lead ran `APP-BOOT-001 — Customer API Version` (row P1) against live staging from Postman Desktop on 15 Dec 2026: HTTP 200 OK in 72 ms, api-key authentication succeeded, the encrypted response decrypted, and it returned API version `1.0.0`.
>   - Rows P2-P5, N1-N8 and B1 are still **pending**. This guide is what you will follow.

## 1. What you can test

Release 1 has exactly four endpoints. When the staging environment is selected, the collection itself blocks every other request **before it is sent**. The staging gateway blocks them too.

| Request name in the collection | Method and path |
| --- | --- |
| `APP-BOOT-001 — Customer API Version` | `POST /customer/api_version` |
| `APP-BOOT-002 — Driver API Version` | `POST /driver/api_version` |
| `APP-BOOT-003 — Customer Service City List` and `APP-BOOT-003 — Customer Service City List (Bangla)` | `POST /customer/get_service_city_list` |
| `APP-BOOT-004 — Driver Service City List` | `POST /driver/get_service_city_list` |

All of them are in folder **`00 — Application Bootstrap and Shared Services`**. The 8 negative tests for them are in its subfolder **`Negative`**.

## 2. Import

1. Open **Postman Desktop**. Use the desktop app, not the browser version.
2. **Import** `testing/postman/DigitalRide.postman_collection.json`. It appears as **DigitalRide API - Release 1**.
3. **Import** `testing/postman/Staging.postman_environment.json`. It appears as **DigitalRide - Staging**.
4. Select **DigitalRide - Staging** in the environment selector (top right).
5. Open the environment and check that `base_url` is exactly `https://stagingapi.digitalrideglobal.com/api/v1`: no trailing slash, no spaces, lower case.
6. Turn off redirects as a second safeguard: **Settings → General → Automatically follow redirects: OFF**. The collection already disables redirect following.

Keep one staging environment only. Do not create or import duplicates.

> **Already imported an earlier copy?** Earlier copies of this file appear in Postman as **DigitalRide API**. Older ones send requests only to localhost: with the staging environment they stop every request with `This recovery collection is restricted to localhost.` Postman may keep an old collection when you import again. **Do not reuse any DigitalRide API collection.** Import the Release 1 collection, check that **DigitalRide API - Release 1** appears in the sidebar, and run requests only from it. Delete the old **DigitalRide API** collection so it cannot be selected by mistake. The technical lead's first staging run worked only after importing the collection under the Release 1 name.

## 3. Credentials

The technical lead sends `api_key`, `encryption_key` and `encryption_iv` through a private channel. They are staging-only values.

1. In **DigitalRide - Staging**, paste each value into **Current value**. Leave **Initial value** empty.
2. Paste the value only: no `NAME=` prefix, no quotes, no spaces.
3. `encryption_iv` must be exactly 16 characters.
4. Save.

Keeping secrets private:
- **Current values** stay on your computer.
- **Initial values** are synced to the Postman cloud and are visible to the workspace. Never put a credential there.
- `api_key`, `encryption_key`, `encryption_iv`, `customer_token` and `driver_token` are marked secret, so Postman hides them on screen.
- Never export the environment with values in it, and never share screenshots that show them.
- If a value is exposed, tell the technical lead, who rotates it.

`customer_token` and `driver_token` stay empty in Release 1.

## 4. What the collection does

**Before each request:**
1. **Destination check.** The request is sent only if:
   - `base_url` is a localhost address (local development), **or**
   - `base_url` is exactly the staging URL, the method is `POST`, and the fully resolved URL is exactly one of the four Release 1 endpoints.

   Anything else is stopped before sending. That includes another host, a lookalike domain, a port, user information, a query string, a fragment, an encoded character, a different case or an extra path segment.
2. Checks the environment values, and runs an encryption self-test.
3. Encrypts the body (`{}`) and sends it as Base64 text with `Content-Type: text/plain`.
4. Adds the encrypted `api-key` header and `Accept-Language` (`en` by default, `bn` for the Bangla request).

**After each response:**
- checks the HTTP status;
- decrypts the response;
- checks the business `code` and the request's own assertions;
- shows the decrypted, masked response in the **Visualize** tab.

Redirects are never followed. The encrypted `api-key` therefore cannot be resent to another server.

These client-side checks are an **additional safeguard** against mistakes in Postman. They do not replace server-side security: the staging gateway and the API's own api-key check decide what is allowed, whatever any client does.

Postman must verify the staging TLS certificate. Never turn off **SSL certificate verification** in Postman for staging.

The encryption details are in [MOBILE_API_CONFIGURATION.md](MOBILE_API_CONFIGURATION.md).

## 5. Release 1 testing sequence

Send each request on its own with **Send**. Do not run the whole folder in the Collection Runner: its other requests are blocked by design and appear as errors.

**Positive scenarios: expect HTTP 200.**

| # | Request | Expected decrypted response | Assertions that must pass |
| --- | --- | --- | --- |
| P1 | `APP-BOOT-001 — Customer API Version` | `{"data":{"version":"1.0.0"}}`. There is **no `code` and no `message`**; this is the correct legacy contract. | HTTP 200; encrypted JSON string; decrypted; "Response has no business code"; `data.version` is a version string |
| P2 | `APP-BOOT-002 — Driver API Version` | `{"data":{"version":"1.0.0"}}` | As P1 |
| P3 | `APP-BOOT-003 — Customer Service City List` | `{"code":1,"message":"Service city found","data":[{"id":1,"name":"Dhaka"}]}` | HTTP 200; decrypted; business code is 1; code is a number; `data` is a non-empty array with `id` and `name` |
| P4 | `APP-BOOT-003 — Customer Service City List (Bangla)` | `code` 1, a Bangla message, `data` items with `id` and `name_bn` (ঢাকা) | As P3, with `name_bn` |
| P5 | `APP-BOOT-004 — Driver Service City List` | As P3 | As P3 |

The versions and cities shown are the values the technical lead observed on staging (15 Dec 2026). They come from the staging database and can change.

**Negative scenarios (folder `Negative`): expect HTTP 401.**

| # | Request | Expected decrypted response |
| --- | --- | --- |
| N1 | `APP-BOOT-001 — Customer API Version — Missing API Key` | `{"code":"-1","message":"Invalid api-key","data":""}` |
| N2 | `APP-BOOT-001 — Customer API Version — Invalid API Key` | same |
| N3 | `APP-BOOT-002 — Driver API Version — Missing API Key` | same |
| N4 | `APP-BOOT-002 — Driver API Version — Invalid API Key` | same |
| N5 | `APP-BOOT-003 — Customer Service City List — Missing API Key` | same |
| N6 | `APP-BOOT-003 — Customer Service City List — Invalid API Key` | same |
| N7 | `APP-BOOT-004 — Driver Service City List — Missing API Key` | same |
| N8 | `APP-BOOT-004 — Driver Service City List — Invalid API Key` | same |

For every negative test these must pass: HTTP status is 401; the response is an encrypted JSON string; it decrypts; the business code is -1.

Record the results in [MOBILE_STAGING_HANDOVER.md §11](MOBILE_STAGING_HANDOVER.md).

## 6. Common errors

| What you see (Postman Console: View → Show Postman Console) | Meaning | What to do |
| --- | --- | --- |
| `This collection is restricted to localhost and the approved staging API (...)` | `base_url` is not exactly the staging URL | Fix `base_url`: exact value, no trailing slash |
| `Staging Release 1 allows only ... Request blocked before sending.` | The request is not one of the four endpoints, or its URL was changed | Expected for other requests. Use only §5 |
| `Staging accepts only POST requests.` | The method was changed | Do not change the method |
| `Configure environment variable: api_key` (or another variable) | Empty value, or the wrong environment is selected | Select **DigitalRide - Staging** and fill in Current values |
| `... must contain only the value after "=" ...` | Pasted with `NAME=`, quotes or spaces | Paste the value only |
| `Encryption IV must contain exactly 16 ASCII bytes.` | Wrong IV | Copy it again |
| `Legacy encryption compatibility check failed.` | Postman's crypto library misbehaves | Report your Postman version |
| `Identifier 'CryptoJS' has already been declared` | You are using an old copy of the collection | Delete the old **DigitalRide API** collection and import **DigitalRide API - Release 1** (§2) |
| `This recovery collection is restricted to localhost.` | You are running the request from the old localhost-only **DigitalRide API** collection | Use **DigitalRide API - Release 1** (§2) |
| HTTP 401 with code `-1` on a positive request | The credentials do not match staging | Check all three values with the technical lead |
| HTTP 401 and "Response decrypted successfully" fails | Wrong `encryption_key` or `encryption_iv` | As above |
| HTTP 403 HTML page | The staging gateway blocked the path | Report it if it happens on a §5 request |
| HTTP 3xx status | The server redirected; the collection does not follow redirects | Report it to the technical lead; do not follow it manually |
| HTTP 502 or 504 | The API is unavailable | Report it |
| No response, SSL or DNS error | A network, VPN or proxy problem, or staging is down | Check that `https://stagingapi.digitalrideglobal.com` opens in a browser without a certificate warning, then report. Do not turn off SSL verification |

## 7. Reporting a failed request

Send the technical lead:
- the scenario number and request name (for example `P3 APP-BOOT-003 — Customer Service City List`);
- the date and time, with your time zone;
- the HTTP status;
- the names of the failing assertions;
- the decrypted, masked response from **Visualize**;
- the Console error line;
- your Postman Desktop version.

**Never send:** `api_key`, `encryption_key`, `encryption_iv`, tokens, the encrypted `api-key` header, raw ciphertext, environment exports, or screenshots showing Current values.
