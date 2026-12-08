# DigitalRide API Dependency Map

Source commit: `15256c1`. Analysed 2026-12-07. API IDs refer to `API_INVENTORY.csv`.

A customer can only book a ride when a driver is already logged in, online and sending a location. So the driver app's core endpoints must work before the customer booking endpoints can be tested end to end. Everything before that point can be built in parallel.

## Core ride journey: customer and driver

```mermaid
flowchart TD
    subgraph Shared["Both apps"]
        B1["APP-BOOT-001/002 api_version"]
        B2["APP-BOOT-003/004 get_service_city_list"]
    end
    subgraph Driver["Driver app"]
        D1["DRV-AUTH-001/002 OTP and verification"]
        D2["DRV-AUTH-005 login (driver token)"]
        D3["DRV-PRO-001 details (BLOCKED: missing procedure)"]
        D4["DRV-AVL-001 serviceonoff (go online)"]
        D5["DRV-LOC-001 update_location"]
        D6["DRV-REQ-001 check_ride_status"]
        D7["DRV-REQ-002 accept_request"]
        D8["DRV-ACT-001 arrived_request"]
        D9["DRV-ACT-002 start_request"]
        D10["DRV-ACT-003 complete_request"]
    end
    subgraph Customer["Customer app"]
        C1["CUS-AUTH-001/002 OTP and verification"]
        C2["CUS-AUTH-004 signup / CUS-AUTH-005 login (customer token)"]
        C3["CUS-VEH-001 get_vehicle_list"]
        C4["CUS-NEAR-001 nearby_driver"]
        C5["CUS-FARE-001/002 fare estimate (BLOCKED: missing column)"]
        C6["CUS-BOOK-001 place_order"]
        C7["CUS-ACT-001 check_ride_status"]
        C8["CUS-HIST-001 ride_details"]
        C9["CUS-HIST-003 add_rate"]
    end
    B1 --> D1 --> D2 --> D3
    D2 --> D4 --> D5
    B1 --> C1 --> C2 --> C3 --> C5
    D5 -. "an online driver with a location" .-> C4
    C3 --> C4 --> C6
    C5 --> C6
    C6 -. "ride request (push / MQTT / polling)" .-> D6
    D6 --> D7 --> D8 --> D9 --> D10
    D7 -. "status visible to customer" .-> C7
    D10 -. "completed ride" .-> C8 --> C9
```

Dashed arrows cross from one app to the other. They are where both apps and the backend must be ready together.

How a ride request reaches the driver (push, MQTT or the driver app polling `check_ride_status`) is REQUIRES_ANALYSIS. Push and MQTT cannot reach real services from the local stack (see External integrations), so polling may be the only local path.

## Customer and driver dependencies by batch

| Customer step | Needs from the driver side | Needs from the backend |
| --- | --- | --- |
| Sign up, login, profile | Nothing | Customer auth (verified), `tbl_static_otp` seed for OTP |
| Vehicle list | Nothing | `tbl_vehicle` (seeded, 26 rows); Redis vehicle cache (REQUIRES_ANALYSIS) |
| Nearby drivers | A logged-in, verified driver who is online with a recent location | Driver seed data (details, documents, vehicle, bank info) |
| Fare estimate | Nothing | KI-DEF-003 fixed; fare tables seeded; distance service decision |
| Place order | An online driver of the requested vehicle type | Commission, settings and fare seed data; push/MQTT decision |
| Ride status, details, rating | Driver accepts, arrives, starts and completes | Same as above |

Driver login rejects accounts that are not fully set up: code `17` documents not verified, `18` no bank data, `19` licence expired (`Driver/driver_model.js` `login`). A demo driver therefore needs seeded `tbl_driver_details`, `tbl_driver_document`, `tbl_driver_vehicle` and `tbl_bankinfo` rows, normally created through the admin panel.

## Database dependencies

The live local database (87 tables, schema = bootstrap = dump + migrations 001-004) contains every table the code references. The gaps are stored procedures, two columns, and data.

