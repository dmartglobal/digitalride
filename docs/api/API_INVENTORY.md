# DigitalRide API Inventory

Source commit: `15256c1` (branch `feature/rec-001-backend-recovery`). Generated from committed source by static analysis on 2026-12-07.

The backend registers **176 routes**. They form **175 unique endpoints** (method + mounted path): one route is registered twice. One more route is commented out and not registered. `API_INVENTORY.csv` is the authoritative tracker; this file summarises it.

Identifiers such as `CUS-AUTH-005` are documentation references only. They do not change any URL.

## How to read this inventory

- **Static analysis.** Routes, request fields, response codes, tables and external services were extracted from source, following each handler into the model and helper functions it calls (up to five levels). Only the endpoints listed under "Verified endpoints" have been executed.
- **Tables are an upper bound.** A table is listed when any reachable code path uses it. A particular request may touch fewer tables. `(ref)` means the table name appears but the operation (read or write) could not be determined.
- **Request fields** come from each handler's `Validator` rules. Fields the code reads without a rule (for example `uuid` on signup) are not listed.
- **Response codes** are the literal business codes found in the handler and the model functions it calls directly. `-1` with HTTP 401 comes from the shared middleware for every endpoint that checks the API key.
- **Column checks** cover qualified and aliased column references in SQL strings. Columns written through `INSERT ... SET ?` objects cannot be checked statically and remain REQUIRES_ANALYSIS.
- **Mobile screens** are PROPOSED. The mobile source code was not available for this analysis; mobile developers must confirm each mapping.

## Totals by module

| Module | Mount prefix | Registered routes | Unique endpoints | Commented-out | Previously reported |
| --- | --- | ---: | ---: | ---: | ---: |
| Customer | `/api/v1/customer/` | 61 | 61 | 0 | 61 |
| Driver | `/api/v1/driver/` | 65 | 64 | 1 | 66 |
| Parcel | `/api/v1/parcel/` | 14 | 14 | 0 | 13 |
| Bus Coach | `/api/v1/bus_coach/` | 9 | 9 | 0 | 9 |
| IBBL payment | `/` | 6 | 6 | 0 | - |
| bKash B2C payment | `/api/v1/bkash-payment/` | 6 | 6 | 0 | - |
| Referral Bonus | `/api/v1/referral-bonus/` | 3 | 3 | 0 | - |
| Campaign | `/api/v1/campaign/` | 2 | 2 | 0 | - |
| Redis cache service | `/api/v1/redis/` | 7 | 7 | 0 | - |
| API documentation | `/api/v1/api_document/` | 3 | 3 | 0 | - |
| **Total** | | **176** | **175** | **1** | 149 (four modules) |

Reconciliation with the preliminary figures:

- Driver: the preliminary 66 counted the commented-out `update_driver_settlement_amount`. 65 routes are registered; `POST /api/v1/driver/contactus` is registered twice, so there are 64 unique endpoints.
- Parcel: 14 routes, not 13. The preliminary count missed the one `PUT` route (`corporate_parcel_status_update`).
- Customer (61) and Bus Coach (9) match.

## Totals by functional group

| Group | Endpoints | P0 | P1 | P2 |
| --- | ---: | ---: | ---: | ---: |
| **00 Application Bootstrap and Shared Services** | **5** | 4 | 1 | 0 |
| **01 Customer APIs** | **55** | 15 | 19 | 21 |
| 01.01 Customer: Authentication and Registration | 5 | 4 | 1 | 0 |
| 01.02 Customer: Profile and Account | 2 | 1 | 1 | 0 |
| 01.03 Customer: Device and Session Management | 4 | 1 | 3 | 0 |
| 01.04 Customer: Saved Addresses | 3 | 0 | 0 | 3 |
| 01.05 Customer: Vehicle and Service Discovery | 4 | 1 | 2 | 1 |
| 01.06 Customer: Fare Estimation | 4 | 2 | 1 | 1 |
| 01.07 Customer: Nearby Drivers | 2 | 1 | 1 | 0 |
| 01.08 Customer: Ride Booking | 3 | 2 | 0 | 1 |
| 01.09 Customer: Active Ride Management | 4 | 2 | 2 | 0 |
| 01.10 Customer: Ride History and Rating | 3 | 1 | 2 | 0 |
| 01.11 Customer: Wallet and Payments | 4 | 0 | 2 | 2 |
| 01.12 Customer: Referral and Promotions | 10 | 0 | 1 | 9 |
| 01.13 Customer: Notifications | 2 | 0 | 2 | 0 |
| 01.14 Customer: Support and Safety | 5 | 0 | 1 | 4 |
| **02 Driver APIs** | **61** | 15 | 21 | 25 |
| 02.01 Driver: Authentication and Registration | 5 | 4 | 0 | 1 |
| 02.02 Driver: Profile and Documents | 11 | 1 | 5 | 5 |
| 02.03 Driver: Vehicle Management | 5 | 0 | 4 | 1 |
| 02.04 Driver: Device and Session Management | 3 | 1 | 2 | 0 |
| 02.05 Driver: Online and Offline Availability | 5 | 1 | 1 | 3 |
| 02.06 Driver: Location Management | 4 | 1 | 0 | 3 |
| 02.07 Driver: Ride Requests | 3 | 3 | 0 | 0 |
| 02.08 Driver: Active Ride Management | 6 | 4 | 2 | 0 |
| 02.09 Driver: Ride History | 4 | 0 | 3 | 1 |
| 02.10 Driver: Earnings and Settlement | 5 | 0 | 2 | 3 |
| 02.11 Driver: Incentives and Targets | 5 | 0 | 0 | 5 |
| 02.12 Driver: Notifications | 4 | 0 | 2 | 2 |
| 02.13 Driver: Support | 1 | 0 | 0 | 1 |
| **03 Parcel APIs** | **13** | 0 | 0 | 13 |
| 03.01 Parcel: Corporate Business Setup | 3 | 0 | 0 | 3 |
| 03.02 Parcel: Corporate Orders | 4 | 0 | 0 | 4 |
| 03.03 Parcel: Driver Delivery | 5 | 0 | 0 | 5 |
| 03.04 Parcel: Tracking | 1 | 0 | 0 | 1 |
| **04 Bus Coach APIs** | **9** | 0 | 0 | 9 |
| 04.01 Bus Coach: Search and Availability | 4 | 0 | 0 | 4 |
| 04.02 Bus Coach: Booking | 4 | 0 | 0 | 4 |
| 04.03 Bus Coach: Rating | 1 | 0 | 0 | 1 |
| **05 Payment Integrations** | **12** | 0 | 5 | 7 |
| 05.01 Payments: IBBL | 6 | 0 | 5 | 1 |
| 05.02 Payments: bKash B2C | 6 | 0 | 0 | 6 |
| **06 Referral, Campaigns and Promotions** | **5** | 0 | 0 | 5 |
| 06.01 Referral Bonus | 3 | 0 | 0 | 3 |
| 06.02 Campaigns | 2 | 0 | 0 | 2 |
| **07 Internal and Administrative Services** | **15** | 0 | 1 | 14 |
| 07.01 Internal: Redis Cache Administration | 7 | 0 | 1 | 6 |
| 07.02 Internal: API Documentation | 3 | 0 | 0 | 3 |
| 07.03 Internal: Administrative and Operational Triggers | 5 | 0 | 0 | 5 |
| **Total** | **175** | **34** | **47** | **94** |

