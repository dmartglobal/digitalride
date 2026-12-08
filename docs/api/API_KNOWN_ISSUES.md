# DigitalRide API Known Issues

Source commit: `15256c1`. Analysed 2026-12-07. Line numbers refer to that commit (the application source is unchanged at `73ade41`).

Updated 2026-12-07 for REC-B00 and REC-B01: KI-DEF-017 to 020, KI-DEP-005, KI-TOOL-004 and KI-Q-009 to 011 added; KI-TOOL-001 to 003 resolved.

Updated 2026-12-08 for REC-B01 closure and REC-B02 (baseline `4643e5c`, application source unchanged): KI-SEC-011 to 013, KI-DEF-021 and 022, KI-DEP-006 and 007, KI-Q-012 to 015 added; KI-DEF-018, KI-DEP-005, KI-TOOL-004 and KI-Q-009 updated.

This register lists defects, security risks, missing dependencies and open questions found while building the API inventory and recovering its batches. No backend code, schema or configuration issue here has been fixed: recovery does not change them without approval. Each issue needs a technical lead decision before work starts.

Issue IDs are referenced from the `Known Issues` column of `API_INVENTORY.csv`.

- **Source-confirmed** means the code or the live schema shows the problem directly.
- **Suspected** means the code suggests a problem that has not been confirmed by execution or by the business owner.

## Summary

| Category | Source-confirmed | Suspected |
| --- | ---: | ---: |
| Security (KI-SEC) | 12 | 1 |
| Defects (KI-DEF) | 21 | 1 |
| Missing local dependencies (KI-DEP) | 7 | 0 |
| Test tooling (KI-TOOL) | 4 (3 resolved, 1 partly resolved) | 0 |
| Open questions (KI-Q) | | 15 |

## Security findings

### Source-confirmed

| ID | Severity (proposed) | Finding | Location | Affected endpoints |
| --- | --- | --- | --- | --- |
| KI-SEC-001 | High | **Role is not enforced.** `validate_token` looks the token up in `tbl_user_device` joined to `tbl_user` without checking `user_type`. A customer token works on every protected driver endpoint and a driver token on every protected customer endpoint. Example: `customer/details` returns whichever user owns the token (`customer_model.js:319` has no `user_type` filter). | `config/common.js:127` | All 125 session-protected endpoints |
| KI-SEC-002 | High | **SQL built from the token header.** The decrypted `token` header is concatenated into the lookup query. The encryption key ships in the mobile apps, so a crafted header can carry SQL. | `config/common.js:127` | All session-protected endpoints |
| KI-SEC-003 | High | **Public whitelist matches the last path segment in any module.** 37 endpoints need only the app API key, which ships in both mobile apps. These include money movement and admin actions: `bkash-payment/b2c-payment`, `bkash-payment/intra-account-transfer`, `referral-bonus/wallet_amount_add`, `referral-bonus/update_campaign_wallet`, `customer/fake_ride` (writes wallets, settlements and rides), `driver/update-driver-comission`, `customer/update-vehicle-list`, `parcel/upload_bulk_corporate_parcel_from_panel`, `campaign/get-driver`. | `config/common.js:77` | See `Authentication` = "API key only" in the CSV |
| KI-SEC-004 | Medium | **Redis admin routes have no authentication in Express.** `/api/v1/redis/*` is mounted before `validate_token`. Only the local Nginx gateway blocks them (HTTP 403). The production gateway configuration is unknown. | `server.js:79`, `docker/nginx/default.conf` | INT-CACHE-001 to 007 |
| KI-SEC-005 | High | **SMS provider credentials are hard-coded** in source (Grameenphone and SSL Wireless usernames and passwords). They are in Git history. Values are not reproduced here. | `config/common.js:251-252`, `:286-287` | Every endpoint that sends SMS |
| KI-SEC-006 | High | **Production endpoints are hard-coded.** IBBL uses the production CellFin URL; MQTT publishes to a fixed public IP. Outside the isolated dev network, local tests would reach real services. | `modules/v1/Payement_gateway/IBBL/payment_service.js:5`, `config/common.js:44` | PAY-IBBL-001 to 004; 19 endpoints using MQTT |
| KI-SEC-007 | High | **Missing ownership checks.** `delete_address` marks any address deleted by `address_id`, without checking the owner, and concatenates the value into SQL. Other endpoints that take a record ID need the same review. | `modules/v1/Customer/customer_model.js:3078` | CUS-ADR-003; review all ID-taking endpoints |
| KI-SEC-008 | Medium | **Per-request user stored in shared module state.** The middleware writes `globals.login_user_id` and `globals.login_user` on every request. Concurrent requests can overwrite each other's values wherever code reads these globals. `login_user` also reads `lastname`, which the query does not select. | `config/common.js:143-144`, `:163` | Code reading `globals.login_user_id` (REQUIRES_ANALYSIS) |
| KI-SEC-009 | Medium | **Unauthenticated user list.** `api_document/user_list` renders user emails and phones with no authentication when `ENABLE_DEV_USER_LIST=true`. `.env.example` sets the variable twice, `false` then `true`, so a copied example enables it. | `modules/v1/Api_document/route.js:21`, `.env.example:34` and `:80` | INT-DOC-003 |

