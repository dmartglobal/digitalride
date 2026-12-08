# REC-B03 — Customer Profile and Session Recovery Report

For: technical lead. Prepared 2026-12-08. **All REC-B03 changes are uncommitted and awaiting review.** REC-B04 not started. This report also covers the follow-up work the technical lead authorized on 2026-12-08 (decisions 1-5) and the cross-repository findings (decision 7).

## 1. Summary

| Item | Value |
| --- | --- |
| Baseline commit | `41a15ec` (branch `feature/rec-001-backend-recovery`, in sync with origin at start) |
| Endpoints assigned | 6: CUS-PRO-001, CUS-PRO-002, CUS-SES-001 to 004 (matches `API_INVENTORY.csv`, groups 01.02 and 01.03) |
| Endpoints verified | 6 (all BACKEND_VERIFIED) |
| Postman | 8 new main requests + 18 negative/support requests; existing signup and login reused. Collection: 45 → 71 requests |
| Backend code changed | **None** |
| Schema changed | Migration 005 (`tbl_cms_pages.contents_bn`) **applied to the local development database only** (decision 5). No new schema in REC-B03. |
| Data changed | Synthetic customers created through the API (recovery accounts, as in REC-B02). Development fixtures (one static OTP row, one inactive and one nameless customer) were loaded and then removed. No real customer data touched. |
| Evidence type | Direct encrypted requests through the Nginx gateway with database verification, and the collection's scripts in a Node.js stand-in. **Not** Postman Desktop: Saiful's Desktop run is still required. |
| New known issues | KI-SEC-014, 015, 016; KI-DEF-023 to 029; KI-DEP-008, 009, 010; KI-Q-016, 017 |

| API ID | Endpoint | Status | Positive | Negative |
| --- | --- | --- | --- | --- |
| CUS-PRO-001 | `POST /customer/details` | BACKEND_VERIFIED | 4/4 (incl. deactivated → code 2) | 3/3 |
| CUS-PRO-002 | `POST /customer/edit_profile` | BACKEND_VERIFIED | 3/3 (DB verified) | 9/9 (incl. recorded behaviours) |
| CUS-SES-001 | `POST /customer/update_device` | BACKEND_VERIFIED | 2/2 (DB verified) | 3/3 |
| CUS-SES-002 | `POST /customer/update_uuid` | BACKEND_VERIFIED | 1/1 (DB verified) | 3/3 |
| CUS-SES-003 | `POST /customer/update_location` | BACKEND_VERIFIED | 3/3 (DB verified) | 4/4 |
| CUS-SES-004 | `POST /customer/logout` | BACKEND_VERIFIED | 3/3 (DB verified) | 5/5 |

Contracts: `docs/api/contracts/customer-profile-session/CUS-PRO-001.md`, `CUS-PRO-002.md`, `CUS-SES-001.md` to `004.md`.

## 2. How each endpoint behaves (from source and runtime)

- **CUS-PRO-001 `details`** returns the full `tbl_user` row of the token's owner (no `password`, no `token`), code `1` (number). A non-Active account gives code `2`. No role check (KI-SEC-001).
- **CUS-PRO-002 `edit_profile`** updates name, email, phone and emergency contact; requires all six fields; rejects an email or phone already used by another customer (`'0'`). No email-format check (KI-DEF-028); no re-verification of the new identifiers (KI-SEC-016).
- **CUS-SES-001 `update_device`** updates the device/push fields and keeps the session token; answers code `1` before the write completes and regardless of its result (KI-DEF-024).
- **CUS-SES-002 `update_uuid`** stores the UUID; `data` is `"success"`, but `message` is the UUID string itself (KI-DEF-026).
- **CUS-SES-003 `update_location`** stores `location`/`latitude`/`longitude`; an empty body gives code `0` from an SQL error (KI-DEF-025); values are not numerically validated.
- **CUS-SES-004 `logout`** sets the user Offline and blanks the device row's `token` and `device_token` (row kept); answers code `1` before the updates settle (KI-DEF-027).

## 3. Decision 1 — static OTP (CUS-AUTH-001 now verified)

