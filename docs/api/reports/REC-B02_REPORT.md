# REC-B02 — Customer Authentication Recovery Report

For: technical lead. Prepared 2026-12-08. **All changes are uncommitted and awaiting review.** REC-B03 not started.

## 1. Summary

| Item | Value |
| --- | --- |
| Baseline commit | `4643e5c` (branch `feature/rec-001-backend-recovery`, clean and equal to origin at start) |
| Endpoints assigned | 5: CUS-AUTH-001 to 005 (matches `API_INVENTORY.csv`, group 01.01) |
| Endpoints analysed | 5 |
| Postman | 3 new main requests (CUS-AUTH-001, 002, 003); existing signup and login reused; 17 new negative requests. Collection: 25 → 45 requests |
| Executed successfully | 4 fully (002, 003, 004, 005); CUS-AUTH-001 validation and api-key paths only |
| Result | CUS-AUTH-002, 003 → BACKEND_VERIFIED; 004, 005 re-verified; CUS-AUTH-001 → **BLOCKED** (static OTP numbers or SMS) |
| Backend code changed | **None** |
| Schema or data changed | No schema change. Data: 4 synthetic customers created through the API (ids 16-19) |
| Evidence type | Direct encrypted requests through the Nginx gateway, and the collection's scripts in a Node.js stand-in. **Not** Postman Desktop: Saiful's Desktop run is still required |

| API ID | Endpoint | Status | Positive | Negative |
| --- | --- | --- | --- | --- |
| CUS-AUTH-001 | `POST /customer/otp_verification` | BLOCKED | Not executed (no static number; SMS not contacted) | 5/5 pass |
| CUS-AUTH-002 | `POST /customer/verification` | BACKEND_VERIFIED | 1/1 | 9/9 (incl. recorded behaviours) |
| CUS-AUTH-003 | `POST /customer/verify_referral_code` | BACKEND_VERIFIED | 2/2 | 4/4 |
| CUS-AUTH-004 | `POST /customer/signup` | BACKEND_VERIFIED (referral bonus branch blocked) | 3/3 | 5/5 |
| CUS-AUTH-005 | `POST /customer/login` | BACKEND_VERIFIED | 6/6 incl. session replacement | 6/6 |

Contracts: `docs/api/contracts/customer-authentication/CUS-AUTH-001.md` to `005.md`.

## 2. Positive test results (2026-12-08, gateway `127.0.0.1:7071`)

| Test | HTTP | Code | Observation |
| --- | --- | --- | --- |
| 002 available email + phone | 200 | `'1'` | "<phone> is available" |
| 004 signup A | 200 | `'1'` | Customer 16; token 43 chars; 40 data fields; no `password`; referral code present; `city_id` 0 |
| 004 signup B with `city_id` 1 | 200 | `'1'` | Customer 17; `city_id` 1 |
| 004 referral code + unknown referrer id | 200 | `'1'` | Customer 19; no referral record; API stayed up |
| 003 own code of customer 16 | 200 | `1` (number) | `{id: 16, referral_code}` |
| 003 same code lower case | 200 | `1` | Same customer |
| 005 login by phone | 200 | `1` (number) | Customer 16, new token |
| 005 login by email | 200 | `1` | New token, different from phone login and signup tokens |
| 005 previous token on `customer/details` | 401 | `'-1'` "Invalid token" | Old session revoked |
| 005 current token on `customer/details` | 200 | `1` | Customer 16 |
| 005 phone with leading 0 | 200 | `1` | Same customer |
| 005 upper-case email with spaces | 200 | `1` | Same customer |

## 3. Negative test results

| Test | HTTP | Code | Message |
| --- | --- | --- | --- |
| 001 missing phone / missing country code / empty body | 200 | `'0'` | Validation message; no SMS logic reached |
| 001 missing / invalid api-key | 401 | `'-1'` | Invalid api-key |
| 002 registered email / phone / phone with leading 0 / upper-case email | 200 | `'0'` | "Sorry! … is already registered" |
| 002 new email + registered phone | 200 | `'0'` | Names the phone |
| 002 empty body, only `referral_code` | 200 | `'0'` | "Error occured…" from an SQL syntax error (**KI-DEF-021**) |
| 002 Bangla | 200 | `'0'` | Bangla message |
| 002 missing / invalid api-key | 401 | `'-1'` | |
| 003 unknown code | 200 | `0` (number) | "Referral Code is invalid" |
| 003 missing code | 200 | `'0'` (string) | Validation |
| 003 missing / invalid api-key | 401 | `'-1'` | |
| 004 duplicate email / duplicate phone / missing name | 200 | `'0'` | No row written |
| 004 referral code without referrer id | 200 | `'0'` | "The referral code user id field is required." |
| 004 missing api-key | 401 | `'-1'` | No row written |
| 005 wrong country code / unregistered email | 200 | `'11'` | "This customer is not register" |
| 005 unregistered, Bangla | 200 | `'11'` | Bangla message |
| 005 missing os_version / no phone and no email | 200 | `'0'` | Validation |
| 005 missing api-key | 401 | `'-1'` | |