| KI-SEC-011 | High | **Customer authentication checks no secret on the server.** `login` issues a session token for any registered customer given only a phone (with country code) or an email plus device fields: no OTP and no password is checked. `otp_verification` returns the OTP itself in the response (`data.otp`; `1234` for static numbers), so the OTP can only be compared inside the app. `signup` needs no OTP either. Anyone holding the app API key can obtain a session for any registered customer whose phone or email they know. Runtime-confirmed 2026-12-08 (login by phone and by email with no OTP). Driver login to be checked in REC-B04. | `modules/v1/Customer/route.js:19-80`, `:535`; `Customer/customer_model.js:256` | CUS-AUTH-001, 004, 005 and every customer session endpoint |
| KI-SEC-012 | Medium | **Account and data exposure in authentication.** (1) `verification` tells any API-key holder whether an email or phone is registered. (2) `verify_referral_code` returns the code owner's internal user `id` and concatenates the code into SQL. (3) `signup` and `login` return the whole `tbl_user` row (40 fields, including location, wallet, emergency contact). (4) Session tokens are stored in plain text in `tbl_user_device.token` (runtime-confirmed: the stored value hashes to the returned token). | `Customer/route.js:182`, `Customer/customer_model.js:164`, `:319`, `:2404` | CUS-AUTH-002, 003, 004, 005 |
| KI-SEC-013 | Low | **Personal phone numbers in source.** A commented-out block in `otp_verification` hard-codes 18 phone numbers (Bangladesh and UK) that once received OTP `1234`. They are in Git history. Values are not reproduced here. | `modules/v1/Customer/route.js:84-101` | None (dead code) |

### Suspected

| ID | Finding | Location | What would confirm it |
| --- | --- | --- | --- |
| KI-SEC-010 | **SMS abuse.** `otp_verification` (API key only) and `gp_send_sms` (any session) send an SMS to any `country_code` + `phone`. No rate limit was found. Cost and spam risk. | `modules/v1/Customer/route.js`, `modules/v1/Driver/route.js` | Review of OTP throttling outside the API (gateway, provider) |

SQL built by string concatenation is widespread (see CLAUDE.md). It is not listed per endpoint.

## Defects

### Source-confirmed