Priorities are proposals for technical lead approval, not approved scope.

## Authentication summary

Enforcement is decided by `common.validate_token` (`config/common.js:75`), which runs for every router mounted after it in `server.js`.

| Enforced authentication | Endpoints | Meaning |
| --- | ---: | --- |
| API key only (public) | 37 | The last path segment is in the middleware's 36-name whitelist. Any caller holding the app API key, which ships inside both mobile apps. |
| API key + customer session (expected) | 65 | Customer-facing endpoints that require a `token` header. |
| API key + driver session (expected) | 58 | Driver-facing endpoints that require a `token` header. |
| API key + session, intended caller unclear | 2 | `ibbl-payment/refund`, `customer/gp_send_sms`. |
| None: provider callback | 3 | IBBL success, fail and cancel redirect pages (`nonApiKeyPath`). |
| None: internal (mounted before the middleware) | 10 | 7 Redis admin routes (the local Nginx gateway returns 403) and 3 API documentation pages. |

**The middleware does not check the user type.** A customer token and a driver token are interchangeable: both pass on every protected customer and driver endpoint (KI-SEC-001). "Customer session" and "driver session" above are the intended roles, not enforced ones.

Whitelist entries that match no registered route: `forgotpassword`, `success`, `fail`, `cancel`, `save-h3-resolution`.

## Recovery status

| Status | Endpoints |
| --- | ---: |
| BACKEND_VERIFIED | 15 |
| BLOCKED | 7 |
| DISCOVERED | 153 |

BLOCKED means a source-confirmed missing database object or required content sits on the endpoint's main path: a missing stored procedure, the missing column `tbl_vehicle.order_in` in fare estimation, or the missing column `tbl_cms_pages.contents_bn` and terms content (APP-BOOT-005). See `API_KNOWN_ISSUES.md`.

### Verified endpoints