| Status | Object | Endpoints | Notes |
| --- | --- | --- | --- |
| MISSING_PROCEDURE | `getDriverSettlementAmount` | DRV-PRO-001 | P0: `driver/details` |
| MISSING_PROCEDURE | `rideTargetBonusByUserId` | DRV-HIST-004 | |
| MISSING_PROCEDURE | `RideTargetBonusAchivementByUserId` | DRV-INC-001 | |
| MISSING_PROCEDURE | `GenerateUniqueValue` | CUS-PROMO-004 | |
| MISSING_COLUMN | `tbl_vehicle.order_in` | CUS-FARE-001, CUS-FARE-002 | P0 fare estimation |
| MISSING_COLUMN | `tbl_referral_bonus.city_id` | CUS-AUTH-004, DRV-AUTH-004 | Referral branch only; deferred to REC-B12 (decision 4) |
| RESOLVED_LOCALLY | `tbl_cms_pages.contents_bn` | APP-BOOT-005 | Bangla terms. Migration 005 applied to the local database 2026-12-08 (decision 5). Column present and NULL; approved content still needed (KI-DEP-005) |
| REQUIRES_APPROVED_TEST_DATA | `tbl_static_otp` | CUS-AUTH-001, DRV-AUTH-001 | Static OTP numbers, so OTP can be tested without SMS (KI-DEP-007). Development fixture `testing/fixtures/rec-b03_fixtures.sql` approved for local use (decision 1). Admin entity expects `insert_by`, not `otp` (KI-DEP-010) |
| REQUIRES_APPROVED_CONTENT | `tbl_cms_pages` | APP-BOOT-005 | Approved Bangla terms; confirmation of the English terms (KI-DEP-005, KI-DEP-006) |
| MISSING_VIEW | None | | No views are referenced |
| REQUIRES_SEED_DATA | 67 of the 72 referenced tables are empty | 123 endpoints | Only `tbl_api_version`, `tbl_city`, `tbl_vehicle`, `tbl_user`, `tbl_user_device` have rows |
| REQUIRES_ANALYSIS | Columns written through `SET ?` objects | Most write endpoints | Not checkable statically |

Empty tables most often read by P0 endpoints, in order: `tbl_ride` (12 endpoints), `tbl_notification` (11), `tbl_ride_location`, `tbl_driver_document`, `tbl_driver_details`, `tbl_driver_vehicle` (5 each), `tbl_referral_use`, `tbl_fare_with_time`, `tbl_usedpromocode` (4 each), `tbl_zones_sub`, `tbl_price_zone_basis`, `tbl_company_details`, `tbl_vehicle_owner`, `tbl_bankinfo`, `tbl_driver_service_login` (3 each). Tables such as `tbl_ride` and `tbl_notification` are filled by the journey itself. Configuration tables (fares, zones, settings, commission, static OTP, city-wise vehicles) need seed data.

The rebuilt MySQL image does not change an existing volume. Any future schema fix (procedure, column) must be applied as a numbered migration and to `docker/mysql/bootstrap/01-recovery-schema.sql`, as CLAUDE.md requires.

## Administration system dependencies

Found while recovering the backend; for the technical lead's parallel recovery of the .NET admin panel (`adminpanel_digitalride`, baseline `723cb55`) and AngularJS frontend (`adminpanel_frontend`, baseline `cb5062f`). Nothing in this repository writes these tables or values. The admin repositories were read as reference only, not modified.

### Cross-repository findings (2026-12-08, read-only)

