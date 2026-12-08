# DigitalRide API Recovery Roadmap

Source commit: `15256c1` (application source unchanged at `73ade41`). Prepared 2026-12-07; progress updated after REC-B00 and REC-B01. Status: **proposal for technical lead approval.** Priorities, batch order and owners are not approved scope.

The 175 endpoints are grouped into a foundation batch and 14 recovery batches. The 34 P0 endpoints sit in batches B01 to B09. They make up the core journey: start the apps, register and log in, put a driver online, find drivers, estimate a fare, book, serve and finish a ride. Batches B10 to B14 can wait until the P0 journey works.

Batch membership is by API ID prefix, so every endpoint in `API_INVENTORY.csv` belongs to exactly one batch.

**All 175 endpoints remain in the recovery inventory.** Priorities (P0, P1, P2) and batch numbers set the order of work, not which endpoints are kept: no endpoint is excluded or retired by being P2 or in a late batch. An endpoint leaves the scope only through an explicit DEFERRED or DEPRECATED decision by the technical lead.

## Progress (2026-12-08)

| Batch | State | Result |
| --- | --- | --- |
| REC-B00 | Accepted for local testing (technical lead, `4643e5c`) | Shared Postman authentication modes, separate customer and driver sessions, body and response modes, negative-test configuration (`docs/API_TESTING.md`). Technical lead's Postman Desktop run: 25 requests, 107 assertions, 105 passed, 2 expected failures, 0 errors. 2026-12-08: `X-DR-Requires` added (optional prerequisites). Driver session handling still verified only with a local mock: driver login is REC-B04. |
| REC-B01 | Closure prepared and committed (`41a15ec`); migration 005 applied locally 2026-12-08 | APP-BOOT-001 to 004 BACKEND_VERIFIED and passed in Postman Desktop. APP-BOOT-005 still BLOCKED on content: migration 005 (`tbl_cms_pages.contents_bn`) applied to the local database (decision 5, verified: backup, idempotent, existing rows and English content unchanged, column NULL); approved Bangla text and confirmation of the English text still needed (KI-DEF-018, KI-DEP-005, KI-DEP-006). Report: `reports/REC-B01_CLOSURE.md`, `reports/REC-TEST-002.md`. |
| REC-B02 | Committed (`41a15ec`); CUS-AUTH-001 verified 2026-12-08 via the approved fixture | CUS-AUTH-002 and 003 BACKEND_VERIFIED; CUS-AUTH-004 and 005 re-verified (session replacement; inactive and nameless login via fixtures). CUS-AUTH-001 now BACKEND_VERIFIED through the development static OTP fixture (decision 1): static path returns OTP 1234 without SMS; the no-fixture path fails closed on the isolated network. Real SMS not tested by design. Report: `reports/REC-B02_REPORT.md`. |
| REC-B03 | Executed and committed (`691bb8d`) | All six endpoints BACKEND_VERIFIED: CUS-PRO-001/002, CUS-SES-001/002/003/004. Inactive (`'3'`) and nameless (`12`) login verified with fixtures (decision 2). Session behaviour confirmed: logout blanks the token and keeps the device row; login replaces the session. New findings KI-SEC-014 to 016 and KI-DEF-023 to 029. 26 Postman requests added (collection now 71). Report: `reports/REC-B03_REPORT.md`. |
| REC-FIX-001 | Executed, awaiting review (uncommitted) | **First backend code change in this recovery**, project-manager authorized, overriding decision 3. Resolved KI-SEC-014, KI-SEC-015, KI-DEF-009/016/021/024/025/026/027/028 and the token-lookup instance of KI-SEC-002 in the customer auth/profile/session code. No mobile contract broken for well-behaved clients; the Active-status token check affects driver sessions too and needs an REC-B04 regression. KI-SEC-001/011/012/016 remain open. Report: `reports/REC-FIX-001_CUSTOMER_AUTH_FIXES.md`. |