| ID | Finding | Location | Affected endpoints |
| --- | --- | --- | --- |
| KI-DEF-001 | **Four stored procedures are missing** from the live database, the bootstrap and the migrations: `getDriverSettlementAmount`, `rideTargetBonusByUserId`, `RideTargetBonusAchivementByUserId`, `GenerateUniqueValue`. Their logic is not recoverable from this repository. | `Driver/driver_model.js:415`, `:1409`, `:3896`; `Customer/customer_model.js:2629` | DRV-PRO-001 (`driver/details`), DRV-HIST-004, DRV-INC-001, CUS-PROMO-004 |
| KI-DEF-002 | **Missing column `tbl_referral_bonus.city_id`.** The referral settings query filters on it and fails. The signup route then reads `settings_result.max_no_of_referral` from an undefined result, which throws inside a database callback and can stop the API process. Only the referral branch is affected. | `config/common.js:1378`; `Customer/route.js:467` | CUS-AUTH-004, DRV-AUTH-004 (with `referral_code`) |
| KI-DEF-003 | **Missing column `tbl_vehicle.order_in`** in the main fare query of `vehicle_details_with_fare_by_city`. | `Customer/customer_model.js:3415` | CUS-FARE-001, CUS-FARE-002 |
| KI-DEF-004 | **Duplicate route** `POST /api/v1/driver/contactus` (lines 1177 and 1213). The second registration is unreachable when the first responds. The inventory uses line 1177 as DRV-SUP-001's source; the implementation is unchanged. | `Driver/route.js:1177`, `:1213` | DRV-SUP-001 |
| KI-DEF-005 | **Dead configuration.** `update_driver_settlement_amount` is commented out (`Driver/route.js:2101`). Five whitelist names match no route: `forgotpassword`, `success`, `fail`, `cancel`, `save-h3-resolution`. | `Driver/route.js:2101`; `config/common.js:77` | None (dead code) |
| KI-DEF-006 | **`BASE_URL` has two meanings.** It is the API's own base URL (`config/constants.js:4`) and the bKash API base URL (`Bkash_b2c/service.js:4`). One value cannot serve both. | as listed | PAY-BKS-001 to 006 |
| KI-DEF-007 | **Duplicate helper** `send_mail` is defined twice in the same object; the second definition (line 850) silently replaces the first (line 326). | `config/common.js:326`, `:850` | Callers of `common.send_mail` |
| KI-DEF-008 | **Inconsistent code type.** Customer login returns the number `1` (and `12`); signup returns the string `'1'`. Clients must compare as text. | `Customer/customer_model.js` `login` | CUS-AUTH-005 and likely others |
| KI-DEF-009 | **Missing translation** `text_customer_detail_found`. Login code `12` returns the key itself as the message. | `languages/en.json` | CUS-AUTH-005 |
| KI-DEF-010 | **Referral branch of signup can hang or skip the limit.** If the bonus setting has no `max_no_of_referral`, no response is sent. The referral limit is read but never compared. | `Customer/route.js:457-490` | CUS-AUTH-004 |
| KI-DEF-011 | **`UPDATE` without `WHERE`** in `update_service`: every call to the online/offline switch overwrites `driver_id` and `login_time` on all rows of `tbl_driver_service_login`. | `Driver/driver_model.js:3331` | DRV-AVL-001 (`driver/serviceonoff`, P0) |
| KI-DEF-012 | **`UPDATE` without `WHERE`** on `tbl_driver_commission` (possibly an intended global version bump). | `Driver/driver_model.js:4508` | INT-OPS-004 |
| KI-DEF-013 | **`UPDATE` without `WHERE`** on `tbl_promotions` (possibly an intended global version bump). | `Customer/vehicle_fare_estimations.js:244` | INT-OPS-003 |
| KI-DEF-014 | **Broken handler** `add_parcel_business_order`: undefined `rules` object, key `'pickup_longitude;'`, reads `req.req.pickup_longitude`, inserts order data into `tbl_parcel_business_outlet` (from CLAUDE.md, still present). | `Parcel/service.js` around 100-135 | PAR-ORD-001 |
| KI-DEF-017 | **`api_version` returns no `code` or `message`.** `common.api_version` calls back with the row only (`callback(result[0])`), so the route builds `{ code: undefined, message: undefined, data }` and the client receives `{"data":{"version":"1.0.0"}}`. Without a `tbl_api_version` row the response is `{}`. The iOS columns `ios_customer` and `ios_driver` are never returned: iOS apps receive the Play Store value. Confirmed by execution 2026-12-07. The apps may depend on this shape, so it is documented, not changed. | `config/common.js:1484-1500`; `Customer/route.js:2392`; `Driver/route.js:2440` | APP-BOOT-001, APP-BOOT-002 |
| KI-DEF-018 | **Missing column `tbl_cms_pages.contents_bn`.** `terms_and_condition` reads `contents` only when `Accept-Language` is exactly `en` or `English`. Any other value, including `bn`, `en-US` or no header, selects `contents_bn`, which exists in neither the dump nor the bootstrap: MySQL error 1054, response code `'0'`. Confirmed by execution 2026-12-07 (local) and by the technical lead's Postman Desktop run (commit `4643e5c`). The original column definition is not in any available source. **Migration `005_add_cms_pages_contents_bn.sql` is proposed, not applied**: `LONGBLOB NULL` after `contents`, guarded so it runs once on any database; the bootstrap schema carries the same column for fresh volumes. Tested on a disposable MySQL 8.0 container (see `reports/REC-B01_CLOSURE.md`). After it, Bangla requests return code `'1'` with `contents: null` until approved Bangla text exists (KI-DEP-005). | `Customer/customer_model.js:3678-3693` | APP-BOOT-005 |
| KI-DEF-019 | **Terms responses use complaint messages, and success without content.** `terms_and_condition` returns "Complain added successfully." on success and "Failed to insert Complain." on error (keys `complain_added_success`, `complain_insert_err`). Without a `tbl_cms_pages` row id 1 it returns code `'1'` with no `data`. Confirmed by execution 2026-12-07. | `Customer/customer_model.js:3678-3693` | APP-BOOT-005 |
| KI-DEF-020 | **Service city list varies by language.** With `Accept-Language: bn` each city is `{ id, name_bn }` instead of `{ id, name }`. For a registered locale other than `en` or `bn` (`tm`) the query string is empty and the response is code `0`. An empty list returns code `1` with "Service city not found" and no `data`, not code `2`. Confirmed for `en` and `bn` by execution 2026-12-07. | `config/common.js:1412-1431` | APP-BOOT-003, APP-BOOT-004 |
| KI-DEF-016 | **Malformed `token` header gets no response.** `validate_token` is `async` and decrypts the header without `try/catch`; `cryptlib.decrypt` throws on input that is not valid ciphertext (checked locally). The rejection is only logged by the `unhandledRejection` handler in `server.js`, so the client waits until the gateway times out (60 s). The `api-key` header already has this protection (commit `fc0db8a`). Not executed against the running stack. | `config/common.js:127`; `server.js:174` | All session-protected endpoints |
| KI-DEF-021 | **`verification` with neither email nor phone fails in SQL.** `check_unique` loops over an empty key object and builds `... AND undefined = ?`: `ER_PARSE_ERROR`, response `'0'` "Error occured, try after some time." The `referral_code` field the route accepts is never checked, so a body with only `referral_code` behaves the same. Runtime-confirmed 2026-12-08. | `Customer/customer_model.js:26-58`, `Customer/route.js:182-227` | CUS-AUTH-002 |
| KI-DEF-022 | **Login reports a database error as "not registered".** When the login query fails, `login` answers `'11'` "This customer is not register", the same as for an unknown customer, so an outage looks like a missing account to the app. Source-confirmed (not reproduced: it needs a failing database). | `Customer/customer_model.js:256-316` (`else` branch of the query callback) | CUS-AUTH-005 |