- **CMS / `tbl_cms_pages`.** The admin `CmsPages` entity (`Common.Core/Models/EntityModels/CmsPages.cs`) has `id, page_name, title, contents (byte[]), user_type, insertdate`. It does **not** have `contents_bn`, and the recovered table does **not** have `user_type`. The admin CMS controller (`DigitalRide.Api/Controllers/Common/CmsPageController.cs`) writes `contents` with `Encoding.ASCII.GetBytes` (line 86) and reads it with `Encoding.UTF8.GetString` (line 161), and reads lists through a `getallCmsPageview` database view (lines 194, 252). Routes are under `api/Common/CmsPages` (the AngularJS `termsAndCondition.service.ts` calls `.../Update`, `/UpdateStatus`, `/GetAll`). So the admin panel does not populate the Bangla column, and the production origin of `contents_bn` is still unknown (KI-Q-009). The ASCII-write / UTF-8-read mismatch means non-ASCII terms would be corrupted on save by the current admin code — worth flagging for admin recovery.
- **Settlement procedures.** `SettlementManagement.Data/Repositories/SettlementRepository.cs` `CALL`s five stored procedures: `getDriverSettlementAmount` (line 55; shared with the mobile backend, KI-DEF-001), `GetAllDriverSettlementByDriverIdAndDate` (23), `GetDriversSettelementDataNew` (35), `GetDriversSettelementTotalCountSP` (70) and `GetSettlementByFleetSP` (84). None are in the dump, bootstrap or migrations.
- **Database objects overall.** The admin backend references about **70 database views** (names ending `View`/`view`, e.g. `getallcustomerview`, `getalldriverview`, `getallCmsPageview`, `getAllReferralBonusView`, `getAllReferralUseView`) and about **55 stored procedures** (`CALL ...`, e.g. `GetDashboardData`, `GetRideByIdSP`, `getDriverSettlementAmount`). The mobile API uses none of the views and only four of the procedures (KI-DEF-001). The recovered database defines **0 views and 0 routines**, so the admin panel will not run against it until these are restored from a production `mysqldump --routines --triggers` or the DBA (KI-Q-004, KI-DEP-009).
- **Logout / session.** The admin customer `logout` (`CustomerExtendController.cs`) calls `UpdateUserDeviceTokenToEmpty`, which **removes** the device row (`UserDeviceService.cs:65-73`), whereas the mobile backend blanks the token and keeps the row. Either way the plaintext token is cleared; the mobile backend's blank-token behaviour is what enables KI-SEC-014.
- **Customer deactivation.** The admin `CustomerController.UpdateStatus` (lines 146-165) toggles `status` between `Active` and `Inactive` only; it does not clear sessions, which is why a deactivated customer's existing token still passes the mobile middleware (KI-SEC-015).
- **`tbl_static_otp` schema.** The admin `OtpGenerator` entity maps the table to `id, country_code, phone, user_type, insert_by, insertdate` — `insert_by` but no `otp` column; the recovered table has `otp` and no `insert_by` (KI-DEP-010).

| Dependency | Backend use | What to look for in the admin system | Found in |
| --- | --- | --- | --- |
| `tbl_cms_pages` (terms, privacy policy, about us) | APP-BOOT-005 reads row id 1 (`contents`, `contents_bn`) | CMS editor confirmed (`CmsPageController`, `getallCmsPageview`); still open: where `contents_bn` comes from, since the admin entity lacks it (KI-Q-009) | REC-B01, REC-B03 |
| `tbl_static_otp` | CUS-AUTH-001 (and driver OTP) returns OTP 1234 for listed numbers | Admin maintains it (`OtpGenerator`); confirm the production column set (`otp` vs `insert_by`, KI-DEP-010) | REC-B02, REC-B03 |
| Customer `status` (`Active`, `Inactive`, `Deleted`, `Not Approved`) | CUS-AUTH-005 answers `'3'` for any non-Active customer | Who deactivates or deletes customers, and whether `Not Approved` is used for customers | REC-B02 |
| `tbl_referral_bonus` (amount, limits, percentages, by user type, vehicle and city) | Signup referral branch (KI-DEF-002 needs `city_id`) | The table definition including `city_id`, and the referral bonus rules screen | REC-B02 |
| `tbl_api_version`, `tbl_city` | APP-BOOT-001 to 004 | Version and service-city maintenance (KI-Q-010, KI-Q-011) | REC-B01 |
| Missing stored procedures and views | DRV-PRO-001, DRV-HIST-004, DRV-INC-001, CUS-PROMO-004; whole admin panel | ~55 procedures and ~70 views referenced by the admin backend, 0 defined in the recovered DB. Restore from a production `mysqldump --routines --triggers` (KI-DEF-001, KI-DEP-009, KI-Q-004) | REC-API-001, REC-B03 |
| Session clearing on logout / deactivation | All session endpoints | Admin logout removes the device row; deactivation changes `status` only. Align with the auth remediation plan (KI-SEC-014, KI-SEC-015) | REC-B03 |

## External integrations

With `docker-compose-dev.yml`, the API container is on an internal Docker network with no internet access. External calls fail locally instead of reaching production. This protects production; it also means every endpoint below needs a decision before it can be tested.

