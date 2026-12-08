# DigitalRide API Testing

## Development Tools

- Docker Desktop
- Postman Desktop
- MySQL Workbench

## Start the Local Environment

From the repository root:

    docker compose -f docker-compose-dev.yml up -d --build

Check the running services:

    docker compose -f docker-compose-dev.yml ps

## MySQL Workbench

Create a Standard TCP/IP connection:

| Setting | Value |
| --- | --- |
| Connection Name | DigitalRide Local |
| Hostname | 127.0.0.1 |
| Port | 3307 |
| Username | digitalride |
| Password | MYSQL_PASSWORD from local .env |
| Default Schema | digitalridemain |

MySQL is published on localhost only.

The API continues to use mysql:3306 internally.

## Postman Setup

Create a private workspace named DigitalRide Engineering.

Import the following repository files:

- testing/postman/DigitalRide.postman_collection.json
- testing/postman/Local.postman_environment.json

Select the DigitalRide - Local environment.

Configure the following local environment values:

| Postman Variable | Source |
| --- | --- |
| base_url | http://127.0.0.1:7071/api/v1 (not localhost, see Troubleshooting) |
| api_key | API_KEY from .env |
| encryption_key | KEY from .env |
| encryption_iv | IV from .env |

Use plaintext configuration values. The collection handles
legacy encryption automatically.

Paste only the part after `=`. For the `.env` line
`API_KEY=abc123`, set `api_key` to `abc123`, not
`API_KEY=abc123`. Do not add quotes or spaces. The collection
refuses to send a request when a value looks like a whole
`.env` line.

Do not share populated credentials or session tokens.

## Collection Structure

Folders and request names follow the functional groups and API IDs
in `docs/api/API_INVENTORY.csv`:

- `00 — Application Bootstrap and Shared Services` (REC-B01):
  APP-BOOT-001 to APP-BOOT-005, plus a `Negative` folder.
- `01 — Customer APIs` > `01.01 — Customer: Authentication and
  Registration` (REC-B02): CUS-AUTH-001 Request OTP (static test
  number), CUS-AUTH-002 Check Email and Phone Available, CUS-AUTH-004
  Register Customer, CUS-AUTH-003 Verify Referral Code, CUS-AUTH-005
  Login with Phone and Login with Email, the two fixture login
  requests (Inactive, Without Name), plus a `Negative` folder.
- `01 — Customer APIs` > `01.02 — Customer: Profile and Account`
  (REC-B03): CUS-PRO-001 Customer Details, CUS-PRO-002 Edit Profile,
  plus a `Negative` folder.
- `01 — Customer APIs` > `01.03 — Customer: Device and Session
  Management` (REC-B03): CUS-SES-001 Update Device, CUS-SES-002 Update
  UUID, CUS-SES-003 Update Location, CUS-SES-004 Logout, Details After
  Logout (Token Rejected), Login Again After Logout, plus a `Negative`
  folder. The collection now holds 71 requests.

Each API's contract is in `docs/api/contracts/`.

Run order matters: 01.01 Register/Login stores the customer session,
01.02 and 01.03 use it, and 01.03 Logout ends it before signing in
again inside the same folder.

## Request Configuration (X-DR-* headers)

Each request declares how it is tested with headers starting with
`X-DR-`. They exist only in Postman: the collection scripts read
them and remove them before the request is sent. They do not change
backend authorization. Every request must set `X-DR-Auth`.