| API ID | Endpoint | Evidence (Docker gateway) | Outstanding acceptance cases |
| --- | --- | --- | --- |
| APP-BOOT-001 | `POST /api/v1/customer/api_version` | 2026-12-07, commit `73ade41`: HTTP 200, `{"data":{"version":"1.0.0"}}` (no code, KI-DEF-017), equal to `tbl_api_version.customer_play_store`; `en`, `bn`, no language, empty body all the same; missing and invalid api-key HTTP 401 `'-1'`. Contract: `contracts/application-bootstrap/APP-BOOT-001.md`. | Postman Desktop run by Saiful; mobile app test; approved version values (KI-Q-011). |
| APP-BOOT-002 | `POST /api/v1/driver/api_version` | As APP-BOOT-001, from `driver_play_store`. | As APP-BOOT-001. |
| APP-BOOT-003 | `POST /api/v1/customer/get_service_city_list` | 2026-12-07: code `1` (number), `[{id:1,name:"Dhaka"}]` in `en`, `[{id:1,name_bn:"ঢাকা"}]` in `bn`; matches the active rows of `tbl_city`; api-key negatives HTTP 401. | Postman Desktop run by Saiful; mobile app test; approved city list (KI-Q-010). |
| APP-BOOT-004 | `POST /api/v1/driver/get_service_city_list` | As APP-BOOT-003. | As APP-BOOT-003. |
| CUS-AUTH-004 | `POST /api/v1/customer/signup` | 2026-12-06, commit `15256c1`: encrypted requests, direct and through Nginx: success `'1'` with token and no password; duplicate email and phone `'0'`; missing name and device_token `'0'`; invalid and missing api-key HTTP 401 `'-1'`. Database: one `tbl_user` row and one `tbl_user_device` row per customer. Postman collection run from the Windows host. Regression 2026-12-07 through the REC-B00 collection scripts, including the new negative requests. | Referral branch (blocked by KI-DEF-002), emergency contact fields, Postman Desktop run by Saiful, mobile app test. 2026-12-08: `city_id` stored (1, or 0 when omitted), duplicate email and phone, referral code without referrer id `'0'` with no row written. Contract: `contracts/customer-authentication/CUS-AUTH-004.md`. |
| CUS-AUTH-002 | `POST /api/v1/customer/verification` | 2026-12-08, commit `4643e5c`: available email and phone `'1'`; registered email, registered phone (also with a leading 0 or upper-case email) `'0'`; empty body `'0'` from an SQL syntax error (KI-DEF-021); api-key negatives HTTP 401. Read-only. Contract: `contracts/customer-authentication/CUS-AUTH-002.md`. | Saiful's Postman Desktop run; mobile app test. |
| CUS-AUTH-003 | `POST /api/v1/customer/verify_referral_code` | 2026-12-08: own code of a synthetic customer `1` (number) with `{id, referral_code}`, id equal to the owner; lower-case code also matches; unknown code `0` (number); missing code `'0'`; api-key negatives HTTP 401. Read-only. Contract: `contracts/customer-authentication/CUS-AUTH-003.md`. | Saiful's Postman Desktop run; mobile app test. |
| CUS-AUTH-005 | `POST /api/v1/customer/login` | Phone login and email login: code `1` with token and no password; unknown customer `'11'`; missing device_type and phone `'0'`. Session token in the response matched `tbl_user_device.token`; one device row per customer after login. Regression 2026-12-07 as for CUS-AUTH-004. | Inactive customer (`'3'`) and customer without name (`12`) need data changes; Postman Desktop run by Saiful; mobile app test. 2026-12-08: each login replaces the session (old token rejected HTTP 401 by `customer/details`, one `tbl_user_device` row); phone with a leading 0 and upper-case email with spaces log in; wrong country code `'11'`. Contract: `contracts/customer-authentication/CUS-AUTH-005.md`. |

Blocked in REC-B01: APP-BOOT-005 `terms_and_condition`: migration 005 added `tbl_cms_pages.contents_bn` to the local database (2026-12-08), so the Bangla request no longer fails in SQL. Both languages still need approved company content: Bangla terms do not exist, and the English text needs company confirmation. See KI-DEF-018, KI-DEF-019, KI-DEP-005, KI-DEP-006.

### Verified 2026-12-08: REC-B02 follow-up and REC-B03

| API ID | Endpoint | Evidence (Docker gateway) | Outstanding acceptance cases |
| --- | --- | --- | --- |
| CUS-AUTH-001 | `POST /api/v1/customer/otp_verification` | 2026-12-08, baseline `41a15ec`: with the development fixture (`testing/fixtures/rec-b03_fixtures.sql`, synthetic +880 1099000001) code '1' and OTP 1234 in `en` and `bn`, also with a leading 0; without a fixture row the SMS attempt fails closed on the isolated network (code '0' in 9 ms, provider hosts unresolvable). Validation and api-key negatives pass. Contract: `contracts/customer-authentication/CUS-AUTH-001.md`. | Real SMS delivery (not tested by design); Postman Desktop run by Saiful; mobile app test. |
| CUS-PRO-001 | `POST /api/v1/customer/details` | 2026-12-08: own profile, code 1 (number), no password or token; `bn` message; empty body works; deactivated account 2; missing and invalid token HTTP 401. Contract: `contracts/customer-profile-session/CUS-PRO-001.md`. | Postman Desktop run by Saiful; mobile app test. |
| CUS-PRO-002 | `POST /api/v1/customer/edit_profile` | 2026-12-08: name and emergency contact updated (DB verified); email and phone of another customer '0' with no change; missing fields '0'; non-numeric emergency phone 0 (number); invalid email format accepted (KI-DEF-028). Contract: `contracts/customer-profile-session/CUS-PRO-002.md`. | Email or phone change without verification (KI-SEC-016); profile image path (KI-DEF-023); Saiful's run; mobile test. |
| CUS-SES-001 | `POST /api/v1/customer/update_device` | 2026-12-08: device row updated, session token kept (DB verified); over-long os_version silently cut to 8 characters; missing device_token '0'; token negatives 401. Contract: `contracts/customer-profile-session/CUS-SES-001.md`. | Saiful's run; mobile test. |
| CUS-SES-002 | `POST /api/v1/customer/update_uuid` | 2026-12-08: uuid stored (DB verified), data 'success', message is the uuid; missing uuid '0'; token negatives 401. Contract: `contracts/customer-profile-session/CUS-SES-002.md`. | Saiful's run; mobile test. |
| CUS-SES-003 | `POST /api/v1/customer/update_location` | 2026-12-08: location and coordinates stored (DB verified); partial update; empty body 0 from an SQL error; non-numeric and over-long values accepted or silently cut. Contract: `contracts/customer-profile-session/CUS-SES-003.md`. | Saiful's run; mobile test. |
| CUS-SES-004 | `POST /api/v1/customer/logout` | 2026-12-08: login Offline, token and device_token emptied, device row kept (DB verified); ended token rejected 401 after about 50 ms; login again issues a new token. Contract: `contracts/customer-profile-session/CUS-SES-004.md`. | Empty-token lookup after logout (KI-SEC-014); Saiful's run; mobile test. |