| Dependency | Endpoints | P0 endpoints affected | Available locally | Synthetic data enough | Mock or sandbox needed | Configuration missing | Blocks December demo |
| --- | ---: | --- | --- | --- | --- | --- | --- |
| Redis | 15 | DRV-AUTH-004, DRV-AUTH-005, DRV-SES-003 | Yes (container) | Yes, once cache keys are written | No | No | Possibly: driver login and cached lists need keys. The admin routes that write them are blocked at the gateway |
| SMS (Grameenphone, SSL Wireless) | 6 | CUS-AUTH-001, DRV-AUTH-001 | No | Yes: numbers in `tbl_static_otp` get OTP `1234` without SMS | Not for OTP if static OTPs are seeded; yes for other SMS | Credentials are hard-coded (KI-SEC-005) | No, if static OTP is seeded |
| Google Distance Matrix | 8 | CUS-AUTH-004 (referral only), CUS-FARE-001/002, CUS-BOOK-001, DRV-ACT-003 | No | No | Yes, or a restricted sandbox key with egress | `GOOGLE_API_KEY` empty | Likely: fare, booking and trip completion |
| Routing service `route.digitalrideglobal.com` | 7 | CUS-FARE-001/002, DRV-ACT-003 | No | No | Yes | Hard-coded URL | Likely, with Google |
| Push (FCM / APNs) | 19 | Booking, accept, arrive, start, complete, cancel, driver login | No | No | Yes | `PUSH_KEY` empty; `pem/` certificates local only | Likely for live notifications; REQUIRES_ANALYSIS whether failures stop the request |
| MQTT | 19 | Same as push | No (hard-coded public IP) | No | Yes: a local broker needs a code or configuration change | Broker address hard-coded (KI-SEC-006) | Likely for live tracking |
| AWS S3 | 4 | CUS-BOOK-001, DRV-ACT-003 | No | No | Yes | `BUCKET_*` empty | REQUIRES_ANALYSIS |
| Email | 2 | None | No | No | Yes | Not configured | No |
| MongoDB | 2 | None | No (no service in the stack) | Yes, with a local instance | A local container (approval needed) | Hard-coded local URL | No |
| bKash | 6 | None | No | No | Sandbox | `BKASH_*` empty; `BASE_URL` conflict (KI-DEF-006) | No (P2) |
| IBBL CellFin | 4 | None | No | No | Sandbox, needs a code change (production URL hard-coded) | `IBBL_*` empty | No (P1/P2) |
| Stored procedures | 4 | DRV-PRO-001 | No | No | Must be recovered, not invented | Missing | Yes, for `driver/details` |
| Scheduled jobs | Scheduled rides | None directly | Disabled (`ENABLE_SCHEDULED_JOBS=false`) | n/a | n/a | n/a | Only if scheduled rides are demonstrated |
| .NET admin panel | Driver approval, fares, promotions | All driver and fare endpoints | No | Seed scripts can stand in | n/a | n/a | Seed data is required instead |

H3 (`h3-js`) is a local library and needs no service.

No external service was called during this analysis.

## Mobile journeys and endpoints

| Journey | App | Endpoints in order | Blockers |
| --- | --- | --- | --- |
| Start-up | Both | APP-BOOT-001/002 → APP-BOOT-003/004 | Seed `tbl_api_version` exists |
| Customer registration and login | Customer | CUS-AUTH-001 → CUS-AUTH-002 → CUS-AUTH-004 or CUS-AUTH-005 → CUS-PRO-001 | Static OTP seed |
| Driver login and go online | Driver | DRV-AUTH-001 → DRV-AUTH-002 → DRV-AUTH-005 → DRV-PRO-001 → DRV-AVL-001 → DRV-LOC-001 (repeating) | KI-DEF-001 (details), KI-DEF-011 (serviceonoff), driver seed data |
| Book a ride | Customer | CUS-VEH-001 → CUS-NEAR-001 → CUS-FARE-001/002 → CUS-BOOK-001 → CUS-BOOK-002 → CUS-ACT-001 (repeating) | KI-DEF-003, external services, fare seed data |
| Serve a ride | Driver | DRV-REQ-001 → DRV-REQ-002 → DRV-ACT-001 → DRV-ACT-002 → DRV-ACT-003 | Push/MQTT decision, external services |
| Finish | Both | CUS-HIST-001 → CUS-HIST-003; DRV-HIST-004 | KI-DEF-001 (driver add_rate) |
| Cancel | Both | CUS-ACT-002 or DRV-ACT-004 | Push/MQTT decision |
| Log out | Both | CUS-SES-004, DRV-SES-003 | None found |

Screen names and the exact order are PROPOSED until the mobile developers confirm them.