## Batches

| Batch | Scope | API IDs | Endpoints | P0 | P1 | P2 | Blocked now |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| REC-B00 | Shared Postman authentication foundation | Collection only | 0 | | | | |
| REC-B01 | Application bootstrap and public configuration | APP-BOOT | 5 | 4 | 1 | 0 | APP-BOOT-005 |
| REC-B02 | Customer authentication | CUS-AUTH | 5 | 4 | 1 | 0 | none (CUS-AUTH-001 verified via fixture) |
| REC-B03 | Customer profile and session | CUS-PRO, CUS-SES | 6 | 2 | 4 | 0 | none (all six verified) |
| REC-B04 | Driver authentication, profile and session | DRV-AUTH, DRV-PRO, DRV-SES | 19 | 6 | 7 | 6 | DRV-PRO-001 |
| REC-B05 | Vehicle and service discovery | CUS-VEH, DRV-VEH | 9 | 1 | 6 | 2 | |
| REC-B06 | Driver availability and location | DRV-AVL, DRV-LOC | 9 | 2 | 1 | 6 | |
| REC-B07 | Fare estimation and nearby drivers | CUS-FARE, CUS-NEAR | 6 | 3 | 2 | 1 | CUS-FARE-001, CUS-FARE-002 |
| REC-B08 | Customer and driver ride lifecycle | CUS-BOOK, CUS-ACT, DRV-REQ, DRV-ACT | 16 | 11 | 4 | 1 | |
| REC-B09 | Ride history and rating | CUS-HIST, DRV-HIST | 7 | 1 | 5 | 1 | DRV-HIST-004 |
| REC-B10 | Saved addresses, notifications and support | CUS-ADR, CUS-NOTI, DRV-NOTI, CUS-SUP, DRV-SUP | 15 | 0 | 5 | 10 | |
| REC-B11 | Wallet, earnings and payments | CUS-PAY, DRV-ERN, PAY-IBBL, PAY-BKS | 21 | 0 | 9 | 12 | |
| REC-B12 | Referral, promotions and campaigns | CUS-PROMO, DRV-INC, REF-BON, CMP-DRV | 20 | 0 | 1 | 19 | CUS-PROMO-004, DRV-INC-001 |
| REC-B13 | Parcel and Bus Coach | PAR, BUS | 22 | 0 | 0 | 22 | |
| REC-B14 | Internal and administrative services | INT-CACHE, INT-DOC, INT-OPS | 15 | 0 | 1 | 14 | |
| **Total** | | | **175** | **34** | **47** | **94** | **7** |

B04 includes driver session endpoints (logout, device) because they share the driver token. B10 adds support endpoints and B14 adds internal endpoints, which the preliminary batch list did not name.

## What each batch needs before it starts

