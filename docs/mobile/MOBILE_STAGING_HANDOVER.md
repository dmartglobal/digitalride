# Mobile staging handover: Release 1

For: the technical lead, Saiful (mobile coordinator) and the Android and iOS developers.

**Release 1 is a bootstrap release, not a mobile backend.** It provides only:
- the app version check;
- the service city list.

These are **not** available on shared staging yet:
- customer login, registration, OTP and profile;
- driver authentication;
- ride booking;
- payments.

## 1. Release identity

| Item | Value |
| --- | --- |
| Branch | `feature/rec-deploy-003-release-1` |
| Release commit | `629690d4fc293518b0bc739d8c37d83cdd65b19a` |
| Contains | Staging infrastructure (`0ac6cab`), the staging Postman environment (`3c16390`), REC-SEC-001 key removal (`a67823c`), the Release 1 gateway allowlist (`629690d`), the Postman staging guard (REC-POSTMAN-005, `bc2ca25`) and the Release 1 collection name (REC-POSTMAN-007). The backend, gateway and environment are unchanged since `629690d`. |
| Backend code | Recovery state as of `d18feab`. Later recovery fixes are **not** included. |
| Base URL | `https://stagingapi.digitalrideglobal.com/api/v1` |

## 2. Deployment architecture

```
Mobile app / Postman
   │ HTTPS (Let's Encrypt)
Host Nginx (VPS) ── TLS, HTTP→HTTPS redirect
   │ 127.0.0.1:7071
Docker gateway (Nginx) ── POST only, exact-path allowlist of 4 endpoints, everything else 403/405
   │ internal Docker network (no internet access)
Express API ── legacy backend, encrypted contract
   ├── MySQL 8 (staging data, synthetic only)
   └── Redis 7
```

- The API, MySQL and Redis have no outbound internet access.
- SMS, push notifications, MQTT live location, Google services, S3, e-mail and payment gateways do not work on staging, by design.
- Scheduled jobs are off.

## 3. Prerequisites for mobile developers

- Postman Desktop, to verify the API before app testing. No Node.js, Docker, MySQL or Redis is needed.
- The staging `API_KEY`, `KEY` and `IV`, received **privately** from the technical lead.
- Internet access to `stagingapi.digitalrideglobal.com` on port 443.
- For app testing: a staging build configuration of each app ([MOBILE_API_CONFIGURATION.md §8](MOBILE_API_CONFIGURATION.md)).

## 4. Documents

| Document | Use |
| --- | --- |
| [POSTMAN_STAGING_SETUP.md](POSTMAN_STAGING_SETUP.md) | Step-by-step Postman setup, testing order, troubleshooting, defect reporting |
| [MOBILE_API_CONFIGURATION.md](MOBILE_API_CONFIGURATION.md) | Headers, encryption, response codes, Android and iOS configuration |
| `docs/api/contracts/application-bootstrap/APP-BOOT-001.md` to `APP-BOOT-004.md` | Full contract for each endpoint |
| `docs/deployment/STAGING_DEPLOYMENT.md` | Infrastructure and gateway acceptance record |
| `testing/postman/run_postman_safety_tests.sh` | Offline regression of the collection's staging guard (Docker; no real server contacted; technical lead use) |

## 5. Supported API matrix

| Endpoint | Release 1 | Auth | Postman request |
| --- | --- | --- | --- |
| `POST /customer/api_version` | **Available** | api-key | `APP-BOOT-001 — Customer API Version` |
| `POST /customer/get_service_city_list` | **Available** | api-key | `APP-BOOT-003 — Customer Service City List` (and `(Bangla)`) |
| `POST /driver/api_version` | **Available** | api-key | `APP-BOOT-002 — Driver API Version` |
| `POST /driver/get_service_city_list` | **Available** | api-key | `APP-BOOT-004 — Driver Service City List` |
| `customer/verification`, `login`, `details`, `edit_profile`, `update_device`, `update_uuid`, `update_location`, `logout` | Blocked (Release 2 candidate) | | |
| `customer/signup`, `otp_verification`, `verify_referral_code` | Blocked | | |
| All driver endpoints except the two above | Blocked | | |
| Rides, fares, parcel, bus, wallet, payments, campaigns, referral | Blocked | | |

All four endpoints sit under the Postman folder `00 — Application Bootstrap and Shared Services`.

## 6. Known limitations

