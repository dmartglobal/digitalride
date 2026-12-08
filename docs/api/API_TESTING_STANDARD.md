# DigitalRide API Testing and Acceptance Standard

Status: **proposal for technical lead approval.** Prepared 2026-12-07 against commit `15256c1`.

Every endpoint moves through the same recovery steps and the same status lifecycle, and ends with a written contract the mobile developers can rely on. Customer signup and login (CUS-AUTH-004, CUS-AUTH-005) were recovered this way and are the reference example.

## Status lifecycle

| Status | Meaning | Who sets it | Evidence required |
| --- | --- | --- | --- |
| DISCOVERED | Listed in the inventory from source | Backend engineer | Inventory row |
| ANALYZED | Contract drafted from a full source and schema review | Backend engineer | Contract sections 1-9 |
| POSTMAN_READY | Request in the shared collection with its positive and negative cases | Backend engineer | Collection change |
| BACKEND_VERIFIED | All acceptance cases executed against the local Docker stack and checked in the database | Backend engineer | Recorded test results |
| REVIEW_APPROVED | Technical lead accepts the contract and results | Technical lead | Review record |
| MOBILE_READY | Released to mobile developers in a batch | Technical lead | Release note |
| MOBILE_VERIFIED | The mobile developer confirms the app works with it | Mobile developer | Developer confirmation |
| ACCEPTED | Ready for the demonstration | Technical lead | Sign-off |

Side statuses: **BLOCKED** (a missing dependency stops it), **DEFERRED** (out of scope for now, approved by the technical lead), **DEPRECATED** (not to be used by the apps).

Never mark BACKEND_VERIFIED without execution evidence, or MOBILE_VERIFIED without the mobile developer's confirmation.

## Steps for each endpoint

1. **Source analysis.** Read the route handler and every model, service and helper function it calls. Record request fields, business logic in numbered steps, response codes and data shape, tables read and written, stored procedures and external calls.
2. **Database compatibility.** Check every table, column and procedure the code uses against the running local database, read-only. Record AVAILABLE, MISSING_TABLE, MISSING_COLUMN, MISSING_VIEW, MISSING_PROCEDURE, REQUIRES_SEED_DATA or REQUIRES_ANALYSIS. Propose the smallest correction; apply it only after approval, as a numbered migration also applied to the bootstrap schema.
3. **Request and response contract.** Write the contract (template below) from the source, not from assumptions. Use the codes the code actually returns.
4. **Authentication testing.** Run every case in "Standard negative cases" that applies.
5. **Positive test cases.** Every success path the business uses, with synthetic data.
6. **Negative test cases.** Every missing required field, each business error code, and the authentication cases.
7. **Postman testing.** Add the request to the shared collection with a readable JSON body and the expected code for each case. Run it in Postman Desktop on a development computer.
8. **Database verification.** After each successful write, check the rows with read-only SQL: right table, right values, no extra rows, session or status changes as expected. Never select real customer data; filter on the synthetic test records.
9. **Technical review.** The technical lead reviews the contract, the results and any defects found.
10. **Mobile integration verification.** The mobile developer integrates the endpoint and confirms it works, or reports the problem using the feedback format in `MOBILE_INTEGRATION_GUIDE.md`.

## Standard negative cases

| Case | How | Expected today |
| --- | --- | --- |
| Missing `api-key` | Omit the header | HTTP 401, code `-1` "Invalid api-key" |
| Invalid `api-key` | Encrypt a wrong value | HTTP 401, code `-1` |
| Missing `token` (protected endpoints) | Omit the header | HTTP 401, code `-1` "Invalid token" |
| Invalid `token` | Encrypt a random value | HTTP 401, code `-1` "Invalid token" |
| Malformed `token` (not ciphertext) | Send a short plain string | **Currently no response** until the gateway times out (KI-DEF-016). Record the actual result |
| Token after logout | Log out, then reuse the old token | HTTP 401 (verify per endpoint) |
| Wrong role | Customer token on a driver endpoint, or the reverse | **Currently accepted** (KI-SEC-001). Record the actual result; do not expect 401 until the role check is fixed |
| Missing required field | Drop each required field in turn | HTTP 200, code `0`, the field's message |
| Undecryptable body | Send plain JSON | Code `0` "Invalid parameters provided" where the handler checks; otherwise record the actual behaviour |
| Another user's record | Use an ID that belongs to a different synthetic user | Record the actual behaviour (KI-SEC-007) |

## Contract template

Each recovered endpoint gets a contract with these sections:

1. API identifier and functional group.
2. Method and full URL.
3. Authentication: public (API key only), customer session, driver session, callback, or internal.
4. Required and optional request fields, with format and example.
5. A readable synthetic JSON request example.
6. Business logic as numbered steps, taken from the code.
7. Response codes, messages and the `data` structure.
8. Database reads and writes, with the queries.
9. External dependencies and how they behave locally.
10. Positive and negative test cases.
11. Actual test results with date, environment and commit.
12. Known defects, with KI references.
13. Mobile integration notes.
14. Technical review status.

## Data and safety rules

- Use synthetic accounts only: emails ending in `.test`, phone numbers in an unallocated range (for example `10XXXXXXXX`, as the collection generates).
- Never print, paste or commit API keys, encryption keys, session tokens or real customer data.
- Never send real SMS, push notifications or payments. External calls must be mocked, sandboxed or left to fail on the isolated dev network.
- Never run `docker compose down -v` or reset the database.
- Use `docker compose -f docker-compose-dev.yml` and base URL `http://127.0.0.1:7071/api/v1`.

## Proposed shared Postman authentication design (REC-B00)

The current collection (commit `15256c1`) handles the API key, body encryption and response decryption for customer signup and login only. It never sends a `token`, has no driver session, cannot send `GET` requests without a body, and treats every non-`1` code as a failure (KI-TOOL-001 to 003). The design below fixes that without changing the backend or the encryption protocol. It was implemented in REC-B00 on 2026-12-07 with request-level `X-DR-*` headers in place of the folder variables sketched here, because Postman runs collection scripts before folder and request scripts. `docs/API_TESTING.md` describes the implemented configuration. REC-B02 (2026-12-08) added `X-DR-Requires`: a request that needs environment values most testers do not have (a static OTP test number) is skipped, not failed, while they are empty, so it never reaches an external service by accident.

### Environment variables

| Variable | Purpose | Committed value |
| --- | --- | --- |
| `base_url`, `api_key`, `encryption_key`, `encryption_iv` | As today | Empty, except `base_url` |
| `customer_token` | Session of the current synthetic customer | Empty (secret) |
| `driver_token` | Session of the current synthetic driver | Empty (secret) |
| `customer_phone`, `customer_email` | Synthetic customer identity, generated on register | Empty |
| `driver_phone` | Synthetic driver identity (seeded, approved driver) | Empty |

Tokens are set by scripts at run time and stay in Postman's local current values. They never go into the repository.

### Per-request settings

Each folder or request sets two variables in its own pre-request script. The collection-level script reads them.

| Variable | Values | Default |
| --- | --- | --- |
| `auth_mode` | `public` (API key only), `customer` (API key + customer token), `driver` (API key + driver token), `callback` (no API key), plus negative modes `no_api_key`, `bad_api_key`, `no_token`, `bad_token`, `wrong_role` | `public` |
| `expected_code` | The business code the case expects, for example `1`, `0`, `11`, `-1` | `1` |
| `session_role` | On login and signup requests only: `customer` or `driver`, telling the test script where to store the returned token | not set |

Folders follow the inventory: `Customer` folders set `auth_mode = customer`, `Driver` folders `driver`, public requests override with `public`. Negative cases are separate requests in a `Negative` sub-folder, each setting its own `auth_mode` and `expected_code`.

### Collection pre-request script behaviour

1. Validate configuration as today (localhost only, IV length, no `KEY=value` paste, compatibility fixture).
2. Add `api-key` unless `auth_mode` is `callback` or `no_api_key`; encrypt a wrong value for `bad_api_key`.
3. Add an encrypted `token` header from `customer_token` or `driver_token` according to `auth_mode`. Refuse to send when the required token is empty, with the message "Run the customer (or driver) login request first". `wrong_role` sends the other role's token; `bad_token` encrypts a random value; `no_token` sends none.
4. Encrypt the body only when the request has one. `GET` requests and empty bodies are sent without a body.
5. Keep the synthetic identity generation for registration and the `.test` email rule.

### Collection test script behaviour

1. Decrypt the response when it is an encrypted string; otherwise show it as plain text (documentation pages, provider callbacks).
2. Assert the HTTP status (200, or 401 for authentication cases) and compare `String(code)` with `expected_code`.
3. Store a returned token only when `session_role` is set, and only in that role's variable.
4. Redact `token`, `device_token` and `password` in the visualizer, as today.

### What this enables

- Public, customer and driver endpoints in one collection, with separate customer and driver sessions active at the same time.
- The joint ride test: customer books with `customer_token` while the driver accepts with `driver_token`.
- Negative authentication cases that pass when the backend behaves as expected, instead of always showing failed tests.
