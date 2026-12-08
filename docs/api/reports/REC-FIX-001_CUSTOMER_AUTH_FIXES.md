# REC-FIX-001 — Customer authentication, profile and session fixes

For: technical lead and project manager. Prepared 2026-12-08.

## Authorization and scope

The project manager explicitly authorized changing backend and authentication
code to fix the recovered customer issues, **overriding the technical lead's
decision 3** ("Preserve the existing authentication behavior… Do not implement
authentication remediation yet"). This report records that override and exactly
what changed, so the technical lead and the mobile and admin teams can review it.

Scope is limited to the customer authentication, profile and session code already
recovered and tested in REC-B01/B02/B03. **Not changed:** the no-password login
design (KI-SEC-011), the response field set / plaintext tokens (KI-SEC-012),
role enforcement across customer vs driver (KI-SEC-001), driver endpoints
(REC-B04), and anything requiring invented procedures, financial logic or legal
content. Those remain open and still need the coordinated remediation plan.

**No mobile API contract was broken for a well-behaved client:** success paths,
codes and response shapes are unchanged. The behavioural changes only affect
invalid, empty, logged-out or deactivated requests, which should now be rejected.

## Changes

| # | File | Change | Issue |
| --- | --- | --- | --- |
| 1 | `config/common.js` `validate_token` | Decrypt the token in a `try/catch`; reject an empty/blank decrypted token; parameterised lookup with `ud.token <> ''` and `us.status = 'Active'`. | KI-SEC-014, KI-SEC-015, KI-SEC-002 (this query), KI-DEF-016 |
| 2 | `config/common.js` `update_uuid` | Message is a real status key, not the uuid value. | KI-DEF-026 |
| 3 | `modules/v1/Customer/customer_model.js` `update_device` | Wait for the UPDATE and report its result (parameterised), instead of answering success before the write. | KI-DEF-024 |
| 4 | `modules/v1/Customer/customer_model.js` `update_location` | Return the "not updated" result when no field is supplied, instead of running `UPDATE … SET` (empty). | KI-DEF-025 |
| 5 | `modules/v1/Customer/customer_model.js` `logout` | Clear the device token (parameterised) and answer only after it is cleared, closing the window in which the old token still worked. | KI-DEF-027 (and KI-SEC-014 timing) |
| 6 | `modules/v1/Customer/route.js` `verification` | Return the same code/message when neither email nor phone is given, without building an invalid SQL query. | KI-DEF-021 |
| 7 | `modules/v1/Customer/route.js` `edit_profile` | `email` rule is `required\|email`, so a malformed email is rejected. | KI-DEF-028 |
| 8 | `languages/en.json`, `bn.json`, `bg.json` | Added `text_customer_detail_found`, so login code 12 returns a real message, not the raw key. | KI-DEF-009 |

All SQL touched here was switched to `?` placeholders (CLAUDE.md). No schema or
data change. SQL concatenation elsewhere (KI-SEC-002 in general) is untouched.

## Behavioural effect

- **A logged-out token stops working immediately.** `logout` clears the token
  before responding; the ended token is rejected on the next request (was a
  ~50 ms window, KI-DEF-027), and an empty-token header no longer matches a
  blanked row (KI-SEC-014).
- **A deactivated account's existing session stops working.** The token lookup
  now requires `status = 'Active'`, so a customer set `Inactive` mid-session is
  rejected (401 "Invalid token") instead of continuing to act (KI-SEC-015).
  This also applies to every other session endpoint, including driver ones:
  **driver flows must be regression-tested in REC-B04**, and this aligns with
  the admin panel, which already deactivates by setting `status`.
- **A malformed token is rejected fast** (401 in ~67 ms) instead of hanging
  until the gateway times out (KI-DEF-016).
- **Edit profile rejects a malformed email** with a validation message.
- Device, UUID, location and verification edge cases return clean results with
  no SQL errors in the logs; success paths are unchanged.

## Test evidence (2026-12-08, Docker gateway `127.0.0.1:7071`)

Security probe (synthetic accounts, created and removed in the run):

| Check | Before | After |
| --- | --- | --- |
| Valid token → `details` | 200 code 1 | 200 code 1 (unchanged) |
| Empty-token header after logout → `details` | 200, profile returned | **401 code -1** |
| Malformed token → `details` | hang until timeout | **401 code -1, ~67 ms** |
| Deactivated account → `details` | 200 code 2 | **401 code -1** |
| Deactivated account → `update_location` | 200 code 1, **wrote** | **401 code -1, no write** |

Defect probe (synthetic account):

| Check | Result |
| --- | --- |
| `verification` empty body | code `'0'` "Error occured…", no SQL error |
| `edit_profile` bad email | code `'0'` "The email must be a valid email address." |
| `edit_profile` good email | code `1` updated |
| `update_location` empty body | code `0` "Location not updated.", no SQL error |
| `update_device` | code `1`; `device_token` confirmed written before the response |
| `update_uuid` | code `1`, `data` `"success"`, message now "Device details updated successfully" |
| `logout` | code `1`; token blank in DB, and the old token gives 401 immediately |

Full collection after the fixes: **69 / 71 requests pass** (71 run, 326/328
assertions), same as before. The only failures are APP-BOOT-005 (English and
Bangla terms), which are blocked on company content, not code. API logs show no
`ER_PARSE_ERROR` or unhandled rejections during the runs.

## Rebuild

Code is baked into `digitalride-api:local` (no bind mount), so the API image was
rebuilt and the container recreated with `docker compose -f docker-compose-dev.yml
up -d --build api`. The MySQL named volume was preserved (verified: 87 tables,
`contents_bn` present, synthetic data intact).

## Still open (need the coordinated plan / other teams)

- **KI-SEC-011** no server-side OTP or password check — changing it would break
  the current mobile apps; needs the mobile team.
- **KI-SEC-012** full user row, internal ids and plaintext tokens in responses —
  trimming would break app fields; needs mobile coordination.
- **KI-SEC-016** email/phone change without re-verification — only the format
  check was added; true re-verification is a product decision (BQ-11).
- **KI-SEC-001** role not enforced (customer vs driver token) — needs a design
  that does not break the apps or the admin panel.
- The non-customer defects (driver/promotions `UPDATE` without `WHERE`, parcel
  handler, etc.) are out of this scope.

## Recommendation

Although the project manager authorized these fixes, the auth-lookup change
(KI-SEC-015) affects driver sessions and the shared-database admin panel. Before
production, have the technical lead review REC-FIX-001, run a driver-session
regression (REC-B04), and confirm with the mobile team that rejecting
deactivated and logged-out tokens matches app expectations.