### Suspected

| ID | Finding | What would confirm it |
| --- | --- | --- |
| KI-DEF-015 | **Unchecked columns.** Columns written through `INSERT ... SET ?` / `UPDATE ... SET ?` objects are not checked statically. Because the schema was partly reconstructed (migrations 003 and 004, columns marked `-- inferred`), some writes may fail with "Unknown column". | Executing each endpoint, or column-by-column review during its recovery batch |

Unused functions with invalid columns (not reachable from any route): `common.get_notification_list` and `common.get_notification_counts` (`tbl_notification.user_id`, `user_type`, `order_type`), `common.get_cms_page_contents` (`tbl_cms_pages.user_type`).

## Missing local dependencies

| ID | Dependency | Detail | Affected endpoints |
| --- | --- | --- | --- |
| KI-DEP-001 | MongoDB | The code connects to a hard-coded local MongoDB URL (`Driver/driver_model.js:3539`, `:4412`, `:4434`). The Docker stack has no MongoDB service. | DRV-AVL-004, DRV-AVL-005 |
| KI-DEP-002 | Seed data | 82 of 87 tables are empty. 123 endpoints read at least one empty table. The P0 ride journey needs drivers with details, documents and vehicles, fare tables (`tbl_fare_with_time`, `tbl_city_wise_fare`, `tbl_price_zone_basis`, `tbl_zones_sub`), `tbl_settings`, `tbl_driver_commission`, `tbl_static_otp` and `tbl_city_wise_vehicle`. | See `DB Dependency Status` in the CSV |
| KI-DEP-003 | Outbound network | `docker-compose-dev.yml` puts the API on an internal network with no internet access. This is a safety property: external calls fail instead of reaching production. Google Distance, routing, SMS, push, MQTT, S3, IBBL and bKash calls therefore fail locally. Whether a failure breaks the request or is ignored must be checked endpoint by endpoint. | 40 endpoints with outbound HTTP; see `API_DEPENDENCY_MAP.md` |
| KI-DEP-005 | Terms and conditions content | `terms_and_condition` needs `tbl_cms_pages` row id 1 with `title`, `contents` (English) and `contents_bn` (Bangla, once KI-DEF-018 is resolved). Environment-specific: the technical lead's database has row id 1 with English text (33,614 bytes, restored from the dump); a fresh Docker volume has no CMS rows. No approved Bangla text exists anywhere. The text must come from the company; the recovery team does not write it or copy English into the Bangla column. | APP-BOOT-005 |
| KI-DEP-004 | Redis cache content | Vehicle lists, H3 surge zones, promotions and notifications are read from Redis. The keys are written by the Redis admin routes, which the local gateway blocks. | CUS-VEH-004, CUS-PROMO-001, CUS-NOTI-002, DRV-NOTI-002, DRV-ERN-005 and others |
| KI-DEP-006 | Company content in `tbl_cms_pages` | Found in the technical lead's database (3 rows, as in the dump: ids 1, 2, 6): (1) the English terms (id 1, `terms_and_conditions`) name Digital Ride Ltd and need company confirmation that they are current; (2) `privacypolicy` (id 2) and (3) `aboutus` (id 6) hold Lorem Ipsum placeholder text; (4) no approved Bangla terms. No registered backend route reads ids 2 and 6 (only the unused `common.get_cms_page_contents`), so they do not block an API; they are probably shown by the admin panel or a website (to confirm). Replacement text is not generated by the recovery team. | APP-BOOT-005; admin panel and public content |
| KI-DEP-007 | Static OTP test numbers | `tbl_static_otp` is empty in the local database. A number listed there for `user_type` `customer` gets OTP `1234` without SMS; every other number goes to the production SMS providers. Nothing in this repository writes the table (admin panel or manual data entry). Approved synthetic numbers are needed to test OTP issuance locally; inserting them is a data change that needs approval. | CUS-AUTH-001 (and DRV-AUTH-001, REC-B04) |