## Duplicate, disabled and unreachable routes

| Finding | Detail |
| --- | --- |
| Duplicate registration | `POST /api/v1/driver/contactus` at `modules/v1/Driver/route.js:1177` and `:1213`. Express runs the first; the second is unreachable when the first responds. Counted once (DRV-SUP-001). |
| Commented out | `POST /api/v1/driver/update_driver_settlement_amount` at `modules/v1/Driver/route.js:2101`. Not registered; not counted. |
| Conditionally disabled | `GET /api/v1/api_document/user_list` returns 403 unless `ENABLE_DEV_USER_LIST=true` (INT-DOC-003). |
| Blocked by the local gateway | All 7 `/api/v1/redis/*` routes: `docker/nginx/default.conf` returns 403. Reachable only from inside the Docker network. |
| Outside `/api/v1` | IBBL is mounted at `/`. Its callbacks are `/ibbl-payment/{success,fail,cancel}/:invoice_no`; its API routes carry the full `/api/v1/ibbl-payment/...` path inside the route file. |
| Documentation and non-business | 3 `api_document` pages; Express also serves static files from `public/` (not counted). |

## Endpoints by functional group

Auth: `KEY` = API key only, `SESSION` = API key + session token, `NONE` = no check, `CALLBACK` = provider callback. Full detail per endpoint is in `API_INVENTORY.csv`.

### 00 Application Bootstrap and Shared Services

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| APP-BOOT-001 | POST | `/api/v1/customer/api_version` | KEY | P0 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Customer/route.js:2392` |
| APP-BOOT-002 | POST | `/api/v1/driver/api_version` | KEY | P0 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Driver/route.js:2440` |
| APP-BOOT-003 | POST | `/api/v1/customer/get_service_city_list` | KEY | P0 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Customer/route.js:2250` |
| APP-BOOT-004 | POST | `/api/v1/driver/get_service_city_list` | KEY | P0 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Driver/route.js:2223` |
| APP-BOOT-005 | POST | `/api/v1/customer/terms_and_condition` | KEY | P1 | BLOCKED | REQUIRES_APPROVED_CONTENT | `modules/v1/Customer/route.js:2220` |

### 01.01 Customer: Authentication and Registration

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-AUTH-001 | POST | `/api/v1/customer/otp_verification` | KEY | P0 | BACKEND_VERIFIED | REQUIRES_TEST_DATA, local table otherwise empty). Admin panel entity expects insert_by, not otp (KI-DEP-010) | `modules/v1/Customer/route.js:19` |
| CUS-AUTH-002 | POST | `/api/v1/customer/verification` | KEY | P0 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Customer/route.js:182` |
| CUS-AUTH-003 | POST | `/api/v1/customer/verify_referral_code` | KEY | P1 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Customer/route.js:231` |
| CUS-AUTH-004 | POST | `/api/v1/customer/signup` | KEY | P0 | BACKEND_VERIFIED | MISSING_COLUMN, REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:374` |
| CUS-AUTH-005 | POST | `/api/v1/customer/login` | KEY | P0 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Customer/route.js:535` |

### 01.02 Customer: Profile and Account

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-PRO-001 | POST | `/api/v1/customer/details` | SESSION | P0 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Customer/route.js:592` |
| CUS-PRO-002 | POST | `/api/v1/customer/edit_profile` | SESSION | P1 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Customer/route.js:633` |

### 01.03 Customer: Device and Session Management

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-SES-001 | POST | `/api/v1/customer/update_device` | SESSION | P1 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Customer/route.js:742` |
| CUS-SES-002 | POST | `/api/v1/customer/update_uuid` | SESSION | P1 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Customer/route.js:2692` |
| CUS-SES-003 | POST | `/api/v1/customer/update_location` | SESSION | P1 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Customer/route.js:697` |
| CUS-SES-004 | POST | `/api/v1/customer/logout` | SESSION | P0 | BACKEND_VERIFIED | AVAILABLE | `modules/v1/Customer/route.js:1945` |

### 01.04 Customer: Saved Addresses

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-ADR-001 | POST | `/api/v1/customer/add_address` | SESSION | P2 | DISCOVERED | AVAILABLE | `modules/v1/Customer/route.js:940` |
| CUS-ADR-002 | POST | `/api/v1/customer/get_address_list` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:978` |
| CUS-ADR-003 | POST | `/api/v1/customer/delete_address` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1019` |

### 01.05 Customer: Vehicle and Service Discovery

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-VEH-001 | POST | `/api/v1/customer/get_vehicle_list` | KEY | P0 | DISCOVERED | AVAILABLE | `modules/v1/Customer/route.js:154` |
| CUS-VEH-002 | POST | `/api/v1/customer/get_vehicle_list_for_app_backup` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2735` |
| CUS-VEH-003 | POST | `/api/v1/customer/h3_query` | KEY | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2519` |
| CUS-VEH-004 | POST | `/api/v1/customer/surge_and_hot_zone` | SESSION | P1 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Customer/route.js:2764` |