- Inspected `common.get_static_otp` and `common.send_sms`. The static path returns OTP `1234` for any `tbl_static_otp` row matching `country_code` + `phone` + `user_type`; otherwise the code calls the production SMS providers (Grameenphone for numbers starting 13/17, SSL Wireless otherwise).
- **Isolation confirmed before any OTP call.** From inside the `digitalride_api` container both provider hosts fail DNS (`EAI_AGAIN`) and a direct connection to `1.1.1.1:443` fails (`ENETUNREACH`); the network `digitalride_api_default` is `Internal=true` and the container has no proxy set. So even a fixture miss cannot send a real SMS.
- **Fixture:** `testing/fixtures/rec-b03_fixtures.sql` inserts one synthetic row, `+880 1099000001`, `user_type` `customer`, OTP `1234`. The number is in an unassigned range and matches no existing record.
- **Results:** with the fixture, `otp_verification` returned code `'1'`, `data.otp` `"1234"` in `en` and `bn`, also with a leading-0 phone. Without a fixture row (`+44 1099000001`) the SMS attempt failed closed in ~9 ms with code `'0'` "Sorry! The sms could not be sent". Real SMS delivery was **not** tested.
- Cleanup with `testing/fixtures/rec-b03_fixtures_cleanup.sql` removed the row (verified 0 rows).

## 4. Decision 2 — inactive and nameless login

- **Fixtures:** one `Inactive` customer and one `Active` customer with an empty `name` (synthetic `.test` emails, unassigned phones). No real customer record was modified.
- **Inactive login:** code `'3'` "Your account has been inactivated..." for both phone and email; no token; no `tbl_user_device` row created (verified).
- **Nameless login:** code `12` (number) with a token and the full profile (`name` empty); message is the untranslated key `text_customer_detail_found` (KI-DEF-009). The app is expected to prompt for the name.
- **Session replacement** held for the fixture account: a second login issued a new token and the first was rejected (401) by `details`.
- **Deactivation mid-session (fixture):** after setting the account `Inactive`, the existing token still passed the middleware — `details` returned code `2`, but `update_location` returned `1` and wrote (KI-SEC-015). A fresh login then correctly returned `'3'`. Fixtures removed afterwards.

## 5. Decision 5 — migration 005 applied locally

| Step | Result |
| --- | --- |
| Target verified | `digitalridemain` on `digitalride_mysql` (87 tables) |
| Backup | Full `mysqldump --routines --triggers --events` taken before applying (scratchpad) |
| CMS row count / English hashes before | 0 rows locally (no CMS content in the local database) |
| Apply | `contents_bn LONGBLOB NULL AFTER contents` added |
| Second run | Skipped cleanly ("already exists; migration 005 skipped") — idempotent |
| Column definition | `contents_bn longblob YES NULL`, ordinal position 5 |
| Existing rows / English content | Unchanged (a before/after dump diff showed only the new column line) |
| Bangla values | NULL |
| Other tables | Unchanged |
| Postman rerun | APP-BOOT-005 Bangla no longer fails in SQL; both languages now fail only because there is no CMS content locally (expected, KI-DEP-005). |

The bootstrap schema already carries the same column (committed in `41a15ec`), so a fresh Docker volume matches. Approved company content (English confirmation and Bangla text) is still required; APP-BOOT-005 stays BLOCKED on content.

## 6. Decision 3 — authentication findings preserved, not fixed

No authentication code was changed. The existing behaviour is accepted for isolated local development only; it goes to the authentication remediation plan before public deployment. New runtime-confirmed findings (synthetic accounts only):

- **KI-SEC-014 (Critical):** logout blanks the token but keeps the device row, and the session lookup does not reject an empty token, so a logged-out row can be matched by a request whose token resolves to an empty string. Confirmed: a logged-out synthetic customer's profile was returned and its location written.
- **KI-SEC-015 (High):** deactivating an account does not end its existing sessions (only `details` re-checks status).
- **KI-SEC-016 (Medium):** `edit_profile` changes the login email and phone with no re-verification and no email-format check.

## 7. Decision 7 — cross-repository findings (read-only)

All three repositories are accessible: `/f/digitalride_api`, `/f/digitalrideworkspace/adminpanel_digitalride` (`723cb55`), `/f/digitalrideworkspace/adminpanel_frontend` (`cb5062f`). Neither admin repository was modified. Full detail in `API_DEPENDENCY_MAP.md` → "Administration system dependencies".