Not executed, by design: OTP for a non-static number (production SMS), signup with an existing referrer (can stop the API, KI-DEF-002), inactive customer `'3'` and nameless customer `12` (need data changes).

## 4. Postman collection (stand-in run, 2026-12-08)

45 requests: 44 run, 1 skipped (`CUS-AUTH-001 — Request OTP (Static Test Number)`, no static number configured). Failures: only APP-BOOT-005 English (no CMS rows locally) and Bangla (missing column).

| Group | Requests | Run | Assertions | Passed |
| --- | ---: | ---: | ---: | ---: |
| Original 25 (regression) | 25 | 25 | 116 | 113 |
| New REC-B02 20 | 20 | 19 | 86 | 86 |

New requests: `CUS-AUTH-001 — Request OTP (Static Test Number)`, `CUS-AUTH-002 — Check Email and Phone Available`, `CUS-AUTH-003 — Verify Referral Code`; negatives for 001 (4), 002 (5), 003 (4), 004 (3: duplicate email, duplicate phone, referral code without referrer id), 005 (1: missing OS version).

Collection changes beyond new requests:

- Shared pre-request script: new `X-DR-Requires` header. A request whose listed environment variables are empty is skipped without error and nothing is sent. Used so the OTP request can never reach the SMS path unless a static number is configured on purpose.
- Register stores `customer_referral_code` for CUS-AUTH-003.
- Environment: `customer_referral_code`, `static_otp_country_code`, `static_otp_phone` (all empty).
- APP-BOOT-005 diagnostic corrected (REC-B01 closure).
- Synthetic values use `{{$timestamp}}` where a fresh unregistered email or phone is needed.

## 5. Regression

All 25 original requests behave as on 2026-12-07 and as in the technical lead's Desktop run, apart from APP-BOOT-005 English, which depends on CMS data (section 4 of `REC-TEST-002.md`). Customer signup and login, whose model code is shared with CUS-AUTH-002 (`check_unique`), are unchanged.

## 6. Database verification

Read-only queries before and after; tokens compared only as hashes inside MySQL.

| Check | Before | After | Expected |
| --- | --- | --- | --- |
| `tbl_user` rows (max id) | 15 (15) | 19 (19) | +4: customers 16, 17 (native), 18 (stand-in), 19 (referral case) |
| `tbl_user_device` rows | 15 | 19 | One per customer |
| Device rows for customer 16 after signup + 5 logins | | 1 | 1 (each login replaces) |
| Stored token of 16 = last returned token | | Yes | Yes |
| Stored token of 17 = signup token; of 18 = Postman environment token | | Yes, yes | Yes |
| Device row fields | | `A`, "REC-B02 Test Device", `Customer`, `v1` | As sent |
| Customer 16 / 17 `status`, `login`, `city_id` | | Active, Online, 0 / Active, Online, 1 | |
| Rows from rejected requests | | 0 | 0 |
| `tbl_referral_use`, `tbl_static_otp` | 0, 0 | 0, 0 | Unchanged |
| Duplicate referral codes | | None | None |

## 7. Business rules discovered

Recorded in `docs/business/DIGITALRIDE_EXISTING_BUSINESS_MODEL.md`, sections 1 and 21. Main points:

- Customer uniqueness of email and phone is per user type and enforced only by the application.
- The server does not verify OTPs; it returns them to the app. Login needs only a phone or email (KI-SEC-011).
- One active session per customer: each login revokes the previous token.
- New customers are Active immediately; `city_id` 0 without a city.
- Referral codes match any user, case-insensitively; signup does not check the code against the referrer id.

## 8. Known defects (new)

| ID | Finding |
| --- | --- |
| KI-DEF-021 | `verification` without email or phone: SQL syntax error, generic `'0'` |
| KI-DEF-022 | Login reports a database error as "not registered" (`'11'`) |

Existing ones confirmed in this batch: KI-DEF-002, 008, 009, 010.

## 9. Missing dependencies

| ID | Dependency | Blocks |
| --- | --- | --- |
| KI-DEP-007 | Approved static OTP test numbers in `tbl_static_otp` | CUS-AUTH-001 positive path (and DRV-AUTH-001) |
| KI-DEF-002 | `tbl_referral_bonus.city_id` and referral bonus configuration | Referral branch of CUS-AUTH-004 |

## 10. Security concerns

| ID | Severity | Finding |
| --- | --- | --- |
| KI-SEC-011 | High | No OTP or password checked by the server; OTP returned in the response |
| KI-SEC-012 | Medium | Account enumeration via `verification`; referral check returns internal user id; full user row returned on login and signup; session tokens stored in plain text |
| KI-SEC-013 | Low | 18 personal phone numbers in commented-out code |

These are recorded, not fixed: any change affects authentication and the mobile contract and needs approval. They are deployment blockers for anything beyond local testing.

## 11. Business questions for the owner

