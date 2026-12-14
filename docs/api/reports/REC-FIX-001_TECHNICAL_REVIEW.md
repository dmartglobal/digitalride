# REC-REVIEW-003 — Technical Acceptance Review of REC-B03 and REC-FIX-001

For: technical lead. Prepared 2026-12-13. **Status: uncommitted documentation** (no new commits, pushes, runtime or schema changes were made for this review). All evidence below was gathered read-only against the local Docker dev stack, except clearly-labelled synthetic probes that insert and then delete their own rows.

Secrets, tokens and personal customer data are not reproduced here. Session tokens appear only as short SHA-256 prefixes where needed; DB evidence is counts and status values, never customer rows.

---

## 1. Git state

| Item | Value |
| --- | --- |
| Branch | `feature/rec-001-backend-recovery` |
| HEAD | `08e13ed` — "REC-B03: delivery and review report" (docs only) |
| origin/…/rec-001-backend-recovery | `0408e95` (HEAD is **ahead 1**, unpushed) |
| Working tree | clean except untracked `.postman/`, `postman/` (left untouched); this review file is new and untracked |

**Baseline commits preserved** (not reverted, reset, amended or rebased):

- `41a15ec` — previous reviewed baseline (REC-B01 closure, REC-B02)
- `691bb8d` — REC-B03 (customer profile + session)
- `0408e95` — REC-FIX-001 (auth/defect fixes)

**Disclosure:** one commit exists that is **not** in the review brief's list — `08e13ed`, created last turn at the project manager's explicit instruction ("commit it with message"). It contains **only** `docs/api/reports/REC-B03_DELIVERY.md` (documentation, +64 lines, no runtime/schema change) and is **local only (unpushed)**. It was left in place because the brief forbids revert/reset/amend/rebase/force-push. No commit was made for this REC-REVIEW-003 pass.

---

## 2. Scope of runtime change since the baseline

`git show --stat` confirms **691bb8d (REC-B03) contains no runtime code** — only Postman collection/environment, SQL fixtures, contracts and reports. **Every runtime change under review is in 0408e95 (REC-FIX-001):**

```
config/common.js                       | 93 +++++-----
languages/{bg,bn,en}.json              |  1 +   each
modules/v1/Customer/customer_model.js  | 35 +++--
modules/v1/Customer/route.js           | 16 ++-
```

`.gitignore` also gained one line (`!testing/fixtures/*.sql`) — build metadata, not runtime.

---

## 3. Runtime source review (0408e95)

Each change below lists: original → modified behaviour, reason, known issue, affected endpoints, and customer / driver / database / mobile-app compatibility.

### 3.1 `validate_token` token branch — [config/common.js:121-172](../../../config/common.js#L121-L172)