- **CMS:** admin `CmsPages` entity has `user_type` but **not** `contents_bn`; the recovered table has `contents_bn` (after migration 005) but **not** `user_type`. The admin controller writes `contents` as ASCII and reads it as UTF-8 and uses a `getallCmsPageview` view. So the admin panel does not populate the Bangla column, and the origin of `contents_bn` is still open (KI-Q-009). The ASCII-write/UTF-8-read mismatch would corrupt non-ASCII content saved through the current admin code — flagged for admin recovery.
- **Settlement:** `SettlementRepository.cs` `CALL`s `getDriverSettlementAmount` (shared, KI-DEF-001), `GetAllDriverSettlementByDriverIdAndDate`, `GetDriversSettelementDataNew`, `GetDriversSettelementTotalCountSP`, `GetSettlementByFleetSP`. None exist in the recovered database.
- **Database objects:** the admin backend references ~70 views and ~55 procedures; the recovered database defines 0 of each. The admin panel will not run until they are restored from production (KI-DEP-009, KI-Q-004).
- **Static OTP schema:** admin `OtpGenerator` expects `insert_by` and no `otp`; the recovered table has `otp` and no `insert_by` (KI-DEP-010).

Not reconstructed or invented: no financial procedure, referral rule or CMS content was created. The referral bonus branch is deferred to REC-B12 (decision 4).

## 8. Database verification (synthetic data only)

Counts before fixtures: 27 users / 27 device rows / 0 static OTP. After loading fixtures: +1 static OTP row, +2 fixture customers. After the run and cleanup: fixtures fully removed (0 remaining for the fixture ids), static OTP 0. Remaining users are synthetic recovery accounts created through signup/login (as in REC-B02); no real customer rows were created or changed. Rejected requests wrote nothing. Profile edits, device, UUID and location updates were each confirmed against the row after the call; logout left the device row present with blank tokens.

## 9. Changed files

Uncommitted (REC-B03):

- `testing/postman/DigitalRide.postman_collection.json` — 45 → 71 requests (new 01.02 and 01.03 folders; fixture login requests in 01.01).
- `testing/postman/Local.postman_environment.json` — added `fixture_inactive_email`, `fixture_nameless_email` (empty by default, so fixture requests are skipped until set).
- `testing/fixtures/rec-b03_fixtures.sql`, `testing/fixtures/rec-b03_fixtures_cleanup.sql` — new, development-only.
- `docs/api/contracts/customer-profile-session/CUS-PRO-001.md`, `CUS-PRO-002.md`, `CUS-SES-001.md`…`004.md` — new.
- `docs/api/reports/REC-B03_REPORT.md` — this report.
- `docs/api/API_INVENTORY.csv` / `.md` — 6 endpoints to BACKEND_VERIFIED; CUS-AUTH-001 to BACKEND_VERIFIED; CUS-AUTH-005 and APP-BOOT-005 notes. BACKEND_VERIFIED 9 → 15, BLOCKED 8 → 7.
- `docs/api/API_KNOWN_ISSUES.md` — KI-SEC-014/15/16, KI-DEF-023-029, KI-DEP-008/09/10, KI-Q-016/17; updates to several entries; public-deployment-blocker note.
- `docs/api/API_DEPENDENCY_MAP.md` — migration 005 applied; expanded admin section.
- `docs/api/API_RECOVERY_ROADMAP.md` — REC-B02/B03 progress; total blocked 8 → 7.
- `docs/business/DIGITALRIDE_EXISTING_BUSINESS_MODEL.md` — profile/session behaviour and admin findings.
- `docs/API_TESTING.md` — REC-B03 requests, fixtures, static OTP steps.

Local database only (not a repository change): migration 005 applied to `digitalridemain`.

The migration file and bootstrap change themselves were already committed in `41a15ec`.

## 10. Decisions requiring technical lead approval

1. **Commit/push REC-B03** when the review is done (the assignment requires approval before committing).
2. **Authentication remediation plan** (KI-SEC-011, 012, 014, 015, 016): confirm it is tracked for before public deployment; REC-B03 left the behaviour unchanged as instructed.
3. **REC-B04** authorization (not started).
4. For the demo: whether logout/deactivation must truly end sessions (KI-Q-016) and whether email/phone changes need re-verification (KI-Q-017) — or whether these wait for the remediation plan.

## 11. For Saiful (independent Postman Desktop run)

See `docs/API_TESTING.md`. In short: select the Local environment, set `api_key`, `encryption_key`, `encryption_iv`; run the collection top to bottom. For the fixture requests, first load `testing/fixtures/rec-b03_fixtures.sql` and set `static_otp_country_code=+880`, `static_otp_phone=1099000001`, `fixture_inactive_email=recovery+fixture-inactive@example.test`, `fixture_nameless_email=recovery+fixture-nameless@example.test`; remove the fixtures afterwards with the cleanup script. Run only against the Docker stack (never an API started on the host). Keep Desktop results separate from this stand-in evidence.