BQ-01 to BQ-06 and BQ-09 in the business model document (OTP model, static numbers, city 0, shared customer/driver identity, referral rules and case, one session per customer).

## 12. Mobile integration requirements

From the contracts; for Saiful to confirm with the mobile developers:

1. Compare every `code` as text: this batch returns `'1'`, `1`, `'0'`, `0`, `'11'`, `12`.
2. The OTP arrives in `data.otp`; the app compares it (existing behaviour).
3. Store the token from signup and from every login; a login elsewhere signs the device out.
4. Send `phone` without the leading 0 and `country_code` with `+`.
5. Do not send `referral_code` at signup until the referral branch is recovered.
6. Questions for the apps: when OTP, verification and referral check are called; whether the apps send `city_id` at signup; how they treat code `12`.

## 13. Admin system dependencies (for the technical lead's parallel work)

`tbl_static_otp` maintenance, customer status changes, `tbl_referral_bonus` (including `city_id`). Full list: `docs/api/API_DEPENDENCY_MAP.md`, "Administration system dependencies".

## 14. Changed files

No application code (`modules/`, `config/`, `server.js`, `helper/`, `languages/`, `package*.json`) changed.

| File | Change |
| --- | --- |
| `testing/postman/DigitalRide.postman_collection.json` | 20 requests added; `X-DR-Requires` in the shared pre-request script; terms diagnostic; Register saves the referral code |
| `testing/postman/Local.postman_environment.json` | 3 empty variables added |
| `database/migrations/005_add_cms_pages_contents_bn.sql` | New, **proposed, not applied** (REC-B01 closure) |
| `docker/mysql/bootstrap/01-recovery-schema.sql` | `contents_bn` column for fresh volumes (proposed) |
| `docs/LOCAL_SETUP.md` | Migration 005 (proposed) and how to apply it |
| `docs/API_TESTING.md` | REC-B02 requests, `X-DR-Requires`, OTP safety, expected codes, terms results by environment |
| `docs/api/API_TESTING_STANDARD.md` | `X-DR-Requires` note |
| `docs/api/API_INVENTORY.csv`, `.md` | 10 rows updated (APP-BOOT-001 to 005, CUS-AUTH-001 to 005); totals 8 verified, 8 blocked, 159 discovered |
| `docs/api/API_KNOWN_ISSUES.md` | KI-SEC-011 to 013, KI-DEF-021, 022, KI-DEP-006, 007, KI-Q-012 to 015 added; KI-DEF-018, KI-DEP-005, KI-TOOL-004, KI-Q-009 updated |
| `docs/api/API_DEPENDENCY_MAP.md` | CMS and static OTP dependencies; admin system dependency table |
| `docs/api/API_RECOVERY_ROADMAP.md` | Progress for B00, B01, B02; blocked total 8 |
| `docs/api/contracts/application-bootstrap/APP-BOOT-005.md` | Environment-specific results, migration 005, content blockers |
| `docs/api/contracts/customer-authentication/CUS-AUTH-001.md` to `005.md` | New |
| `docs/api/reports/REC-TEST-002.md`, `REC-B01_CLOSURE.md`, `REC-B02_REPORT.md` | New |
| `docs/business/DIGITALRIDE_EXISTING_BUSINESS_MODEL.md` | New |

Git diff validation (2026-12-08): 12 modified files, 985 insertions and 64 deletions in tracked files (most in the generated collection), plus 10 new files. Both JSON files parse. Environment secret variables are empty. A scan of all 22 changed or new files for the values of the 18 secret-like `.env` variables found none. All issue and API IDs referenced in the docs exist (inventory validator).

## 15. Remaining blockers

| Endpoint | Blocker | Unblocked by |
| --- | --- | --- |
| CUS-AUTH-001 | No static OTP numbers; SMS must not be contacted | Decision 1 |
| CUS-AUTH-004 referral branch | KI-DEF-002, KI-DEF-010; no bonus configuration | Decision 4 (later batch REC-B12) |
| CUS-AUTH-005 inactive / nameless cases | Need data changes | Decision 2 |
| APP-BOOT-005 | Migration 005 and approved content | `REC-B01_CLOSURE.md` |
| All | Saiful's Postman Desktop run | Saiful |

## 16. Decisions requiring technical lead approval

1. **Static OTP test numbers:** approve a short list of synthetic numbers (for example `+880` `10xxxxxxxx`, an unallocated range) and a data script inserting them into `tbl_static_otp` for `customer` (and `driver` for REC-B04) on development databases.
2. **Test data for login states:** approve setting one synthetic customer `Inactive` and one with an empty name, to test login codes `'3'` and `12`.
3. **Security findings KI-SEC-011 and 012:** record as accepted risks for local recovery, or schedule fixes (each changes authentication or the mobile contract).
4. **Referral branch:** defer to REC-B12 (recommended), or approve investigating `tbl_referral_bonus.city_id` now with the admin panel.
5. **Migration 005 and CMS content:** see `REC-B01_CLOSURE.md` section 7.
6. **Commit and push** of this work after review.
7. **Authorisation to start REC-B03.**