- **Original:** the token path was dead — `const token = ''` with the real Redis lookup commented out, so it always took the `token == ''` branch and ran an **unparameterised** `SELECT … WHERE token = '<decrypted>'` built by string concatenation, joining `tbl_user_device` to `tbl_user`. No decrypt error handling (a malformed header threw and the request hung). No empty-token guard. No account-status check. The `else { parseToken }` branch was unreachable. On success it set `globals.login_user = result[0].name + " " + result[0].lastname` (`lastname` is not selected → literal `"undefined"`).
- **Modified:** decrypt inside `try/catch` (reject on throw); reject empty/blank decrypted token; **parameterised** lookup `WHERE ud.token = ? AND ud.token <> '' AND us.status = 'Active'`; single `sendInvalidToken()` helper for every 401; `globals.login_user = result[0].name`.
- **Reason / known issues:** KI-DEF-016 (malformed-token hang), KI-SEC-014 (empty-token-after-logout bypass), KI-SEC-015 (deactivated-account session), KI-SEC-002 (this query's SQL-injection surface).
- **Affected endpoints:** **every token-protected endpoint in every module** (customer, driver, parcel, bus_coach, campaign, referral-bonus, bkash) — this is shared middleware. Whitelisted method names (`signup`, `login`, `otp_verification`, `verification`, `forgotpassword`, `get_vehicle_list`, …) bypass it and are unaffected.
- **Customer impact:** well-behaved sessions unchanged (verified, §5). Empty/blank/malformed/logged-out/deactivated requests now 401.
- **Driver impact:** **see §4 — this is the one change that needs driver regression before production.** Onboarding is not blocked (new drivers default to `Active`), but any driver whose status is `Inactive`/`Deleted`/`Not Approved` is now locked out of all token-protected driver endpoints.
- **Database impact:** query shape unchanged except the added `ud.token <> ''` and `us.status = 'Active'` predicates and `?` binding. No schema change. Reads `tbl_user_device`, `tbl_user`.
- **Mobile impact:** response shape/codes unchanged (`-1` / 401 / "Invalid token" as before). No client change required for honest clients.

### 3.2 `update_uuid` message — [config/common.js:1682-1685](../../../config/common.js#L1682-L1685)

- **Original:** `callback('success', t(req.uuid), 1)` / `t(req.uuid)` on error — translated the *uuid value* as if it were a message key, returning the raw uuid (or key-miss) as the message.
- **Modified:** `t('device_updated_success')` / `t('text_user_err')`.
- **Known issue / endpoint:** KI-DEF-026; CUS-SES-002 `update_uuid`.
- **Compatibility:** code unchanged (`1`); only the human message changed. Customer-only path. No DB/driver impact. Mobile clients keying on `code` unaffected.

### 3.3 `update_location` empty-body guard — [customer_model.js:3039-3044](../../../modules/v1/Customer/customer_model.js#L3039-L3044)

- **Original:** built `UPDATE tbl_user SET ? …` with an empty object when neither lat nor long was supplied → SQL syntax error.
- **Modified:** if no field, return `code 0` + `t('customer_location_updated_fails')` without querying.
- **Known issue / endpoint:** KI-DEF-025; CUS-SES-003 `update_location`. Customer-only; no driver/DB-schema impact; mobile unaffected (same failure code, no 500).

### 3.4 `update_device` awaited + parameterised — [customer_model.js:3078-3087](../../../modules/v1/Customer/customer_model.js#L3078-L3087)

- **Original:** fired `UPDATE … SET ? WHERE user_id = '<concat>'` and called back `success` **before** the write resolved (and ignored errors).
- **Modified:** parameterised `WHERE user_id = ?`, waits for the result, reports `0` + `text_user_err` on error.
- **Known issue / endpoint:** KI-DEF-024; CUS-SES-001 `update_device`. Verified the session token is **not** rotated by this call (SES-001.6, §5). Customer-only; no driver impact.
- **Addendum:** no `affectedRows` check and no `user_type` filter (a driver token overwrites the driver's push token). See §11.2.

### 3.5 `logout` revoke-before-respond — [customer_model.js:3213-3226](../../../modules/v1/Customer/customer_model.js#L3213-L3226)

- **Original:** called `update_user_device` fire-and-forget and returned success immediately — a brief window in which the just-logged-out token still authenticated.
- **Modified:** clears `token`/`device_token` and only then calls back. **WHERE scope is identical to the original** `update_user_device` helper — `user_type = 'Customer' AND user_id = ?` (confirmed against [customer_model.js:3023](../../../modules/v1/Customer/customer_model.js#L3023)); driver device rows are not touched. The parameter named `req` is actually `req.user_id` (the route calls `customer_model.logout(req.user_id, …)` at [route.js:1961](../../../modules/v1/Customer/route.js#L1961)), so the binding is correct though the name is misleading.
- **Known issue / endpoint:** KI-DEF-027; CUS-SES-004 `logout`. Confirmed: logged-out token → 401 immediately, repeated logout → 401 (§5). Customer-only; `tbl_user_device` write scoped to Customer.
- **Addendum:** the revoke callback ignores `err`/`affectedRows`. A failed revoke returns success and the token stays valid (reproduced). See §11.1.

### 3.6 `verification` empty-body guard — [route.js:204-217](../../../modules/v1/Customer/route.js#L204-L217)

- **Original:** with neither email nor phone, `check_unique` built an invalid `WHERE` → SQL error.
- **Modified:** returns `code 0` + `t('text_user_err')` without querying.
- **Known issue / endpoint:** KI-DEF-021; CUS-AUTH-003 `verification` (uniqueness check). `verification` is whitelisted (no token needed); guard is input validation only. No driver/DB-schema/mobile-contract impact.

### 3.7 `edit_profile` email rule — [route.js:652](../../../modules/v1/Customer/route.js#L652)

- **Original:** `email: 'required'` — accepted any non-empty string.
- **Modified:** `email: 'required|email'`.
- **Known issue / endpoint:** KI-DEF-028; CUS-PRO-002 `edit_profile`. **Behavioural tightening:** a client that previously sent a malformed email now gets `code 0` + "The email must be a valid email address." (verified PRO-002.9, §5). Flag for the mobile team: any client relying on free-text in the email field is now rejected. Customer-only.

### 3.8 Localisation keys — en/bn/bg `text_customer_detail_found`

- **Original:** CUS-PRO-001 `details` used `t('text_customer_detail_found')`, which existed in no language file → the raw key was returned as the message.
- **Modified:** added the key to `en.json`, `bn.json`, `bg.json`.
- **Known issue / endpoint:** KI-DEF-009; CUS-PRO-001 `details`. **Gap:** `tm.json` was not updated — it has no customer section at all (pre-existing, not introduced here). A `tm`-locale client still gets the raw key for this message. Recommend logging as a follow-up localisation defect. No DB/driver impact. **Addendum:** `bg.json` is not loaded by `server.js`, so that edit is inert (§11.4).

### 3.9 `.gitignore` — `!testing/fixtures/*.sql`

- Allows the synthetic fixture SQL to be tracked while the blanket `*.sql` keeps the real dump out. Build metadata; no runtime effect.

**Positive regression evidence:** full §5 probe set green on the honest path. **Negative regression evidence:** all empty/blank/malformed/logged-out/deactivated inputs now return `code -1` / 401 fast (4–30 ms) with no SQL parse error in `docker compose logs api`.

---

## 4. Shared authentication middleware — compatibility assessment

This is the central risk in the brief. Findings are evidence-based; one earlier hypothesis was **refuted** by testing and is recorded as such.

### 4.1 The condition applies to drivers

`tbl_user` holds **both** user types (`user_type enum('Driver','Customer')`) and `status enum('Active','Inactive','Deleted','Not Approved') NOT NULL`. The token lookup joins `tbl_user_device → tbl_user` with **no `user_type` filter**, so the new `us.status = 'Active'` predicate governs driver sessions exactly as it governs customer sessions.

### 4.2 Onboarding is NOT blocked (hypothesis refuted by test)

Concern: a newly-signed-up driver might have a non-`Active` status and be locked out mid-onboarding. Both `Driver.insertData` ([driver_model.js:471](../../../modules/v1/Driver/driver_model.js#L471)) and `Customer.insertData` ([customer_model.js:201](../../../modules/v1/Customer/customer_model.js#L201)) **omit `status` on INSERT**.

Initial expectation was that non-strict mode would store `''`. **Direct test on the live dev DB disproved this:** inserting a row that omits `status` stores **`Active`** — for a `NOT NULL` ENUM with no explicit `DEFAULT`, MySQL uses the **first enum member** (`Active`) as the implicit default. (Synthetic row inserted and deleted; `sql_mode = ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION`.)

**Conclusion:** fresh customer and driver signups are `Active` and authenticate normally after REC-FIX-001. Onboarding, document submission and profile completion immediately after signup are **not** blocked.

### 4.3 Real lockout surface: `Inactive` drivers (settlement) — regression risk

The lockout bites drivers whose status is explicitly set to a non-`Active` value. The one such path **in this codebase** is settlement-limit enforcement: when a driver exceeds their cash settlement target, `get_settlement_details` sets `tbl_user.status = 'Inactive'` ([driver_model.js:422-426](../../../modules/v1/Driver/driver_model.js#L422-L426)) to stop new rides, returning message `text_driver_login_inactive_settlement` with code `3`. The driver `login` flow has an explicit `status == 'Inactive'` branch that **still issues a token** (**correction, §11.3:** that branch is dead code because `login` selects only `id, name`; Inactive drivers get a token with a normal login code) ([driver_model.js:588-591](../../../modules/v1/Driver/driver_model.js#L588-L591)) — i.e. the app was designed to let an over-limit driver keep limited, token-authenticated access (to view and clear their dues).

**After REC-FIX-001, an `Inactive` driver's token is rejected on every token-protected endpoint** — including the DRV-PRO / DRV-SES endpoints they would need to settle and be reactivated. That is a potential operational deadlock.

**Currently dormant:** the trigger, `getDriverSettlementAmount`, is a missing stored procedure (KI-DEF-001), so this path does not execute in the recovered state today. But it is the designed behaviour and **will** matter once the procedure is restored.

SQL-level regression (synthetic driver + device token, inserted and deleted):

| Driver `status` | Middleware lookup result |
| --- | --- |
| `Active` | **match** → authenticated (user_id 58) |
| `Not Approved` | no match → **401** |
| `Inactive` | no match → **401** |

(`Not Approved` appears in the schema but is **never written by this backend** — it is an admin-panel concept; the .NET panel could set it, which would likewise lock a driver out. Flag for cross-team confirmation.)

### 4.4 Customer vs. driver token differentiation

The middleware does **not** differentiate by user type: a token resolves through the same `tbl_user_device → tbl_user` join regardless of `user_type`. For customers, `Inactive` means admin deactivation and blocking it is the intended fix (KI-SEC-015). For drivers, `Inactive` additionally means the recoverable settlement state above — so the *same* predicate is correct for customers but potentially harmful for drivers. This asymmetry is the core item for REC-B04 to resolve.

### 4.5 Pre-existing issue carried forward (not introduced here)

`globals.login_user_id` / `globals.login_user` are process-global and written per request; under concurrency they can be read by the wrong request. REC-FIX-001 preserved this (it predates the change). Noted for a later batch; out of scope here. **Superseded:** the one reader (`driver_model.js:600`) was reproduced writing to the wrong account. See §11.3.

---

## 5. REC-B03 acceptance evidence (all six endpoints)

**Execution method: direct HTTP through the local Nginx gateway (127.0.0.1:7071) plus a Node.js stand-in that performs the same cryptlib encryption and DB checks. This is NOT Postman Desktop** (see §6). Synthetic identities only; the harness loads and then deletes its own fixtures. Re-run 2026-12-13 at HEAD `08e13ed`.

| Scenario | Result |
| --- | --- |
| CUS-PRO-001 `details` valid | 200, code 1, "Customer details found" |
| CUS-PRO-001 Bangla locale | 200, code 1, Bangla message (KI-DEF-009 key resolves) |
| CUS-PRO-001 missing token / invalid token / missing api-key | 401 / 401 / 401 ("Invalid token", "Invalid token", "Invalid api-key") |
| CUS-PRO-002 `edit_profile` invalid email | 200, code 0, "The email must be a valid email address." (KI-DEF-028) |
| CUS-PRO-002 unchanged row after rejected edits | confirmed unchanged in DB |
| CUS-SES-001 `update_device` + token kept | device row updated; `details` still 200 afterwards (token not rotated) |
| CUS-SES-002 `update_uuid` invalid token | 401 |
| CUS-SES-003 `update_location` invalid token / lat persisted | 401 / value written only when provided |
| CUS-SES-004 `logout` | 200 "You are logout"; token/device_token blanked, device row kept |
| CUS-SES-004 details with logged-out token | **401** (invalidation works, KI-DEF-027) |
| CUS-SES-004 repeated logout with dead token | **401** |
| Session replacement (second login) | first token → **401** after re-login (D2.6) |
| Empty-token header `encrypt("")` | **401** (KI-SEC-014 bypass closed, SEC.1) |
| Deactivated account with valid prior token | **401** (KI-SEC-015, D2.8) |
| Inactive / nameless login (fixtures) | code `3` (inactivated message) / code `12` (details found) |
| No unauthorized writes | after run: `fixture_users=0`, `static_otp=0`, orphan devices cleaned; rejected requests wrote nothing |

**Cross-account consideration:** all six endpoints act on `req.user_id` derived from the authenticated token; there is no client-supplied id parameter, so a session cannot read or mutate another account via these endpoints. (Design observation, not a substitute for a dedicated cross-account test in REC-B04.)

**Verified vs. assumed:** everything above is verified against the live stack. *Assumed / not covered:* real SMS delivery (prevented by design — fixture path returns OTP 1234; non-fixture path fails closed after ~5 s on the isolated network); authoritative Postman Desktop acceptance (pending, §6); any driver endpoint (none exist in the dev DB).

---

## 6. Independent Postman Desktop acceptance — PENDING

**Not performed in this review and not performable by me.** Per the brief, Saiful must import the current 71-request collection and execute it in **Postman Desktop** against the `docker-compose-dev.yml` gateway, recording collection version + Git commit, requests executed/skipped, assertions passed/failed, HTTP/script errors, and the expected blocked scenarios (APP-BOOT-005). The Node stand-in results in §5 are **explicitly not** presented as Postman Desktop evidence. Fixtures to load first: `testing/fixtures/rec-b03_fixtures.sql`; external SMS must stay unreachable (the API container is on an `Internal=true` network).

Status: **PENDING — awaiting Saiful's Postman Desktop run.**

---

## 7. APP-BOOT-005 / migration 005 verification

- **Classification unchanged: BLOCKED.**
- `tbl_cms_pages` in the local dev DB has **0 rows** — there is no terms record at all locally, so neither English nor Bangla terms content exists to serve (the APP-BOOT-005 failure is content-absence, not a code defect).
- Column check: `contents` = `longblob NOT NULL` (existing English column, **unmodified**); `contents_bn` = `longblob NULL` (added by migration 005).
- Migration 005 is **schema-only** — it adds one nullable column guarded by an `information_schema` existence check, and changes no existing column or row. Confirmed applied to the **local dev database only** (there is no production connection configured; the stack is the local Docker dev gateway).
- Bangla `contents_bn` holds **no content** (NULL-capable, no rows). No legal/company content was fabricated.
- Postman assertions for APP-BOOT-005 were **not** weakened to get a green run; the two failing assertions (English + Bangla terms) remain as true blocked-content failures.

---

## 8. Remaining blockers

| Item | Status |
| --- | --- |
| APP-BOOT-005 terms | BLOCKED — needs approved English confirmation + Bangla company content (KI-DEF-018, KI-DEP-005/006) |
| `getDriverSettlementAmount` + 3 other procs | MISSING — logic not recoverable from this repo; gates DRV-PRO-001 and the §4.3 settlement path (KI-DEF-001) |
| Open security findings (public-deployment blockers) | KI-SEC-001 (role not enforced), KI-SEC-011 (no server-side OTP/password), KI-SEC-012 (full-row responses, plaintext tokens), KI-SEC-016 (email/phone change without re-verification) — unchanged |
| Driver `Inactive`-session lockout | §4.3 — needs product decision + REC-B04 regression before production |
| `tm.json` customer localisation | pre-existing gap; `text_customer_detail_found` (and the whole customer section) absent |
| Postman Desktop acceptance | pending (Saiful) |

---

## 9. REC-B04 read-only discovery plan (driver auth / profile / session — 19 endpoints)

**Read-only plan only. No REC-B04 implementation, Postman requests or runtime changes are proposed or made here.**

**Endpoints** (5 DRV-AUTH + 11 DRV-PRO + 3 DRV-SES = 19):

| Group | Endpoints | Auth |
| --- | --- | --- |
| DRV-AUTH | otp_verification, verification, verify_referral_code, signup, login | api-key only (whitelisted — **not** affected by the §4 status check) |
| DRV-PRO | details, edit_profile, add_driver_info, add_company_info, save_edit_driver_documents, edit_driver_documents, add_bank_info, apply_intercity, apply_intercity_current_status, apply_parcel, apply_parcel_current_status | token (**subject to status='Active'**) |
| DRV-SES | update_device, update_uuid, logout | token (**subject to status='Active'**) |

**Suggested order:** DRV-AUTH (signup → login give the token everything else needs) → DRV-PRO-001 details → the onboarding writes (add_driver_info, save/edit documents, add_company_info, add_bank_info) → apply_intercity/parcel → DRV-SES (update_device, update_uuid, logout).

**Database dependencies:** `tbl_user`, `tbl_user_device`, `tbl_driver_details`, `tbl_vehicle` / vehicle-owner tables, driver documents table, bank-info table, `tbl_static_otp`. Confirm each exists in the bootstrap/migrations before testing.

**Required fixtures (synthetic):** a static-OTP driver row (mirror the REC-B02 customer fixture with `user_type='Driver'`); **a fully-approved demo driver** (details + documents + vehicle + owner + bank + `is_verified` set) so DRV-PRO-001/login reach code `1` instead of the 14–19 onboarding-gap codes; and **non-`Active` driver variants** (`Inactive`, `Not Approved`) specifically to regress §4.3.

**External services (must stay stubbed/unreachable):** SMS (OTP), Push FCM/APNs, MQTT, Redis, Google Distance Matrix, routing service `route.digitalrideglobal.com`, document-email. Keep the API container on the isolated network.

**Known defects to carry in:** KI-DEF-001 (`getDriverSettlementAmount` missing — blocks DRV-PRO-001 details and the settlement path), KI-DEF-002 (DRV-AUTH-004 signup), KI-SEC-010 (DRV-AUTH-001 OTP); plus the `driver_model.js:3331` no-WHERE update and `4508` no-WHERE commission update noted in CLAUDE.md.

**Shared-auth regression requirement (mandatory for REC-B04):** prove, through the driver flow end-to-end, that (a) a fresh/approved `Active` driver authenticates on all token-protected endpoints, and (b) `Inactive`/`Not Approved` drivers are rejected — and decide, with the product owner, whether the settlement-`Inactive` driver *should* retain access to the settlement/payment endpoints. If yes, the §4 predicate needs a user-type- or state-aware exception rather than a blanket `status='Active'`.

---

## 10. Reviewer conclusion

- **REC-B03 (691bb8d):** no runtime change; six endpoints verified at backend/stand-in level (§5). Supports the brief's *conditional acceptance pending Postman Desktop*.
- **REC-FIX-001 (0408e95):** customer-scoped fixes are correct, parameterised and verified; they close KI-SEC-014/015, KI-DEF-009/016/021/024/025/026/027/028 and one KI-SEC-002 instance with no mobile-contract break for honest clients. **One item must not reach production without a driver regression and a product decision:** the shared `status='Active'` predicate (§4.3/§4.4). `edit_profile` email tightening (§3.7) and the `tm.json` gap (§3.8, §8) should be flagged to the mobile team.
- **Next:** hold for technical-lead review + Saiful's Postman Desktop run. Do not start REC-B04.

---

## 11. Addendum (2026-12-14) — technical-lead findings REC-REV-001, -005, -006 and additional acceptance checks

Scope: extends REC-REVIEW-003 only. **No runtime code, schema, commit or push was made.** Proposed corrections below are for technical-lead approval and are **not implemented**.

### 11.0 Method and evidence hygiene

- Runtime under test = HEAD `08e13ed` (runtime identical to `0408e95`). Verified: `config/common.js`, `Customer/{route,customer_model}.js`, `Driver/{route,driver_model}.js` inside the running `digitalride_api` container are byte-identical to HEAD (CR-normalised SHA-256).
- Probes: a Node harness on the host calling the **Nginx gateway 127.0.0.1:7071** with real cryptlib-encrypted bodies/headers; DB assertions via the app DB user. Not Postman Desktop.
- Identities: 7 synthetic users (5 Customer, 2 Driver), emails `rec-review-003+<k>@example.test`, phones `+880 1099779xxx` (unassigned range). Pre-check required 0 collisions; post-check: 0 synthetic users, 0 orphan device rows, 0 triggers, Redis key from driver logins deleted, `tbl_notification`/`tbl_driver_service_login` rows for these ids = 0.
- **Fault injection:** temporary `BEFORE UPDATE` triggers that `SIGNAL SQLSTATE '45000'` **only when `OLD.user_id`/`OLD.id` equals a synthetic id**; created as root (app user lacks SUPER under binlog), dropped immediately after each probe. No real row could be affected.
- API container is on an `Internal=true` network (external DNS fails: `EAI_AGAIN`); driver-login push/MQTT attempts went nowhere.

### 11.1 REC-REV-005 — `Customer.logout()` failure handling — **CONFIRMED DEFECT (security-relevant)**

Code: [customer_model.js:3213-3226](../../../modules/v1/Customer/customer_model.js#L3213-L3226). The revoke callback ignores `err` and `result`; `update_customer(...{login:'Offline'})` is fire-and-forget and runs independently.

| # | Scenario (synthetic) | Response | DB after | Old token afterwards |
| --- | --- | --- | --- | --- |
| L1 | Normal customer logout | 200, code 1 "You are logout" | token & device_token blank, `login=Offline` | **401** ✔ |
| L2 | **Driver** token on `/customer/logout` (no `user_type='Customer'` device row matches → 0 rows) | 200, code 1 "You are logout" | driver token unchanged, `login` unchanged (`Online`) | **still valid** (200 on `/customer/details`) ✘ |
| L3 | Revoke `UPDATE tbl_user_device` fails (fault) | 200, code 1 "You are logout" | token **unchanged**, `login=Offline` | **still valid** (200) ✘ |
| L4 | `UPDATE tbl_user` (Offline) fails (fault), revoke succeeds | 200, code 1 | token blank, `login` **stays Online** | 401 ✔ (presence stale) |

No log line was produced for L3 or L4: both failures are silent.

Answers to the brief:
- **DB failure while revoking:** success is returned (L3). **The old token remains valid** after a failed revoke. ✘
- **Is `req` always the authenticated numeric id?** Yes. The route passes `req.user_id` ([route.js:1961](../../../modules/v1/Customer/route.js#L1961)), set only by `validate_token` from `tbl_user_device.user_id` (BIGINT → JS number); `logout` is not whitelisted (exact-name `Array.indexOf` match), so an unauthenticated call never reaches the model. Binding is correct; only the parameter name `req` is misleading.
- **No matching device row:** for an authenticated *customer* it cannot occur (authentication itself requires the row). It does occur for any **non-Customer** session reaching `/customer/logout` (role not enforced, KI-SEC-001) and yields a false success (L2).
- **Offline vs. revocation consistency:** not atomic and not ordered; both inconsistent states were reproduced: "Offline but session alive" (L3) and "revoked but Online" (L4).

**Proposed minimal correction (not implemented)**: same response shape `{code, message}`, same success code/message, existing error code `0` + existing key `text_user_err` (present in en/bn/bg):

```js
// Logout: revoke the session first; report failure if nothing was revoked.
logout: function (user_id, callback) {
    con.query(
        "UPDATE tbl_user_device SET ? WHERE user_type = 'Customer' AND user_id = ?",
        [{ token: '', device_token: '' }, user_id],
        function (err, result) {
            // mysqljs sets CLIENT_FOUND_ROWS by default: affectedRows = matched rows.
            if (err || !result || result.affectedRows === 0) {
                return callback(null, t('text_user_err'), 0);
            }
            // Session is revoked; mark Offline only now, so "Offline but still
            // authenticated" cannot happen. A failure here leaves stale presence
            // only, not a live session, so logout still succeeds.
            con.query("UPDATE tbl_user SET ? WHERE user_type = 'Customer' AND id = ?",
                [{ login: 'Offline' }, user_id],
                function () { callback(true, t('customer_logout'), 1); });
        }
    );
},
```

Contract effect: honest customer logout unchanged (code 1, same message). A double-tap logout whose second request already passed authentication still matches the row (`affectedRows` counts matched rows) and still returns success. Only L2/L3 change: from a false code 1 to code 0. Regression to add: L1–L4 above (fault-injection method reusable).

### 11.2 REC-REV-006 — `Customer.update_device()` verification

Code: [customer_model.js:3055-3087](../../../modules/v1/Customer/customer_model.js#L3055-L3087); route [route.js:756-800](../../../modules/v1/Customer/route.js#L756-L800).

| # | Scenario | Response | DB |
| --- | --- | --- | --- |
| U1a-c | `{}`, `""` values, whitespace-only values | 200, code `'0'` "The device token field is required" | unchanged ✔ |
| U2a/b | Valid update, then the identical update | code 1 / code 1 | updated once; **session token kept**; `details` still 200 ✔ |
| U2d/e | Same SQL directly, default pool flags | identical: `affectedRows=1, changedRows=0`; changing: `1/1` | — |
| U3 | `UPDATE` fails (fault) | 200, code 0 "Error occured, try after some time." | unchanged ✔ |
| U6 | Same SQL, no device row (direct query) | `err=null, affectedRows=0` → model **would report code 1** | — ✘ (latent) |
| U4 | **Driver** token on `/customer/update_device` | code 1 | **driver's push `device_token` overwritten** ✘ |
| U5 | `device_type="android"`, `os_version="17.4.1-beta"` | code 1 | stored `"a"` and `"17.4.1-b"` (silent non-strict truncation: `char(1)`, `varchar(8)`) ⚠ |

Findings:
- **Empty update parameters:** impossible: the validator requires non-blank `device_type` and `device_token` (trimmed), so `SET` always has ≥2 columns. ✔
- **SQL errors:** correctly reported as code 0 (REC-FIX-001 fix holds). ✔
- **Identical values:** correctly succeed. **`affectedRows` is the right signal, `changedRows` is not**: the `mysql` driver enables `CLIENT_FOUND_ROWS` by default (not overridden in `config/database.js`), so `affectedRows` = matched rows; `changedRows` = 0 for an idempotent re-registration (apps resend the same FCM token on launch) and must not be treated as failure.
- **Missing device record:** unreachable for an authenticated customer, but the code does not check `affectedRows`, so it would return success.
- **Scope:** `WHERE user_id = ?` has **no `user_type` filter**, unlike `logout`/`update_user_device` in the same model. Because `tbl_user.id` is shared by both roles, this is not cross-*account*, but it is a cross-*role* write via the customer API (KI-SEC-001 class; pre-existing, not introduced by REC-FIX-001).
- **Truncation (U5):** pre-existing. Not proposed for change without the mobile contract's allowed `device_type` values.

**Proposed minimal correction (not implemented)**:

```js
con.query("UPDATE tbl_user_device SET ? WHERE user_type = 'Customer' AND user_id = ?", [params, req.user_id],
    function (err, result) {
        // affectedRows = matched rows (CLIENT_FOUND_ROWS default); an identical
        // update still matches 1 row and is a success. Do not use changedRows.
        if (err || !result || result.affectedRows === 0) {
            return callback(null, t('text_user_err'), 0);
        }
        callback(true, t('device_updated_success'), 1);
    });
```

**Decision for the technical lead:** the `user_type = 'Customer'` predicate turns U4 into code 0. Recommended, because it matches `logout` in the same module and only affects driver tokens misusing the customer API. If preferred, apply only the `affectedRows` check now and defer the role predicate to the KI-SEC-001 remediation.

### 11.3 REC-REV-001 — shared mutable `globals.login_user_id` — **CROSS-ACCOUNT WRITE REPRODUCED**

**Consumers:** `globals.login_user_id` is written at [common.js:165](../../../config/common.js#L165) (every authenticated request, any module), [customer_model.js:238](../../../modules/v1/Customer/customer_model.js#L238), [:284](../../../modules/v1/Customer/customer_model.js#L284), [driver_model.js:512](../../../modules/v1/Driver/driver_model.js#L512), [:547](../../../modules/v1/Driver/driver_model.js#L547), and initialised from `LOGIN_USER_ID` ([constants.js:20](../../../config/constants.js#L20)). It is **read in exactly one place**: [driver_model.js:600](../../../modules/v1/Driver/driver_model.js#L600). `globals.login_user` is written ([common.js:166](../../../config/common.js#L166)) and **never read**. No other authentication identity is held in shared state; handlers use per-request `req.user_id`.

**Async boundaries in driver `login`** ([driver_model.js:533-611](../../../modules/v1/Driver/driver_model.js#L533-L611)):
1. `SELECT id, name …` → 2. `add_device_info` (SELECT token, UPDATE device, 2–3 Redis awaits) → **3. `globals.login_user_id = result[0].id`** → 4. `Driver.details` (1 query + 7 parallel queries) → 5. response callback → **6. `Driver.update_driver(globals.login_user_id, {last_login, login:'Online'})`**. Any request that passes `validate_token` (or any customer/driver signup/login) between 3 and 6 overwrites the global. `update_driver` ([driver_model.js:3380](../../../modules/v1/Driver/driver_model.js#L3380)) has **no `user_type` filter**, so the victim may be a customer.

**Reproduction** (synthetic driver D1 logs in by phone; meanwhile a victim makes 30 read-only `/customer/details` calls, which are SELECT-only and do not write `login`/`last_login`). Before each trial D1, D2 and B are reset to `login=Offline`, `last_login=2000-01-01`:

| Run | Trials | Victim written (`Online` + new `last_login`) | D1's own update lost |
| --- | --- | --- | --- |
| Control: D1 login, no other traffic | 5 | **0/5** | 0/5 |
| Race, victim = customer B | 10 | **7/10** | 7/10 |
| Race, victim = driver D2 | 10 | **7/10** | 7/10 |

In each affected trial, the write landed on the victim **instead of** D1 (D1 stayed `Offline/old`). The login response was code 14 in every trial; the write happens after the response, so the client sees nothing wrong.

**Impact:** `tbl_user.login = 'Online'` is a dispatch filter ([customer_model.js:468](../../../modules/v1/Customer/customer_model.js#L468), [:1417](../../../modules/v1/Customer/customer_model.js#L1417)). A logging-in driver can be left `Offline` (not dispatchable), and another account (a customer, or a logged-out driver) is marked `Online` with a false `last_login`. Dispatch to a wrongly-online driver also needs `is_service`/`currently_online`/verification flags, so it was **not** tested and is inference only. The overwrite is limited to these two columns; no token or credential is crossed.

**Proposed minimal correction (not implemented):** one line, use the closure-local id:

```js
Driver.update_driver(result[0].id, login_params)   // was: globals.login_user_id
```

The global writes then have no reader; removing them can wait for a later cleanup.

**Correction to §4.3:** the driver `login` query selects only `id, name` ([driver_model.js:542](../../../modules/v1/Driver/driver_model.js#L542)), so `result[0].status` and `result[0].is_verified` are always `undefined`. The `status == 'Inactive'` → code 3 and `is_verified` → code 17 branches in `login` are **dead code**, and the `details` callback's code is ignored. An `Inactive` driver therefore gets a token and a normal 1/14–19 login code, not code 3. §4.3's conclusion stands: the token is then rejected on every token-protected endpoint after REC-FIX-001. But "the app was designed to let an over-limit driver keep token access" is **not supported**: the status gate in `login` is commented out, and the code-3 branch is unreachable.

**Adjacent, untested:** `localizify.setLocale()` is also process-global per request ([server.js:72-74](../../../server.js#L72-L74)), so concurrent requests can receive messages in another request's language. Same pattern, but not identity; not reproduced.

### 11.4 Additional acceptance checks

**edit_profile email rule (KI-DEF-028)**: [route.js:652](../../../modules/v1/Customer/route.js#L652). `Validator` 1.1.4 `email` = `/^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,8}$/i`.
- Customer **signup still accepts any non-blank email** ([route.js:400](../../../modules/v1/Customer/route.js#L400), `required`). Since `edit_profile` resends the full profile, an account that signed up with a malformed email can no longer edit **any** profile field until the email is fixed.
- The regex also rejects leading/trailing whitespace (keyboard autocomplete), apostrophes, IDN addresses and TLDs longer than 8 characters.
- Legacy data impact: **0 of 101** `tbl_user` emails in the recovered dump fail the rule (counted locally; no rows extracted). The dump is a small sample; production impact is unverified.
- Recommendation: acceptable for honest clients. Before production, either apply the same rule at signup or trim before validating, and confirm the app's client-side email check with the mobile team.

**Language files**
- `en.json`, `bn.json`, `bg.json` and `tm.json` all parse. `text_customer_detail_found` occurs exactly once in each of en/bn/bg. It resolves through localizify for `en` ("Customer details found") and `bn`.
- **`bg.json` is never loaded:** [server.js:68](../../../server.js#L68) registers only `en`, `bn`, `tm`, and `accept-language: bg` falls back to `en`. The `bg` edit has no effect at runtime (harmless).
- **`tm.json`** lacks the new key and also `customer_logout`, `device_updated_success`, `text_user_err` and `customer_location_updated_fails`, so all REC-B03 customer messages return raw keys under `tm`. Pre-existing.
- The bn and bg Bangla wordings differ slightly (cosmetic).

**REC-B03 SQL fixtures** (`testing/fixtures/rec-b03_fixtures.sql`, `…_cleanup.sql`)
- Synthetic-only: ✔. The 3 identities use `+880 10xx` (unassigned) numbers and reserved `example.test` emails, with no real data.
- Collision safety: ✔. Each insert is guarded by `NOT EXISTS (email OR country_code+phone)`, so a real holder of the phone blocks the insert instead of being reused, and the trailing count (by email) shows 0.
- Cleanup scope: ✔ narrow. Users are deleted only by the 2 exact emails + `user_type='Customer'`, devices only via a join to those users, and OTP only by exact `(+880, 1099000001, 'customer')`. Minor point: the OTP delete does not prove ownership (negligible given the unassigned number).
- Gaps: (a) cleanup does not cover accounts the **Postman collection** creates (`recovery+<stamp>@example.test`, `10<stamp>` phones). The dev DB currently holds **39 such synthetic users**, some from older runs with 17xx/19xx-prefixed phones (assigned operator ranges; no SMS can leave the isolated network). (b) Nothing prevents loading the static-OTP fixture outside local dev except the header comment. Recommend a separate, explicit collection-cleanup script.

**Preservation:** commits `41a15ec`, `691bb8d`, `0408e95`, `08e13ed` untouched; working tree unchanged except this untracked report (still uncommitted); `.postman/`, `postman/` untouched.

### 11.5 Summary for decision

| ID | Verdict | Proposed fix | Needs decision |
| --- | --- | --- | --- |
| REC-REV-005 | Confirmed: failed revoke reports success, token stays valid; Offline/revoke inconsistent | Check `err`/`affectedRows`; revoke then Offline (§11.1) | Approve |
| REC-REV-006 | Error path OK; latent `affectedRows=0` success; cross-role write; silent truncation | `affectedRows` check (+ optional `user_type`) (§11.2) | Include `user_type='Customer'`? |
| REC-REV-001 | **Reproduced** cross-account `login`/`last_login` write (14/20 trials, 0/5 control) | `update_driver(result[0].id, …)` (§11.3) | Approve; schedule before driver traffic |
| Email rule | Correct for honest clients; signup/edit mismatch | Align signup or trim | Mobile-team confirmation |
| Languages | en/bn OK; bg inert; tm incomplete | Log tm gap | — |
| Fixtures | Synthetic, collision-safe, narrowly scoped | Add collection-account cleanup | — |