| Header | Values | Default |
| --- | --- | --- |
| `X-DR-Auth` | `API_KEY_ONLY`, `CUSTOMER_SESSION`, `DRIVER_SESSION`, `API_KEY_AND_SESSION_UNSPECIFIED`, `NO_AUTH` | required |
| `X-DR-Session` | `customer` or `driver`; required with `API_KEY_AND_SESSION_UNSPECIFIED` | none |
| `X-DR-Negative` | `MISSING_API_KEY`, `INVALID_API_KEY`, `MISSING_TOKEN`, `INVALID_TOKEN`, `MISSING_FIELD`, `BUSINESS_ERROR` | none |
| `X-DR-Body` | `ENCRYPTED_JSON`, `EMPTY` (zero-length body), `NONE` (no body, no Content-Type), `RAW` (sent unchanged) | `NONE` for GET, otherwise `ENCRYPTED_JSON` |
| `X-DR-Response` | `ENCRYPTED_JSON`, `JSON`, `HTML`, `TEXT`, `EMPTY`, `REDIRECT`, `ANY` | `ENCRYPTED_JSON` |
| `X-DR-Expect-Status` | HTTP status | `401` for API-key/token negatives, `302` for REDIRECT, else `200` |
| `X-DR-Expect-Code` | business code, alternatives separated by commas (`1,2`), `NONE` (response has no code), `ANY` | `-1` for API-key/token negatives, `0` for MISSING_FIELD, `1` otherwise; BUSINESS_ERROR must set it |
| `X-DR-Expect-Code-Type` | `string` or `number` | not checked |
| `X-DR-Save-Session` | `customer` or `driver`: only on signup and login requests | none |
| `X-DR-Language` | an `Accept-Language` value, or `NONE` to send none | the request's own header, else `en` |
| `X-DR-Requires` | environment variable names, comma-separated. While any is empty the request is skipped (not failed) and nothing is sent; the Postman Console names the variables | none |

What the scripts add:

| Auth mode | api-key | token |
| --- | --- | --- |
| API_KEY_ONLY | encrypted API key | removed |
| CUSTOMER_SESSION | encrypted API key | encrypted `customer_token` |
| DRIVER_SESSION | encrypted API key | encrypted `driver_token` |
| API_KEY_AND_SESSION_UNSPECIFIED | encrypted API key | token of `X-DR-Session` |
| NO_AUTH (provider callbacks) | none | none |

Any `token` or `api-key` header typed on a request is removed
first, so a stale value is never sent. If a session request has no
stored token, the request is not sent and the Postman Console says
which login to run, except for `MISSING_TOKEN` / `INVALID_TOKEN`
negative tests. `INVALID_TOKEN` sends a well-formed encrypted
unknown token (a malformed one gets no response, KI-DEF-016).

The encryption is unchanged: AES-256-CBC, PKCS7, Base64, key from
SHA-256 of `encryption_key`, the 16-byte `encryption_iv`, and the
same compatibility check before every request. Requests may only go
to `localhost` or `127.0.0.1`.

## Sessions

The environment keeps two independent sessions:
`customer_id` / `customer_token` and `driver_id` / `driver_token`.
A token is stored only when the request sets `X-DR-Save-Session`,
the response is HTTP 200 with code `1` and contains `data.id` and
`data.token`, and the URL belongs to the same role (`/customer/`
or `/driver/`). Tokens returned by any other request are ignored.
A customer login never changes the driver session, and the
reverse. Each backend login replaces that user's previous token.

Driver login is not recovered yet (REC-B04), so `driver_token`
stays empty until then.

## Customer Authentication

Run the folder in order. CUS-AUTH-004 Register Customer stores the
synthetic identity, the session and `customer_referral_code`; the
requests after it (CUS-AUTH-003, the logins and most negative
requests) use them. With `customer_phone` and
`customer_email` empty (the default), Register Customer generates
a unique synthetic identity (phone `10XXXXXXXX`, email
`recovery+...@example.test`) and stores it in the environment.

To register another customer, clear `customer_phone` and
`customer_email`. Sending Register again without clearing them
tests the duplicate case. Your own values are allowed; the email
must end in `.test`.

### OTP requests (CUS-AUTH-001)

`CUS-AUTH-001 — Request OTP (Static Test Number)` is skipped until
`static_otp_country_code` and `static_otp_phone` are set. Set them
**only** to a number that has a `tbl_static_otp` row with
`user_type` `customer`: such a number gets OTP `1234` without SMS.
For any other number the backend calls the production SMS providers;
the isolated Docker network blocks that locally, but do not rely on
it. The four OTP negative requests always run and stop before any
SMS logic.

A development-only fixture is approved for local use (decision 1).
Load it, then set the two variables:

