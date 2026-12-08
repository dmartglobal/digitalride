# REC-TEST-002 — Postman Acceptance Testing of REC-B00/REC-B01 (Consolidated Report)

For: technical lead. Prepared 2026-12-08. Baseline commit `4643e5c` (branch `feature/rec-001-backend-recovery`). Scope: the 25 Postman requests that cover the seven endpoints recovered so far (APP-BOOT-001 to 005, CUS-AUTH-004 and 005).

Evidence from three sources is kept separate below. Only the technical lead's run is a Postman Desktop run. Claude's results come from a Node.js stand-in for the Postman sandbox and from direct encrypted requests; they are **not** Postman Desktop results.

## 1. Summary

| Source | Tool | Requests | Assertions | Passed | Failed | Errors | Status |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Technical lead | Postman Desktop, commit `4643e5c` | 25 | 107 | 105 | 2 | 0 | Complete |
| Saiful | Postman Desktop | | | | | | **Not received.** Needed before acceptance |
| Claude | Node.js stand-in running the collection's own scripts, 2026-12-08 | 25 | 116 | 113 | 3 | 0 | Complete; not a Desktop run |

Assertion totals of the stand-in and Postman Desktop are not directly comparable (the stand-in counts its own `pm.test` calls, and the Register request gained one request-level test on 2026-12-08).

Every failure in every run belongs to APP-BOOT-005, which is BLOCKED. There are no unexpected failures.

## 2. Technical lead — Postman Desktop (as reported)

| Item | Result |
| --- | --- |
| Requests | 25 |
| Assertions | 107: 105 passed, 2 failed, 0 skipped |
| Execution errors | 0 |
| Average response time | 20 ms |
| Failures | Both in `APP-BOOT-005 — Terms and Conditions (Bangla)`: business code `'0'` instead of `'1'`, and no terms data |
| APP-BOOT-005 English | Passed: that database has `tbl_cms_pages` row id 1 |

Database verification (technical lead's environment):

| Check | Result |
| --- | --- |
| MySQL version | 8.0.46 |
| Application version values | All four `1.0.0` |
| Active service city | Dhaka; Bangla `ঢাকা`, HEX `E0A6A2E0A6BEE0A695E0A6BE`, 4 characters, 12 bytes; utf8mb4. No corruption: the earlier question marks were a terminal encoding issue |
| `tbl_cms_pages` | 3 rows. Id 1 `terms_and_conditions`, English content 33,614 bytes naming Digital Ride Ltd. Privacy Policy and About Us contain Lorem Ipsum. Column `contents_bn` missing |
| Latest synthetic customer | Id 107, Active, device type `A`, device name "Postman Test Device", token length 43, 1 device session |

These results are specific to that database.

## 3. Saiful — Postman Desktop

Not received. Section 7 gives the steps. Report: run date, Postman version, the Runner summary (requests, assertions, passed, failed, errors), the names of failed assertions, and the database checks in section 6.

## 4. Claude — Node.js stand-in and direct requests (2026-12-08)

Environment: this computer's Docker stack (`docker-compose-dev.yml`), gateway `http://127.0.0.1:7071`, MySQL 8.0.46. This database is a fresh bootstrap volume: **no CMS rows**, users only synthetic.

Result per original request (stand-in, collection scripts unchanged apart from the corrected terms diagnostic):

| Request | HTTP | Code | Result |
| --- | --- | --- | --- |
| APP-BOOT-001, 002 API Version | 200 | none | Pass |
| APP-BOOT-003 City List (en, bn), APP-BOOT-004 | 200 | `1` (number) | Pass |
| APP-BOOT-005 Terms (English) | 200 | `'1'` | **Fail** (expected here): no `tbl_cms_pages` rows, so no data |
| APP-BOOT-005 Terms (Bangla) | 200 | `'0'` | **Fail** (expected everywhere): missing column `contents_bn` |
| 10 bootstrap api-key negatives | 401 | `'-1'` | Pass |
| CUS-AUTH-004 Register | 200 | `'1'` | Pass, customer 18 |
| CUS-AUTH-005 Login with Phone, with Email | 200 | `1` (number) | Pass |
| 5 authentication negatives | 200 / 401 | `'-1'`, `'0'`, `'11'` | Pass |

The APP-BOOT-005 English difference between the two environments is data, not code: it passes where row id 1 exists.

## 5. Corrected Postman diagnostic (APP-BOOT-005)

The content assertion used to fail with "no terms content: tbl_cms_pages row id 1 is missing". That is wrong for the technical lead's database, where the row exists and the cause is the missing Bangla column.

It now describes the response, not a database cause:

```
no terms data object in the response (response code "0", message "<message>", data null)
```

The assertions are unchanged: business code `'1'`, `data` an object, `data.title` and `data.contents` non-empty strings. The request descriptions no longer state an environment-specific cause. Verified in the stand-in: the English and Bangla failures print the observed code, message and data state.

## 6. Database verification on this computer (2026-12-08)

Read-only queries before and after each run.

| Check | Before REC-B02 testing | After all runs |
| --- | --- | --- |
| `tbl_user` rows / max id | 15 / 15 | 19 / 19 (customers 16, 17 native run; 18 stand-in; 19 referral case) |
| `tbl_user_device` rows | 15 | 19: exactly one per customer |
| Rows from rejected requests (duplicates, validation, api-key) | | 0 |
| `tbl_static_otp`, `tbl_referral_use`, `tbl_cms_pages` | 0, 0, 0 | 0, 0, 0 |
| Customer 18 session | | Stored token hashes to the Postman environment token |

All 19 users are synthetic (`@example.test`, phone prefix `10`).

## 7. Instructions for Saiful

1. Use the updated files in this working tree (uncommitted, awaiting review). On another computer, wait for the approved commit.
2. In Postman Desktop, import `testing/postman/DigitalRide.postman_collection.json` and `testing/postman/Local.postman_environment.json`, replacing the earlier copies.
3. In the environment set `api_key`, `encryption_key`, `encryption_iv` (values after `=` in `.env`). Leave `customer_phone`, `customer_email`, `customer_referral_code`, the token variables, `static_otp_country_code` and `static_otp_phone` empty.
4. Collection Runner: run the whole collection once, in order (45 requests).
5. Expected: `CUS-AUTH-001 — Request OTP (Static Test Number)` skipped; APP-BOOT-005 Bangla fails 2 assertions; APP-BOOT-005 English passes only if your database has CMS row id 1; everything else passes.
6. Export the run results and send them with the database checks below. Do not send screenshots that show the environment values.

Database checks (MySQL Workbench, read-only):

```sql
SELECT MAX(id), COUNT(*) FROM tbl_user;
SELECT id, status, city_id, LENGTH(referral_code) FROM tbl_user ORDER BY id DESC LIMIT 1;
SELECT user_id, COUNT(*) FROM tbl_user_device GROUP BY user_id HAVING COUNT(*) > 1;  -- expect no rows
SELECT COUNT(*) FROM tbl_user WHERE email LIKE 'recovery+duplicate%' OR email LIKE 'recovery+referral%' OR email LIKE 'recovery+available%';  -- expect 0
```

## 8. Acceptance status

| Endpoint | Technical lead (Desktop) | Claude (stand-in) | Saiful (Desktop) |
| --- | --- | --- | --- |
| APP-BOOT-001 to 004 | Pass | Pass | Pending |
| APP-BOOT-005 | English pass, Bangla fail (blocked) | English fail (no data locally), Bangla fail | Pending |
| CUS-AUTH-004, 005 | Pass | Pass | Pending |