| Batch | Must be in place first | Technical lead decisions needed |
| --- | --- | --- |
| REC-B00 | Nothing | Approve the shared authentication design (`API_TESTING_STANDARD.md`) |
| REC-B01 | B00 | Approve terms content and a `contents_bn` migration for APP-BOOT-005 (KI-DEF-018, KI-DEP-005); confirm version values and service cities (KI-Q-010, KI-Q-011) |
| REC-B02 | B00. Signup and login are already backend-verified | Seed test numbers in `tbl_static_otp` for OTP without SMS; fix or defer KI-DEF-002 (referral branch) |
| REC-B03 | B02 (done) | Decisions 1-6 given 2026-12-08; all six endpoints verified. KI-SEC-001 and the new KI-SEC-014/015 are accepted for local development only and go to the authentication remediation plan before public deployment (decision 3) |
| REC-B04 | B00 (driver session) | Recover or stub `getDriverSettlementAmount` (KI-DEF-001); seed an approved demo driver (details, documents, vehicle, bank info) |
| REC-B05 | B01 | How to fill the Redis vehicle cache locally (KI-DEP-004) |
| REC-B06 | B04 | Fix KI-DEF-011 (`UPDATE` without `WHERE` in `serviceonoff`) before multi-driver testing |
| REC-B07 | B05, B06 | Fix KI-DEF-003 (`tbl_vehicle.order_in`); seed fare and zone tables; distance service: mock, sandbox key, or test only the failure path (KI-Q-007) |
| REC-B08 | B06, B07 | Push and MQTT: mock, local broker, or polling only (KI-Q-007); S3 for trip completion |
| REC-B09 | B08 | `rideTargetBonusByUserId` (KI-DEF-001) for driver rating |
| REC-B10 | B03, B04 | None beyond seed data |
| REC-B11 | B08 | Payment sandboxes; fix the `BASE_URL` conflict (KI-DEF-006); IBBL URL configuration (KI-SEC-006) |
| REC-B12 | B08 | Remaining stored procedures; who may call referral and campaign endpoints (KI-Q-002) |
| REC-B13 | B08 | Business confirmation that Parcel and Bus Coach are in scope |
| REC-B14 | None | Authentication for admin endpoints (KI-SEC-003, KI-SEC-004) |

## Parallel work

Three tracks can run at the same time. The arrows mark the hand-over points.

| Step | Backend (proposed: Saiful) | Customer app developer | Driver app developer |
| --- | --- | --- | --- |
| 1 | B00 Postman foundation; B01 bootstrap | Point the app at the local stack; integrate start-up (B01) | Point the app at the local stack; integrate start-up (B01) |
| 2 | B02 completion, B03 | Integrate registration, login, profile (B02, B03) | Wait for B04 |
| 3 | B04, B06 (with driver seed data) | Vehicle list (B05) | Integrate login, profile, online switch, location (B04, B06) |
| 4 | B05, B07 | Fare and nearby drivers (B07) once B06 has an online driver | Continue B04/B06 |
| 5 | B08, B09 | Booking, ride status, history, rating | Requests, active ride, history |
| 6 | B10 to B14 in agreed order | Secondary features | Secondary features |

Step 5 needs both apps together: a ride request goes from the customer app to the driver app, so the joint test runs once each side has finished step 4.

## Milestones

| Milestone | Done when | Evidence |
| --- | --- | --- |
| M0 Inventory approved | The technical lead accepts this inventory and roadmap | Review sign-off |
| M1 Test foundation | B00 implemented; signup and login re-run in Postman on both development computers, including negative cases | Postman run results |
| M2 Accounts ready | B01 to B04 at BACKEND_VERIFIED; customer and driver apps can register and log in locally | Backend test results; mobile confirmation |
| M3 Driver online | B05 and B06 verified; a seeded driver is online and visible to `nearby_driver` | Backend test results |
| M4 First ride | B07 to B09 verified; one ride completed end to end through both apps on the local stack | Joint test record |
| M5 Demonstration ready | P0 endpoints at MOBILE_VERIFIED; agreed external service approach in place | Mobile developer confirmation; technical lead approval |

No dates are proposed here; the December demonstration date and team capacity are needed to schedule the milestones.

## Decisions requested from the technical lead

1. Approve or adjust the P0, P1 and P2 proposals.
2. Approve the shared Postman authentication design (REC-B00) before any protected endpoint is recovered.
3. Choose the local approach for external services: mocks, sandbox credentials with controlled egress, or failure-path testing only (KI-Q-007).
4. Approve a synthetic seed-data script (demo driver, fares, zones, settings, static OTP numbers). It changes data in the local database only.
5. Decide whether the four missing stored procedures can be recovered from production (KI-Q-004). Their logic must not be invented.
6. Decide which security findings must be fixed before the demonstration, especially KI-SEC-001, KI-SEC-003 and KI-SEC-005.
7. Approve schema migrations for `tbl_vehicle.order_in` and `tbl_referral_bonus.city_id` once their meaning is confirmed.