1. **The Postman collection allows only the Release 1 staging requests.** With the staging environment, it sends only `POST` requests to the four exact endpoint URLs and never follows redirects. Everything else stops before sending; on localhost it behaves as before (REC-POSTMAN-005).
   - The collection is named **DigitalRide API - Release 1** in Postman. Earlier imports are named **DigitalRide API**; older ones are localhost-only: with the staging environment they stop requests with `This recovery collection is restricted to localhost.`, and some fail with `Identifier 'CryptoJS' has already been declared`. Postman may keep the old collection when you import again. Do not reuse it: import the Release 1 collection from the release branch and delete the old one ([POSTMAN_STAGING_SETUP.md §2](POSTMAN_STAGING_SETUP.md)).
2. `api_version` responses have no `code` or `message` (KI-DEF-017).
3. The city list returns a numeric `code`, while other endpoints use strings.
4. The city list fails with code `0` for an `Accept-Language` other than `en` or `bn` (KI-DEF-020).
5. In Bangla, city items carry `name_bn` instead of `name`.
6. Static IV and static encrypted `api-key`. The `api-key` gives no real secrecy once it is in an app. This is legacy design and will not change in Release 1.
7. The staging database content is maintained by the technical lead. On 15 Dec 2026 it was version `1.0.0` for both apps and one city, Dhaka / ঢাকা.
8. External integrations are disabled. No SMS, push, maps or payments.
9. Mobile app compatibility with the encryption contract has not been verified (§12).

## 7. Testing and defect reporting

1. First, verify each endpoint in Postman ([POSTMAN_STAGING_SETUP.md §5](POSTMAN_STAGING_SETUP.md)).
2. Then point a staging build of each app at the base URL and check:
   - app start-up;
   - the version check;
   - the city list in English and Bangla.
3. Record the results in §11 (P1-P5, N1-N8, B1, then M1-M6).
4. Report defects to the technical lead with:
   - endpoint and request name, date and time, and app version and platform;
   - HTTP status and decrypted response, masked;
   - the steps to reproduce.

   Never include keys, IVs, tokens, encrypted headers, ciphertext or environment exports.
5. A blocked endpoint (403) is not a defect in Release 1.

## 8. Security restrictions

- Staging credentials are **staging-only**. Never use them in production builds or share them in chat groups, tickets, screenshots or Git.
- Postman: credentials go in **Current value** only. Never export environments that contain values.
- Use synthetic data only. Do not enter real customer or driver details into any staging app screen.
- Do not attempt security testing, load testing or scanning against staging without technical lead approval.
- Keep TLS certificate verification on in Postman and in the apps. Never disable it for staging.
- The Postman collection's checks (four endpoints, POST only, no redirects) are an additional client-side safeguard. Access control is enforced on the server, by the staging gateway allowlist and the API's api-key check.
- Report suspected credential exposure to the technical lead immediately. Rotation is done by the technical lead.

## 9. Release 2: planned scope (not yet approved)

Candidate customer endpoints:
- `verification`
- `login`
- `details`
- `edit_profile`
- `update_device`
- `update_uuid`
- `update_location`
- `logout`

They wait for:
- the `profile_image` configuration fix (REC-FIX-004B), and the mobile answer on how `profile_image` is used;
- synthetic staging customer accounts, with e-mail login (REC-STG-001);
- host-level access restriction and rate limiting (login uses the identifier only, with no password or OTP);
- technical lead acceptance.

Signup, OTP, referral, driver authentication, rides and payments are later releases.

## 10. Acceptance status

| Area | Status | Evidence |
| --- | --- | --- |
| VPS infrastructure (MySQL, Redis, DNS, HTTPS, redirect, independent SSL check, credentials, permissions) | **Completed** | Technical lead VPS validation |
| Gateway regression with a mock upstream | **Completed**: 37/37, exactly 4 upstream requests | Windows and independent Linux runs, release `629690d` |
| Runtime isolation (outbound TCP and DNS from the API container) | **Completed** | Technical lead runtime probes |
| Real Express API, authenticated loopback acceptance on the VPS | **Completed**: all four endpoints return correct encrypted responses (contract-based review); missing credentials give 401; restricted endpoints give 403 | Technical lead, 15 Dec 2026 |
| Postman staging guard (REC-POSTMAN-005) | **Completed offline**: 28 grouped checks passed (27 acceptance checks and 1 baseline characterisation) in Newman, in legacy and non-legacy sandbox modes, with mock servers and synthetic credentials; the live server was not contacted | `testing/postman/run_postman_safety_tests.sh` |
| External HTTPS activation | **Completed**: 9 unauthenticated external checks passed with SSL verification; the four Release 1 endpoints return 401, and `customer/login`, `customer/signup`, `customer/otp_verification`, `driver/login` and `customer/gp_send_sms` return 403 | Technical lead, 15 Dec 2026, from an authorized development computer |
| Authenticated external Postman Desktop acceptance (P1-P5, N1-N8, B1) | **In progress**: P1 succeeded (HTTP 200 in 72 ms, api-key accepted, response decrypted, version `1.0.0`); P2-P5, N1-N8 and B1 are **pending** | Technical lead, 15 Dec 2026, Postman Desktop, collection **DigitalRide API - Release 1**; §11 |
| Mobile application compatibility (encryption, headers, base URL) | **Pending** | Mobile source review and §11 |