### 01.06 Customer: Fare Estimation

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-FARE-001 | POST | `/api/v1/customer/vehicle_fareestimation` | SESSION | P0 | BLOCKED | MISSING_COLUMN, REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:271` |
| CUS-FARE-002 | POST | `/api/v1/customer/vehicle_fareestimation_new` | SESSION | P0 | BLOCKED | MISSING_COLUMN, REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2080` |
| CUS-FARE-003 | POST | `/api/v1/customer/fareestimation` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1236` |
| CUS-FARE-004 | POST | `/api/v1/customer/vehicle_fareestimation_for_parcel` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:322` |

### 01.07 Customer: Nearby Drivers

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-NEAR-001 | POST | `/api/v1/customer/nearby_driver` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1191` |
| CUS-NEAR-002 | POST | `/api/v1/customer/get_drivers_latlong` | SESSION | P1 | DISCOVERED | AVAILABLE | `modules/v1/Customer/route.js:1100` |

### 01.08 Customer: Ride Booking

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-BOOK-001 | POST | `/api/v1/customer/place_order` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1501` |
| CUS-BOOK-002 | POST | `/api/v1/customer/confirm_ride` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1631` |
| CUS-BOOK-003 | POST | `/api/v1/customer/multiple-parcel-request` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2824` |

### 01.09 Customer: Active Ride Management

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-ACT-001 | POST | `/api/v1/customer/check_ride_status` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1149` |
| CUS-ACT-002 | POST | `/api/v1/customer/cancel_request` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1587` |
| CUS-ACT-003 | POST | `/api/v1/customer/send_message` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1962` |
| CUS-ACT-004 | POST | `/api/v1/customer/chat_history` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1997` |

### 01.10 Customer: Ride History and Rating

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-HIST-001 | POST | `/api/v1/customer/ride_details` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1677` |
| CUS-HIST-002 | POST | `/api/v1/customer/my_rides` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1765` |
| CUS-HIST-003 | POST | `/api/v1/customer/add_rate` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1720` |

### 01.11 Customer: Wallet and Payments

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-PAY-001 | POST | `/api/v1/customer/get_cards` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:865` |
| CUS-PAY-002 | POST | `/api/v1/customer/add_card` | SESSION | P2 | DISCOVERED | AVAILABLE | `modules/v1/Customer/route.js:906` |
| CUS-PAY-003 | POST | `/api/v1/customer/add_amount` | SESSION | P1 | DISCOVERED | AVAILABLE | `modules/v1/Customer/route.js:1817` |
| CUS-PAY-004 | POST | `/api/v1/customer/get_wallet_listing` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1861` |

### 01.12 Customer: Referral and Promotions

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-PROMO-001 | POST | `/api/v1/customer/get_current_promotions_home_pages` | KEY | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2476` |
| CUS-PROMO-002 | POST | `/api/v1/customer/get_current_available_promocode` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2433` |
| CUS-PROMO-003 | POST | `/api/v1/customer/get_promocode_type_list` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1332` |
| CUS-PROMO-004 | POST | `/api/v1/customer/add_promocode_document` | SESSION | P2 | BLOCKED | MISSING_PROCEDURE, REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1288` |
| CUS-PROMO-005 | POST | `/api/v1/customer/verify_promocode` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1373` |
| CUS-PROMO-006 | POST | `/api/v1/customer/verify_business_discount` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1419` |
| CUS-PROMO-007 | POST | `/api/v1/customer/get_verified_promocode_list` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1460` |
| CUS-PROMO-008 | POST | `/api/v1/customer/get_current_bonus` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2344` |
| CUS-PROMO-009 | POST | `/api/v1/customer/my_referrer_users` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2605` |
| CUS-PROMO-010 | POST | `/api/v1/customer/my_direct_booking_referrer_users` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2648` |

### 01.13 Customer: Notifications

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-NOTI-001 | POST | `/api/v1/customer/notification_list` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1049` |
| CUS-NOTI-002 | POST | `/api/v1/customer/app_notifications` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2046` |

### 01.14 Customer: Support and Safety

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CUS-SUP-001 | POST | `/api/v1/customer/contactus` | SESSION | P2 | DISCOVERED | AVAILABLE | `modules/v1/Customer/route.js:791` |
| CUS-SUP-002 | POST | `/api/v1/customer/feedback` | SESSION | P2 | DISCOVERED | AVAILABLE | `modules/v1/Customer/route.js:828` |
| CUS-SUP-003 | POST | `/api/v1/customer/add_sosrequest` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:1911` |
| CUS-SUP-004 | POST | `/api/v1/customer/get_complain_type_list` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2127` |
| CUS-SUP-005 | POST | `/api/v1/customer/add_complain` | SESSION | P2 | DISCOVERED | AVAILABLE | `modules/v1/Customer/route.js:2168` |

### 02.01 Driver: Authentication and Registration

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-AUTH-001 | POST | `/api/v1/driver/otp_verification` | KEY | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:14` |
| DRV-AUTH-002 | POST | `/api/v1/driver/verification` | KEY | P0 | DISCOVERED | AVAILABLE | `modules/v1/Driver/route.js:81` |
| DRV-AUTH-003 | POST | `/api/v1/driver/verify_referral_code` | KEY | P2 | DISCOVERED | AVAILABLE | `modules/v1/Driver/route.js:129` |
| DRV-AUTH-004 | POST | `/api/v1/driver/signup` | KEY | P0 | DISCOVERED | MISSING_COLUMN, REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:169` |
| DRV-AUTH-005 | POST | `/api/v1/driver/login` | KEY | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:336` |