## Test tooling limitations

| ID | Finding | Location |
| --- | --- | --- |
| KI-TOOL-001 | **Resolved in REC-B00.** The Postman collection never sent a `token` header and had no driver session. | `testing/postman/DigitalRide.postman_collection.json` |
| KI-TOOL-002 | **Resolved in REC-B00.** The collection script parsed every request body as JSON, so `GET` requests and requests without a body failed in the script. | same |
| KI-TOOL-003 | **Resolved in REC-B00.** The test script expected business code `1` on every request and stored any returned `token` as `customer_token`. | same |
| KI-TOOL-004 | **Partly resolved.** The technical lead ran the collection (commit `4643e5c`) in Postman Desktop: 25 requests, 107 assertions, 105 passed, 2 failed (both APP-BOOT-005 Bangla, expected), 0 errors. Still pending: Saiful's Postman Desktop run, and a Desktop run of the REC-B02 requests added 2026-12-08 (verified so far with the Node.js stand-in and native requests only). | `docs/API_TESTING.md`, `reports/REC-TEST-002.md` |

## Open questions for the technical lead and business owners

| ID | Question |
| --- | --- |
| KI-Q-001 | Which app version and which fare endpoint is current: `vehicle_fareestimation`, `vehicle_fareestimation_new` or `fareestimation`? |
| KI-Q-002 | Who calls the bKash, referral-bonus and campaign endpoints: the admin panel, a scheduled job, or the apps? This decides their authentication. |
| KI-Q-003 | What do `fake_ride` and `gp_send_sms` do in the business process, and who should be allowed to call them? |
| KI-Q-004 | Can the four missing stored procedures be recovered from a production database or the .NET admin panel's repository? |
| KI-Q-005 | Is there a production database or schema export to confirm the columns marked `-- inferred` in migration 003? |
| KI-Q-006 | What is the production Nginx or load-balancer configuration? Does it also block `/api/v1/redis`? |
| KI-Q-007 | For the December demonstration: may the local stack call sandbox or real external services (Google, push, MQTT), or must they be mocked? |
| KI-Q-008 | Are the mobile app source repositories and current builds available for screen mapping? |
| KI-Q-009 | Where is the approved terms and conditions text (English and Bangla)? Is the English text in the restored database current? What is the production definition of `tbl_cms_pages.contents_bn` (the .NET admin panel's CMS code may show it)? |
| KI-Q-010 | Which service cities should the demonstration database list? Locally only Dhaka (id 1) is active. |
| KI-Q-011 | How do the apps use `api_version`: do they force an update when the store version is newer? Which versions should the demonstration database hold, and do the iOS apps need `ios_customer` / `ios_driver`? |
| KI-Q-012 | Which phone numbers may be used as static OTP test numbers for local testing and the demonstration, and who maintains `tbl_static_otp` (admin panel or manual)? |
| KI-Q-013 | Is customer login without an OTP or password on the server intended (OTP checked only in the app), or did production rely on something not in this repository? `tbl_user` has a `password` and a `changepwdate` column that no customer endpoint checks (KI-SEC-011). |
| KI-Q-014 | Should referral codes match case-insensitively (today they do, through the column collation), and should `verify_referral_code` return the owner's user id to the app? |
| KI-Q-015 | Should a customer who signs up without `city_id` keep `city_id = 0`? Which city do the apps send today? |