```bash
docker exec -i digitalride_mysql sh -c \
  'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" digitalridemain' \
  < testing/fixtures/rec-b03_fixtures.sql
# then in the Local environment:
#   static_otp_country_code = +880
#   static_otp_phone        = 1099000001
```

`+880 1099000001` is synthetic (an unassigned range). The OTP request
then returns code `'1'` and `data.otp` `1234` with no SMS. The same
fixture also adds the inactive and nameless login customers used by
the two fixture login requests (set `fixture_inactive_email` =
`recovery+fixture-inactive@example.test`, `fixture_nameless_email` =
`recovery+fixture-nameless@example.test`). Remove everything
afterwards:

```bash
docker exec -i digitalride_mysql sh -c \
  'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" digitalridemain' \
  < testing/fixtures/rec-b03_fixtures_cleanup.sql
```

Only run the OTP request against the Docker stack, never an API
started on the host: the host can reach the SMS providers. Only the
app API key is needed; no session.

Expected business codes (decrypted `code` field):

| Request | Result | HTTP | code |
| --- | --- | --- | --- |
| Register | Success | 200 | `'1'` |
| Register | Email or phone already registered | 200 | `'0'` |
| Register / Login | Missing required field | 200 | `'0'` |
| Login | Success | 200 | `1` (number) |
| Login | Customer not registered | 200 | `'11'` |
| Login | Customer inactive (fixture) | 200 | `'3'` |
| Login | Customer without name (fixture) | 200 | `12` (number) |
| OTP (static number) | Success, `data.otp` = `1234` | 200 | `'1'` |
| OTP | Missing phone or country code | 200 | `'0'` |
| Verification | Email and phone available | 200 | `'1'` |
| Verification | Email or phone already registered | 200 | `'0'` |
| Verification | Neither email nor phone (KI-DEF-021) | 200 | `'0'` |
| Verify referral code | Code exists | 200 | `1` (number) |
| Verify referral code | Unknown code | 200 | `0` (number) |
| Verify referral code | Missing code | 200 | `'0'` |
| Any | Missing or invalid api-key | 401 | `'-1'` |

The full referral signup (`referral_code` with an existing
`referral_code_user_id`) is not in the collection: it can stop the
API (KI-DEF-002, KI-DEF-010).

## Customer Profile and Session (REC-B03)

These folders need the customer session from 01.01, so run the
collection top to bottom. Expected business codes:

| Request | Result | HTTP | code |
| --- | --- | --- | --- |
| Customer Details | Signed-in profile | 200 | `1` (number) |
| Customer Details | Deactivated account | 200 | `2` (number) |
| Edit Profile | Updated | 200 | `1` (number) |
| Edit Profile | Email/phone of another customer | 200 | `'0'` |
| Edit Profile | Missing field | 200 | `'0'` |
| Update Device | Accepted | 200 | `1` (number) |
| Update UUID | Stored (`data` = `success`) | 200 | `1` (number) |
| Update Location | Stored | 200 | `1` (number) |
| Update Location | Empty body (KI-DEF-025) | 200 | `0` (number) |
| Logout | Session ended | 200 | `1` (number) |
| Details After Logout | Token rejected | 401 | `'-1'` |
| Any session request | Missing or invalid token | 401 | `'-1'` |

Notes: Edit Profile keeps the registered email and phone so later
requests still match. Logout ends the stored `customer_token`; the
"Details After Logout" request waits one second before checking,
because logout answers before its database updates settle
(KI-DEF-027), and "Login Again After Logout" restores a working
token for the Negative folder. Update Device always answers `1` even
if the write fails (KI-DEF-024); Update UUID's `message` is the UUID
value, not a status (KI-DEF-026).

## Application Bootstrap (REC-B01)

The `00` folder needs no session. Expected results on the local
database:

| Request | HTTP | code | Result today |
| --- | --- | --- | --- |
| APP-BOOT-001/002 API Version | 200 | none (only `data.version`) | Pass |
| APP-BOOT-003/004 Service City List | 200 | `1` (number) | Pass (`name`, or `name_bn` in Bangla) |
| APP-BOOT-005 Terms (English) | 200 | `'1'` | Passes where `tbl_cms_pages` row id 1 exists (database restored from the dump); content test fails on a fresh volume (no CMS rows) |
| APP-BOOT-005 Terms (Bangla) | 200 | `'1'` | Content test fails everywhere: after migration 005 (applied locally 2026-12-08) the column exists, but there is no approved Bangla text; before migration 005 the code was `'0'` from a missing-column SQL error |
| All `Negative` requests | 401 | `'-1'` | Pass |

The two APP-BOOT-005 failures are expected until the blockers in
`docs/api/contracts/application-bootstrap/APP-BOOT-005.md` are
resolved.

## Reading Results

Each response is checked for the expected HTTP status and business
code. Codes are compared as text, so `1` and `'1'` both match;
Visualize shows the original type. Request-level tests can read the
decrypted response from the local variable `dr_response`.

Visualize hides passwords, tokens, OTPs, API keys and payment
details, and partly masks phone numbers, email addresses and
personal names. Scripts never write decrypted data to the
Postman Console.

## Adding a Request (later batches)

1. Put it in the folder of its functional group, named
   `<API ID> — <readable name>`.
2. Add `X-DR-Auth` and, when needed, the other `X-DR-*` headers.
3. Write a readable JSON body with `{{variables}}`; do not encrypt
   it yourself.
4. Add a request-level test for the `data` the contract promises.
5. Add the negative cases to the folder's `Negative` subfolder.

## Environment Configuration Changes

After changing API_KEY, KEY, IV or other API environment
variables in .env, recreate the API container:

    docker compose -f docker-compose-dev.yml up -d --no-deps --force-recreate api

A normal container restart does not reload environment variables.

If the gateway returns HTTP 502 after API recreation:

    docker compose -f docker-compose-dev.yml restart gateway

## Troubleshooting

### HTTP 401 Unauthorized

- Confirm the correct Postman environment is selected.
- Confirm api_key holds only the value, not `API_KEY=value`.
- Confirm api_key matches the effective backend API_KEY.
- Confirm encryption_key and encryption_iv are correct.
- Recreate the API container after changing .env.
- Inspect Postman Console for script execution errors.

### "Error occured, try after some time." and nothing in Docker logs

Another process on the host is answering port 7071, usually a
native `npm start` / `npm run start:dev` left running in a
terminal. Docker publishes the gateway on `127.0.0.1:7071`
(IPv4) only; a native Node server listens on `[::]:7071`.
Postman resolves `localhost` to IPv6 `::1` first and so reaches
the native server, whose `.env` points at `DB_HOST=mysql`, a
Docker-only hostname. Every query fails and no record is
written.

Check what is listening (PowerShell):

    Get-NetTCPConnection -LocalPort 7071 -State Listen

Only `com.docker.backend` on `127.0.0.1` should be listed.
Stop any `node` listener (Ctrl+C in its terminal) and keep
`base_url` on `127.0.0.1`, not `localhost`.

### No response, or no new customer in MySQL

The pre-request script refuses to send a request that has an
empty or unresolved value, and logs the reason to the Postman
Console (View > Show Postman Console), for example
`Missing request value: phone`. Set the value in the
environment, or run CUS-AUTH-004 Register Customer first.

Other configuration messages name the fix, for example
`Set the X-DR-Auth header on this request` or
`No customer session. Run the customer login request first`.

Postman's generated cURL / code snippet shows the request
before scripts run: plaintext body, no `api-key` header. The
request actually sent is encrypted. Check the Postman Console
to see what was sent.

If Register returns `Sorry! ... is already registered`, that
identity exists already: clear `customer_phone` and
`customer_email` to generate a new one.

### CryptoJS

The collection uses the built-in Postman crypto-js module
for compatibility with the tested desktop application.

### Security

This collection is intended for local legacy recovery only.

Use synthetic customer and driver accounts.

Never commit populated credentials, environment secrets,
session tokens or real customer information.

Successful local API testing does not constitute production
security approval.

Swagger/OpenAPI integration is deferred.