### 02.02 Driver: Profile and Documents

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-PRO-001 | POST | `/api/v1/driver/details` | SESSION | P0 | BLOCKED | MISSING_PROCEDURE, REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:953` |
| DRV-PRO-002 | POST | `/api/v1/driver/edit_profile` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1011` |
| DRV-PRO-003 | POST | `/api/v1/driver/add_driver_info` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:415` |
| DRV-PRO-004 | POST | `/api/v1/driver/add_company_info` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:475` |
| DRV-PRO-005 | POST | `/api/v1/driver/save_edit_driver_documents` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:654` |
| DRV-PRO-006 | POST | `/api/v1/driver/edit_driver_documents` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:770` |
| DRV-PRO-007 | POST | `/api/v1/driver/add_bank_info` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:904` |
| DRV-PRO-008 | POST | `/api/v1/driver/apply_intercity` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:815` |
| DRV-PRO-009 | POST | `/api/v1/driver/apply_intercity_current_status` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:862` |
| DRV-PRO-010 | POST | `/api/v1/driver/apply_parcel` | SESSION | P2 | DISCOVERED | AVAILABLE | `modules/v1/Driver/route.js:2687` |
| DRV-PRO-011 | POST | `/api/v1/driver/apply_parcel_current_status` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2729` |

### 02.03 Driver: Vehicle Management

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-VEH-001 | POST | `/api/v1/driver/get_vehicle_list` | KEY | P1 | DISCOVERED | AVAILABLE | `modules/v1/Driver/route.js:387` |
| DRV-VEH-002 | POST | `/api/v1/driver/get_vehicle_make_list` | KEY | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2543` |
| DRV-VEH-003 | POST | `/api/v1/driver/get_vehicle_make_by_made_list` | KEY | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2584` |
| DRV-VEH-004 | POST | `/api/v1/driver/add_vehicle_info` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:528` |
| DRV-VEH-005 | POST | `/api/v1/driver/add_vehicle_owner_info` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:606` |

### 02.04 Driver: Device and Session Management

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-SES-001 | POST | `/api/v1/driver/update_device` | SESSION | P1 | DISCOVERED | AVAILABLE | `modules/v1/Driver/route.js:1082` |
| DRV-SES-002 | POST | `/api/v1/driver/update_uuid` | SESSION | P1 | DISCOVERED | AVAILABLE | `modules/v1/Driver/route.js:2906` |
| DRV-SES-003 | POST | `/api/v1/driver/logout` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2015` |

### 02.05 Driver: Online and Offline Availability

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-AVL-001 | POST | `/api/v1/driver/serviceonoff` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1249` |
| DRV-AVL-002 | POST | `/api/v1/driver/parcel_on_off` | SESSION | P2 | DISCOVERED | AVAILABLE | `modules/v1/Driver/route.js:1294` |
| DRV-AVL-003 | POST | `/api/v1/driver/make_driver_free` | SESSION | P1 | DISCOVERED | AVAILABLE | `modules/v1/Driver/route.js:2656` |
| DRV-AVL-004 | POST | `/api/v1/driver/insert_driver_data` | SESSION | P2 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Driver/route.js:2950` |
| DRV-AVL-005 | POST | `/api/v1/driver/driver_daily_data_insert` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2992` |

### 02.06 Driver: Location Management

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-LOC-001 | POST | `/api/v1/driver/update_location` | SESSION | P0 | DISCOVERED | AVAILABLE | `modules/v1/Driver/route.js:1131` |
| DRV-LOC-002 | POST | `/api/v1/driver/lookup_polygon` | SESSION | P2 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Driver/route.js:2773` |
| DRV-LOC-003 | POST | `/api/v1/driver/add_driver_location_preference` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2132` |
| DRV-LOC-004 | POST | `/api/v1/driver/get_driver_preference_location_today` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2177` |

### 02.07 Driver: Ride Requests

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-REQ-001 | POST | `/api/v1/driver/check_ride_status` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1438` |
| DRV-REQ-002 | POST | `/api/v1/driver/accept_request` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1480` |
| DRV-REQ-003 | POST | `/api/v1/driver/reject_request` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1524` |

### 02.08 Driver: Active Ride Management

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-ACT-001 | POST | `/api/v1/driver/arrived_request` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1568` |
| DRV-ACT-002 | POST | `/api/v1/driver/start_request` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1612` |
| DRV-ACT-003 | POST | `/api/v1/driver/complete_request` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1659` |
| DRV-ACT-004 | POST | `/api/v1/driver/cancel_request` | SESSION | P0 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1707` |
| DRV-ACT-005 | POST | `/api/v1/driver/send_message` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1936` |
| DRV-ACT-006 | POST | `/api/v1/driver/chat_history` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1971` |