## 11. Test results (to complete after live testing)

| # | Test | Tester | Date | HTTP | Business code / data | Result | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | `APP-BOOT-001 — Customer API Version` (expect 200, `data.version`, no code) | Technical lead | 15 Dec 2026 | 200 | `data.version` = `1.0.0` | Passed | Postman Desktop, external HTTPS; 72 ms; api-key accepted; response decrypted; collection **DigitalRide API - Release 1** |
| P2 | `APP-BOOT-002 — Driver API Version` (expect 200, `data.version`, no code) | | | | | | |
| P3 | `APP-BOOT-003 — Customer Service City List` (expect 200, code 1, `id`/`name`) | | | | | | |
| P4 | `APP-BOOT-003 — Customer Service City List (Bangla)` (expect 200, code 1, `id`/`name_bn`) | | | | | | |
| P5 | `APP-BOOT-004 — Driver Service City List` (expect 200, code 1, `id`/`name`) | | | | | | |
| N1 | `APP-BOOT-001 — Customer API Version — Missing API Key` (expect 401, `-1`) | | | | | | |
| N2 | `APP-BOOT-001 — Customer API Version — Invalid API Key` (expect 401, `-1`) | | | | | | |
| N3 | `APP-BOOT-002 — Driver API Version — Missing API Key` (expect 401, `-1`) | | | | | | |
| N4 | `APP-BOOT-002 — Driver API Version — Invalid API Key` (expect 401, `-1`) | | | | | | |
| N5 | `APP-BOOT-003 — Customer Service City List — Missing API Key` (expect 401, `-1`) | | | | | | |
| N6 | `APP-BOOT-003 — Customer Service City List — Invalid API Key` (expect 401, `-1`) | | | | | | |
| N7 | `APP-BOOT-004 — Driver Service City List — Missing API Key` (expect 401, `-1`) | | | | | | |
| N8 | `APP-BOOT-004 — Driver Service City List — Invalid API Key` (expect 401, `-1`) | | | | | | |
| B1 | A blocked collection request, for example `CUS-AUTH-005 — Login with Email` (expect "blocked before sending", nothing sent) | | | | | | |
| M1 | Android customer app: version check | | | | | | |
| M2 | Android customer app: city list `en` / `bn` | | | | | | |
| M3 | Android driver app: version check and city list | | | | | | |
| M4 | iOS customer app: version check and city list | | | | | | |
| M5 | iOS driver app: version check and city list | | | | | | |
| M6 | Encryption test vector reproduced in each app's crypto code | | | | | | |

## 12. Acceptance checklist

- [x] The collection guard allows the four staging endpoints only (REC-POSTMAN-005, offline regression 28/28).
- [x] The technical lead confirms the real API behind the gateway (VPS loopback, 15 Dec 2026).
- [x] External HTTPS activation (9 external checks passed, 15 Dec 2026).
- [ ] Rows P1-P5, N1-N8 and B1 of §11 pass in Postman Desktop.
- [ ] The mobile source review answers the questions in [MOBILE_API_CONFIGURATION.md §9](MOBILE_API_CONFIGURATION.md), with file and line references.
- [ ] Staging builds of both apps pass rows M1-M6.
- [ ] No credentials appear in any report, ticket or repository.
- [ ] The technical lead signs off on Release 1.

## 13. Responsibilities

| Role | Responsibilities |
| --- | --- |
| Technical lead | VPS and gateway operation; staging credentials (generation, private distribution, rotation); staging data; approving collection and gateway changes; Release 1 sign-off; Release 2 decisions |
| Mobile coordinator (Saiful) | Postman verification; collecting the mobile source answers (§9 of the configuration document); coordinating staging builds; filling in §11; reporting defects without credentials |
| Android and iOS developers | Staging build configuration with secrets kept out of Git; verifying the encryption test vector; testing the four endpoints in the apps; reporting results to the coordinator |
