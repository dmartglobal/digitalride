# DigitalRide — Existing Business Model (as implemented)

For: the technical team and the business owner. Started 2026-12-08 (REC-API-002), baseline `4643e5c`. Updated batch by batch.

This document describes what the **legacy system actually does**, from its source code, its database and runtime tests. It is not a description of intended or future policy. Nothing here is confirmed company policy unless the owner confirms it. Financial figures (fares, commission, settlement, bonuses) are never inferred: where the code reads them from configuration tables or missing stored procedures, that is stated instead.

Evidence labels used below:

| Label | Meaning |
| --- | --- |
| **Source** | Read in the application code |
| **Database** | Seen in a database schema or data (local Docker database, the recovered dump, or the technical lead's database, as named) |
| **Runtime** | Observed by executing the API locally |
| **Assumption** | Inferred; not to be relied on until confirmed |
| **Cross-repo** | Read in the administration repositories (`adminpanel_digitalride`, `adminpanel_frontend`), as read-only reference |
| **Question** | Needs the owner's answer (listed in section 27) |

Analysis status per domain: **Analysed** (endpoints recovered and tested), **Partly analysed** (seen while analysing other endpoints), **Not yet analysed** (planned batch named).

API IDs refer to `docs/api/API_INVENTORY.csv`.

## 1. Customer identity and registration

Status: **Analysed** (REC-B02, REC-B03). APIs: CUS-AUTH-001 to 005; profile and sessions CUS-PRO-001/002, CUS-SES-001 to 004 (REC-B03).

| Rule | Evidence |
| --- | --- |
| A customer account is a `tbl_user` row with `user_type = 'Customer'`. Drivers live in the same table with `user_type = 'Driver'` | Source, Database |
| Registration needs name, email, country code, phone and device details. City, blood group, profile image, emergency contact and a referrer are optional | Source |
| Email and phone must be unique **among customers only**; the same email or phone may also belong to a driver. There is no database unique index: the application check is the only guard | Source, Database, Runtime |
| Email comparison is case-insensitive; phone is compared as a number (a leading 0 is ignored) | Source, Runtime |
| Every user gets an 8-character alphanumeric referral code at registration, unique across all users | Source, Runtime |
| A new customer is `Active` immediately (no approval step) and marked `Online` | Runtime, Database |
| A customer who registers without a city has `city_id = 0` | Runtime (Question KI-Q-015) |
| Phone ownership is checked with a 4-digit OTP. The server sends the OTP by SMS **and returns it to the app**; the app compares it. The server does not check an OTP at registration or login | Source, Runtime (Question KI-Q-013) |
| Numbers listed in `tbl_static_otp` always get OTP `1234` and no SMS (used for testing and app-store review accounts, Assumption) | Source, Runtime (REC-B03 fixture: a synthetic listed number returned OTP `1234`, no SMS) |
| SMS goes through Grameenphone for numbers starting 13 or 17 and SSL Wireless for all others | Source |
| Login is by phone or email, without a password. A login on a new device ends the session on every other device (one active session per customer) | Source, Runtime |
| Only `Active` customers can log in; `Inactive`, `Deleted` and `Not Approved` get "account inactivated, contact admin". Deactivation is done outside the API — confirmed in the admin panel (`CustomerController.UpdateStatus` toggles `status` only) | Source, Database, Runtime (REC-B03 fixture: `Inactive` login returned `'3'`), Cross-repo |
| A customer without a name gets a distinct login result (`12`) with a session token and the profile, so the app can ask for the name | Source, Runtime (REC-B03 fixture) |

### Profile and session management (REC-B03)

| Rule | Evidence |
| --- | --- |
| The signed-in customer is identified only by the session token; no user id is sent. `details` returns the full profile (without the password) | Source, Runtime |
| A profile edit replaces name, email, phone and emergency contact together; all are required. Email/phone cannot duplicate another customer's. There is no re-verification of a changed email or phone, and no email-format check | Source, Runtime (KI-SEC-016, KI-DEF-028) |
| The push token and device details are refreshed through `update_device` without changing the session token; the UUID has its own call | Source, Runtime |
| The customer's last location (text + coordinates) is stored on the user row by a background call | Source, Runtime |
| Logout sets the user Offline and blanks the device's session and push tokens but keeps the device row, so one device row persists per customer | Source, Runtime, Database |
| Logout ends the session immediately and a deactivated account's token stops working, after REC-FIX-001 (project-manager authorized, 2026-12-08). Before that fix there was a brief window after logout and a deactivated token kept working | Source, Runtime (KI-SEC-014, KI-SEC-015, KI-DEF-027 resolved) |

## 2. Driver identity and registration

Status: **Partly analysed**. APIs: DRV-AUTH-001 to 005, DRV-SES-001 to 003 (REC-B04).

| Rule | Evidence |
| --- | --- |
| Same `tbl_user` table, `user_type = 'Driver'`; separate OTP, verification, referral-check, signup and login endpoints under `/driver` | Source |
| Driver login is refused until the account is complete: `17` documents not verified, `18` no bank details, `19` licence expired | Source (REC-API-001 analysis) |
| Customer and driver sessions use the same `tbl_user_device` table; the middleware does not check the role (KI-SEC-001) | Source |

## 3. Driver documents and approval

Status: **Not yet analysed** (REC-B04). APIs: DRV-PRO-001 to 011.

Source (inventory level): drivers submit personal, company, document, bank, intercity and parcel applications; approval happens outside this API (admin panel, Assumption). `driver/details` depends on the missing procedure `getDriverSettlementAmount` (KI-DEF-001).

## 4. Operating cities

Status: **Analysed** (REC-B01). APIs: APP-BOOT-003, APP-BOOT-004.

| Rule | Evidence |
| --- | --- |
| Service cities are `tbl_city` rows with `status = 'Active'`, with an English `name` and a Bangla `name_bn` | Source, Database |
| Both apps receive the same list | Source |
| Local and technical lead databases list one active city, Dhaka (`ঢাকা`) | Database (Question KI-Q-010) |
| Cities also scope fares, vehicles and referral bonuses (`tbl_city_wise_fare`, `tbl_city_wise_vehicle`, `tbl_referral_bonus.city_id`) | Source (details in REC-B05, B07, B12) |

## 5. Vehicle categories

Status: **Partly analysed** (REC-B05). APIs: CUS-VEH-001 to 004, DRV-VEH-001 to 005.

| Rule | Evidence |
| --- | --- |
| Main categories are fixed in the customer vehicle list code: 1 Bike, 2 Car, 3 Cng, 4 Micro, 5 Ambulance, 30 Parcel | Source (`Customer/customer_model.js` `get_vehicle_list_customer`) |
| Sub-categories are `tbl_vehicle` rows with `parent_id` pointing to a main category, `status = 'Active'` | Source |
| Vehicle lists are also cached in Redis | Source (KI-DEP-004) |

## 6. Driver availability

Status: **Not yet analysed** (REC-B06). APIs: DRV-AVL-001 to 005. Known: the online/offline switch updates `tbl_driver_service_login` without a `WHERE` (KI-DEF-011); daily online statistics go to MongoDB.

## 7. Location tracking

Status: **Not yet analysed** (REC-B06). APIs: CUS-SES-003, DRV-LOC-001 to 004. Known: live location is published over MQTT; H3 cells are used for zones.

## 8. Fare calculation

Status: **Not yet analysed** (REC-B07). APIs: CUS-FARE-001 to 004. Known: fares are read from configuration tables (`tbl_fare_with_time`, `tbl_city_wise_fare`, `tbl_price_zone_basis`, `tbl_zones_sub`) and distance from Google Distance Matrix or the routing service. No fare formula or rate is documented here until analysed; none is to be assumed.

## 9. Nearby driver discovery

Status: **Not yet analysed** (REC-B07). APIs: CUS-NEAR-001, CUS-NEAR-002.

## 10. Ride booking

Status: **Not yet analysed** (REC-B08). APIs: CUS-BOOK-001 to 003.

## 11. Driver assignment

Status: **Not yet analysed** (REC-B08). APIs: CUS-BOOK-001, DRV-REQ-001. How a request reaches a driver (push, MQTT or polling) is open.

## 12. Ride acceptance and rejection

Status: **Not yet analysed** (REC-B08). APIs: DRV-REQ-002, DRV-REQ-003.

## 13. Ride arrival and start

Status: **Not yet analysed** (REC-B08). APIs: DRV-ACT-001, DRV-ACT-002.

## 14. Ride completion

Status: **Not yet analysed** (REC-B08). APIs: DRV-ACT-003. Known: completion uses distance services and S3.

## 15. Cancellation rules

Status: **Not yet analysed** (REC-B08). APIs: CUS-ACT-002, DRV-ACT-004.

## 16. Customer and driver ratings

Status: **Not yet analysed** (REC-B09). APIs: CUS-HIST-003, DRV-HIST-004, BUS-RATE-001. Known: driver rating calls the missing procedure `rideTargetBonusByUserId` (KI-DEF-001).

## 17. Company commission

Status: **Not yet analysed** (REC-B11). APIs: DRV-ERN-005, INT-CACHE-007, INT-OPS-004. Known: commission is stored in `tbl_driver_commission` and cached in Redis. No rate is documented.

## 18. Driver earnings and settlement

Status: **Not yet analysed** (REC-B11). APIs: DRV-ERN-001 to 004. Known: settlement limits come from the missing procedure `getDriverSettlementAmount`; its logic must be recovered, not rewritten (KI-DEF-001, KI-Q-004).

## 19. Wallet transactions

Status: **Not yet analysed** (REC-B11). APIs: CUS-PAY-001 to 004, REF-BON-002, REF-BON-003. Known: `tbl_user.wallet` exists on every user (Database).

## 20. Payment providers

Status: **Not yet analysed** (REC-B11). APIs: PAY-IBBL-001 to 006 (Islami Bank CellFin), PAY-BKS-001 to 006 (bKash B2C). Known: production URLs and credentials are configured in code or environment (KI-SEC-006); local testing must not reach them.

## 21. Referral programs

Status: **Partly analysed** (REC-B02; rest REC-B12). APIs: CUS-AUTH-003, CUS-AUTH-004 (referral branch), CUS-PROMO-008 to 010, DRV-INC-004/005, REF-BON-001 to 003.

| Rule | Evidence |
| --- | --- |
| A new customer may give a referrer's code and user id at registration. The code is checked by CUS-AUTH-003, which matches any user's code (customer or driver), case-insensitively | Source, Runtime |
| At signup the server does not check that the code belongs to the given user id; an unknown user id just skips the referral | Source, Runtime |
| Bonus rules come from `tbl_referral_bonus` per user type, city and (for drivers) vehicle: `amount`, `max_no_of_referral`, `no_of_ride`, `ride_amount`, `referral_user_percentage`, `referred_user_percentage` | Source. Values: none in the local database; not to be assumed |
| Each referral is recorded in `tbl_referral_use` with those values and the distance between the new user and the referrer | Source |
| The referral limit (`max_no_of_referral`) is read but never compared | Source (KI-DEF-010) |
| The settings query filters on `tbl_referral_bonus.city_id`, which does not exist in the recovered schema; the branch can stop the API | Source (KI-DEF-002) |

## 22. Promotions and incentives

Status: **Not yet analysed** (REC-B12). APIs: CUS-PROMO-001 to 007, DRV-INC-001 to 003, CMP-DRV-001/002. Known: promo code generation uses the missing procedure `GenerateUniqueValue`; driver targets use `RideTargetBonusAchivementByUserId` (KI-DEF-001).

## 23. Parcel delivery

Status: **Not yet analysed** (REC-B13). APIs: PAR-BIZ-001 to 003, PAR-ORD-001 to 004, PAR-DLV-001 to 005, PAR-TRK-001, CUS-BOOK-003, CUS-FARE-004, DRV-AVL-002, DRV-PRO-010/011. Known: corporate businesses with outlets, single and bulk orders, delivery confirmed by OTP.

## 24. Bus and coach services

Status: **Not yet analysed** (REC-B13). APIs: BUS-SRCH-001 to 004, BUS-BOOK-001 to 004, BUS-RATE-001.

## 25. Administration and operational controls

Status: **Partly analysed**. APIs: INT-CACHE-001 to 007, INT-DOC-001 to 003, INT-OPS-001 to 005 (REC-B14).

| Control | Evidence |
| --- | --- |
| The .NET admin panel shares the MySQL database and maintains configuration the API only reads: service cities, app versions, CMS pages, static OTP numbers, customer status, referral bonus rules, fares, commission (each where noted in this document) | Source (no writers in this repository), CLAUDE.md |
| Some admin actions call API endpoints that need only the app API key (KI-SEC-003) | Source |
| The admin panel (.NET `adminpanel_digitalride`) will not run against the recovered database until ~70 views and ~55 stored procedures are restored from production; the recovered database defines none (KI-DEP-009, KI-Q-004) | Cross-repo |
| The admin panel maintains static OTP numbers, customer status (activate/deactivate), referral bonus rules and CMS content; it removes the device row on logout | Cross-repo |
| Dependencies to check in the admin system are listed in `docs/api/API_DEPENDENCY_MAP.md`, "Administration system dependencies" | |

## 26. Legal content and company information

Status: **Analysed** for terms (REC-B01). API: APP-BOOT-005.

| Fact | Evidence |
| --- | --- |
| Terms and conditions are `tbl_cms_pages` row id 1, English in `contents`, Bangla expected in `contents_bn` | Source |
| The app receives English only for `Accept-Language` exactly `en` or `English`; anything else asks for Bangla | Source, Runtime |
| `contents_bn` is in no original schema; migration 005 added it to the local database (2026-12-08). The admin `CmsPages` entity does not define it (it has `user_type` instead), so the admin panel does not write Bangla terms — the column's production origin is still unknown (KI-Q-009) | Database, Cross-repo |
| The admin CMS saves `contents` as ASCII and reads it as UTF-8, which would corrupt non-ASCII (Bangla) terms entered through the current admin code — flagged for admin recovery | Cross-repo |
| Technical lead's database: English terms present (names Digital Ride Ltd, 33,614 bytes; needs company confirmation); Privacy Policy and About Us are Lorem Ipsum placeholders; no Bangla terms | Database (technical lead) |
| The company provides and approves all legal text; the recovery team does not write it | Instruction |

## 27. Unresolved business questions for the owner

| ID | Question | Domain |
| --- | --- | --- |
| BQ-01 | Is login without an OTP or password on the server (OTP compared only in the app) how the system is meant to work? (KI-Q-013) | 1, 2 |
| BQ-02 | Which phone numbers are static OTP test or review accounts, and who maintains them? (KI-Q-012) | 1 |
| BQ-03 | Must every customer have a service city? What should `city_id = 0` mean? (KI-Q-015) | 1, 4 |
| BQ-04 | May the same phone or email be used for both a customer and a driver account? (today: yes) | 1, 2 |
| BQ-05 | Should referral codes be case-insensitive, and may drivers refer customers? (today: yes, yes) (KI-Q-014) | 21 |
| BQ-06 | What are the current referral bonus rules (amount, limit, rides required, percentages) per city and user type? Should the referral limit be enforced? | 21 |
| BQ-07 | Which cities does DigitalRide serve for the demonstration? (KI-Q-010) | 4 |
| BQ-08 | Are the English terms in the database current? Who supplies the Bangla terms, the Privacy Policy and About Us? (KI-Q-009) | 26 |
| BQ-09 | Should a customer be able to stay signed in on more than one device? (today: no) | 1 |
| BQ-10 | Should logout and account deactivation immediately end existing sessions on the server? (implemented in REC-FIX-001, 2026-12-08, pending technical-lead review and a driver-session regression — KI-SEC-014, KI-SEC-015, KI-Q-016) | 1 |
| BQ-11 | May a customer change their login email or phone without re-verifying it? (today: yes — KI-SEC-016, KI-Q-017) | 1 |