### 02.09 Driver: Ride History

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-HIST-001 | POST | `/api/v1/driver/ride_details` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1751` |
| DRV-HIST-002 | POST | `/api/v1/driver/my_rides` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1794` |
| DRV-HIST-003 | POST | `/api/v1/driver/all_rides` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1839` |
| DRV-HIST-004 | POST | `/api/v1/driver/add_rate` | SESSION | P1 | BLOCKED | MISSING_PROCEDURE, REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1389` |

### 02.10 Driver: Earnings and Settlement

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-ERN-001 | POST | `/api/v1/driver/earning_details` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1890` |
| DRV-ERN-002 | POST | `/api/v1/driver/driver_settlement_amount` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2069` |
| DRV-ERN-003 | POST | `/api/v1/driver/add_withdraw_request` | SESSION | P2 | DISCOVERED | AVAILABLE | `modules/v1/Driver/route.js:2359` |
| DRV-ERN-004 | POST | `/api/v1/driver/driver_payment_history` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2394` |
| DRV-ERN-005 | POST | `/api/v1/driver/get_driver_comission` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:3034` |

### 02.11 Driver: Incentives and Targets

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-INC-001 | POST | `/api/v1/driver/get_current_promotion` | SESSION | P2 | BLOCKED | MISSING_PROCEDURE, REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2263` |
| DRV-INC-002 | POST | `/api/v1/driver/get_current_bonus` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2311` |
| DRV-INC-003 | POST | `/api/v1/driver/driver_leader_board` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2625` |
| DRV-INC-004 | POST | `/api/v1/driver/my_referrer_users` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2819` |
| DRV-INC-005 | POST | `/api/v1/driver/my_direct_booking_referrer_users` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2862` |

### 02.12 Driver: Notifications

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-NOTI-001 | POST | `/api/v1/driver/notification_list` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:1338` |
| DRV-NOTI-002 | POST | `/api/v1/driver/app_notifications` | SESSION | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2035` |
| DRV-NOTI-003 | POST | `/api/v1/driver/notification_for_service_on` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2482` |
| DRV-NOTI-004 | POST | `/api/v1/driver/notification_for_vehicle` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:2511` |

### 02.13 Driver: Support

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DRV-SUP-001 | POST | `/api/v1/driver/contactus` | SESSION | P2 | DISCOVERED | AVAILABLE | `modules/v1/Driver/route.js:1177` |

### 03.01 Parcel: Corporate Business Setup

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PAR-BIZ-001 | POST | `/api/v1/parcel/add_parcel_business` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:11` |
| PAR-BIZ-002 | POST | `/api/v1/parcel/add_parcel_business_outlet` | SESSION | P2 | DISCOVERED | AVAILABLE | `modules/v1/Parcel/route.js:62` |
| PAR-BIZ-003 | GET | `/api/v1/parcel/get_parcel_business_info` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:108` |

### 03.02 Parcel: Corporate Orders

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PAR-ORD-001 | POST | `/api/v1/parcel/add_parcel_business_order` | SESSION | P2 | DISCOVERED | AVAILABLE | `modules/v1/Parcel/route.js:151` |
| PAR-ORD-002 | POST | `/api/v1/parcel/corporate_place_order` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:201` |
| PAR-ORD-003 | POST | `/api/v1/parcel/my_corporate_parcel` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:245` |
| PAR-ORD-004 | POST | `/api/v1/parcel/upload_bulk_corporate_parcel` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:380` |

### 03.03 Parcel: Driver Delivery

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PAR-DLV-001 | POST | `/api/v1/parcel/corporate_parcel_assign_driver` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:289` |
| PAR-DLV-002 | POST | `/api/v1/parcel/driver_corporate_parcel_list` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:333` |
| PAR-DLV-003 | PUT | `/api/v1/parcel/corporate_parcel_status_update` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:471` |
| PAR-DLV-004 | GET | `/api/v1/parcel/driver_parcel_current_due` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:520` |
| PAR-DLV-005 | POST | `/api/v1/parcel/resend_corporate_parcel_otp` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:563` |

### 03.04 Parcel: Tracking

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PAR-TRK-001 | POST | `/api/v1/parcel/corporate_parcel_tracker` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:608` |

### 04.01 Bus Coach: Search and Availability

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BUS-SRCH-001 | POST | `/api/v1/bus_coach/get_city_list` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Bus_coach/route.js:19` |
| BUS-SRCH-002 | POST | `/api/v1/bus_coach/search_bus_coach` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Bus_coach/route.js:53` |
| BUS-SRCH-003 | POST | `/api/v1/bus_coach/seat_availability` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Bus_coach/route.js:105` |
| BUS-SRCH-004 | POST | `/api/v1/bus_coach/get_mediator_points` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Bus_coach/route.js:155` |

### 04.02 Bus Coach: Booking

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BUS-BOOK-001 | POST | `/api/v1/bus_coach/seats_booking` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Bus_coach/route.js:202` |
| BUS-BOOK-002 | POST | `/api/v1/bus_coach/confirm_booking` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Bus_coach/route.js:316` |
| BUS-BOOK-003 | POST | `/api/v1/bus_coach/cancel_booking` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Bus_coach/route.js:267` |
| BUS-BOOK-004 | POST | `/api/v1/bus_coach/booking_details` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Bus_coach/route.js:366` |

### 04.03 Bus Coach: Rating

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BUS-RATE-001 | POST | `/api/v1/bus_coach/add_rate` | SESSION | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Bus_coach/route.js:413` |

### 05.01 Payments: IBBL

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PAY-IBBL-001 | POST | `/api/v1/ibbl-payment/payment-token` | SESSION | P1 | DISCOVERED | AVAILABLE | `modules/v1/Payement_gateway/IBBL/route.js:9` |
| PAY-IBBL-002 | POST | `/api/v1/ibbl-payment/tran-query-status` | SESSION | P1 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Payement_gateway/IBBL/route.js:27` |
| PAY-IBBL-003 | POST | `/api/v1/ibbl-payment/refund` | SESSION | P2 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Payement_gateway/IBBL/route.js:45` |
| PAY-IBBL-004 | GET | `/ibbl-payment/success/:invoice_no` | CALLBACK | P1 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Payement_gateway/IBBL/route.js:65` |
| PAY-IBBL-005 | GET | `/ibbl-payment/fail/:invoice_no` | CALLBACK | P1 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Payement_gateway/IBBL/route.js:82` |
| PAY-IBBL-006 | GET | `/ibbl-payment/cancel/:invoice_no` | CALLBACK | P1 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Payement_gateway/IBBL/route.js:86` |

### 05.02 Payments: bKash B2C

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PAY-BKS-001 | POST | `/api/v1/bkash-payment/grant-token` | KEY | P2 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Payement_gateway/Bkash_b2c/route.js:6` |
| PAY-BKS-002 | GET | `/api/v1/bkash-payment/drl-balance` | KEY | P2 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Payement_gateway/Bkash_b2c/route.js:25` |
| PAY-BKS-003 | POST | `/api/v1/bkash-payment/intra-account-transfer` | KEY | P2 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Payement_gateway/Bkash_b2c/route.js:51` |
| PAY-BKS-004 | POST | `/api/v1/bkash-payment/b2c-payment` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Payement_gateway/Bkash_b2c/route.js:79` |
| PAY-BKS-005 | POST | `/api/v1/bkash-payment/transaction-details` | KEY | P2 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Payement_gateway/Bkash_b2c/route.js:107` |
| PAY-BKS-006 | POST | `/api/v1/bkash-payment/transaction-details-driver` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Payement_gateway/Bkash_b2c/route.js:125` |

### 06.01 Referral Bonus

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| REF-BON-001 | POST | `/api/v1/referral-bonus/referral_bonuses` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Referrel_bonus/route.js:10` |
| REF-BON-002 | POST | `/api/v1/referral-bonus/wallet_amount_add` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Referrel_bonus/route.js:33` |
| REF-BON-003 | POST | `/api/v1/referral-bonus/update_campaign_wallet` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Referrel_bonus/route.js:56` |

### 06.02 Campaigns

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CMP-DRV-001 | POST | `/api/v1/campaign/get-driver` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Campaign/route.js:7` |
| CMP-DRV-002 | POST | `/api/v1/campaign/get-total-driver` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Campaign/route.js:30` |

### 07.01 Internal: Redis Cache Administration

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| INT-CACHE-001 | POST | `/api/v1/redis/save-token` | NONE | P2 | DISCOVERED | AVAILABLE | `modules/v1/Caching_service/route.js:10` |
| INT-CACHE-002 | POST | `/api/v1/redis/save-h3-resolution-key` | NONE | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Caching_service/route.js:33` |
| INT-CACHE-003 | POST | `/api/v1/redis/save-h3-resolution-value` | NONE | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Caching_service/route.js:56` |
| INT-CACHE-004 | POST | `/api/v1/redis/get_current_promotions_home_pages_admin` | NONE | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Caching_service/route.js:79` |
| INT-CACHE-005 | POST | `/api/v1/redis/app_notification_admin` | NONE | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Caching_service/route.js:102` |
| INT-CACHE-006 | POST | `/api/v1/redis/surge` | NONE | P1 | DISCOVERED | AVAILABLE | `modules/v1/Caching_service/route.js:126` |
| INT-CACHE-007 | POST | `/api/v1/redis/driver_comission` | NONE | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Caching_service/route.js:155` |

### 07.02 Internal: API Documentation

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| INT-DOC-001 | GET | `/api/v1/api_document/api_docs` | NONE | P2 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Api_document/route.js:14` |
| INT-DOC-002 | GET | `/api/v1/api_document/code` | NONE | P2 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Api_document/route.js:18` |
| INT-DOC-003 | GET | `/api/v1/api_document/user_list` | NONE | P2 | DISCOVERED | AVAILABLE | `modules/v1/Api_document/route.js:21` |

### 07.03 Internal: Administrative and Operational Triggers

| API ID | Method | Endpoint | Auth | Priority | Status | Database | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| INT-OPS-001 | POST | `/api/v1/customer/gp_send_sms` | SESSION | P2 | DISCOVERED | NO_DATABASE_ACCESS_DETECTED | `modules/v1/Customer/route.js:2291` |
| INT-OPS-002 | POST | `/api/v1/customer/fake_ride` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2562` |
| INT-OPS-003 | POST | `/api/v1/customer/update-vehicle-list` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Customer/route.js:2795` |
| INT-OPS-004 | POST | `/api/v1/driver/update-driver-comission` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Driver/route.js:3077` |
| INT-OPS-005 | POST | `/api/v1/parcel/upload_bulk_corporate_parcel_from_panel` | KEY | P2 | DISCOVERED | REQUIRES_SEED_DATA | `modules/v1/Parcel/route.js:424` |
