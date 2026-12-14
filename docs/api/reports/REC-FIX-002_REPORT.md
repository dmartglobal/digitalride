# REC-FIX-002 — Driver login identity, atomic customer logout, customer device scope

For: technical lead. Prepared 2026-12-14. Branch `feature/rec-001-backend-recovery`; baseline runtime `0408e95` (HEAD `08e13ed`, docs only on top).

**Status: implemented, verified locally, UNCOMMITTED.** No commit, push or deployment. REC-B04 not started. Companion report: [REC-B04_PREPARATION.md](REC-B04_PREPARATION.md) (§5 driver-authentication discovery).

---

## 1. Summary

| Correction | Defect | Result (before → after) |
| --- | --- | --- |
| A — REC-REV-001 | Driver login wrote `login`/`last_login` to whatever id `globals.login_user_id` held when the async chain finished | Wrong-account writes: customer victim **13/20 → 0/20**, driver victim **12/20 → 0/20**, concurrent driver logins both updated **12/20 → 20/20** |
| B — REC-REV-005 | Logout ignored DB errors and wrote two tables independently | Failed revoke / failed Offline / missing row / driver session: **false code 1 → code 0 with no partial state**; success path unchanged |
| C — REC-REV-006 | `update_device` not role-scoped; `affectedRows` not checked | Driver session overwriting its push token via the customer API: **code 1 + write → code 0, no write**; missing row: **false success → code 0** |

Probe harness: **12/22 → 22/22** checks. Collection (Node stand-in, **not** Postman Desktop): **69/71 before and after**, with HTTP status, `code` and code type identical for every one of the 71 requests. The 2 failures are the known content-blocked APP-BOOT-005 terms.

## 2. Source changes and justification

Complete diff statistics (`git diff --stat`, working tree vs HEAD):

```
 modules/v1/Customer/customer_model.js | 78 ++++++++++++++++++++++++++++-------
 modules/v1/Driver/driver_model.js     |  5 ++-
 2 files changed, 68 insertions(+), 15 deletions(-)
```

No other tracked file changed. New untracked documentation: this report, `REC-B04_PREPARATION.md`. Still untracked from REC-REVIEW-003: `REC-FIX-001_TECHNICAL_REVIEW.md`, preserved unchanged. Untouched: `.postman/`, `postman/`. No schema, migration, bootstrap, language or Postman change. The exact diff is in §11.

### 2.1 A — [driver_model.js:600-603](../../../modules/v1/Driver/driver_model.js#L600-L603)

`Driver.update_driver(globals.login_user_id, login_params)` → `Driver.update_driver(result[0].id, login_params)`.

**Pre-implementation verification at the callback boundary:**
- `result` is the parameter of the `SELECT id, name` callback at [:542](../../../modules/v1/Driver/driver_model.js#L542), the same row `add_device_info`, `Driver.details` and `update_service_login_query` already receive.
- The nested callbacks are `(token)` and `(response, err)`. Nothing between lines 542 and 603 declares or reassigns `result`.
- `response` is replaced with `Object.assign` copies and never aliases `result`.

So `result[0].id` is request-local and still the logging-in row when line 603 runs. Runtime-confirmed: R0–R3 in §3.3.

**Not changed (as instructed):** the other `globals.login_user_id` / `globals.login_user` writes, which now have no reader. Caveat carried to REC-B04: the email login path is not role-scoped (D-AUTH-02), so "the logging-in row" can be a customer row. The race fix does not change that.

### 2.2 B — `Customer.logout` [customer_model.js:3218-3276](../../../modules/v1/Customer/customer_model.js#L3218-L3276)

- Validates the identity: `user_id` (from `validate_token`) must be a positive integer, otherwise code 0.
- `con.getConnection` → `beginTransaction` → on the **same connection**:
  1. `UPDATE tbl_user_device SET token='', device_token='' WHERE user_type='Customer' AND user_id=?`
  2. `UPDATE tbl_user SET login='Offline' WHERE user_type='Customer' AND id=?`
  3. `commit`
- Any error, or `affectedRows === 0` at either step: `rollback` → `release` → `callback(null, t('text_user_err'), 0)`.
- Success: `release` → `callback(true, t('customer_logout'), 1)`. Same object, message and numeric code as before.
- The fire-and-forget `Customer.update_customer` call was removed from logout. The helper itself is unchanged and still used by customer login.

### 2.3 C — `Customer.update_device` [customer_model.js:3078-3091](../../../modules/v1/Customer/customer_model.js#L3078-L3091)

`WHERE user_id = ?` → `WHERE user_type = 'Customer' AND user_id = ?`; success requires `!err && affectedRows > 0`. `changedRows` is deliberately not used.

**Ownership consistency:** `user_id` comes only from `validate_token`, which resolves the token to its `tbl_user_device` row. Customer `add_device_info` deletes and re-inserts the user's device row on every login, so a customer has exactly one device row (dev DB: 0 users with more than one). The updated row is therefore the one that authenticated the request.

## 3. Before-and-after runtime evidence

**Method:** a Node harness on the host sends cryptlib-encrypted requests through the **Nginx gateway 127.0.0.1:7071** and asserts against MySQL through the app DB user. This is direct HTTP, not Postman. The "before" run used the baseline image; the "after" run used the rebuilt `api` image, verified byte-identical to the working tree (CR-normalised SHA-256 of all four runtime files). Raw logs: `fix2_before.txt` / `fix2_after.txt` in the session scratchpad.

**Identities:** 12 synthetic users per run (10 Customer, 2 Driver): `rec-fix-002+<k>@example.test`, `+880 109978xxxx` (unassigned), `is_service = 'Off'` for drivers so no service-login rows are written. Collision pre-check = 0.

**Fault injection:** temporary `BEFORE UPDATE` triggers that `SIGNAL SQLSTATE '45000'` only for one synthetic id, created as root just before the request and dropped immediately after.

### 3.1 Customer logout (REC-REV-005)

| Check | Scenario | Before (`0408e95`) | After |
| --- | --- | --- | --- |
| L1 | Successful logout | code 1 "You are logout"; token/push blank; Offline | **same** |
| L1b | Old token after logout | 401 | 401 |
| L1c | Repeat logout, dead token | 401 | 401 |
| L2 | Session-token update fails | ✘ code 1; token **kept**, account **Offline** (partial) | ✔ code 0 "Error occured, try after some time."; token kept, still Online (consistent; client told it failed) |
| L3 | Account Offline update fails | ✘ code 1; token **revoked**, account **Online** (partial) | ✔ code 0; **token not revoked (rolled back)**, push token kept, Online |
| L4 | No Customer device record (synthetic Customer whose only device row is `user_type='Driver'`) | ✘ code 1; nothing revoked; marked Offline | ✔ code 0; nothing changed |
| L5 | **Driver session** on `/customer/logout` | ✘ code 1 "You are logout"; driver token still valid | ✔ code 0; driver token, push token, `login` unchanged |
| L6 | Customer already Offline | code 1 | code 1 (matched-row semantics keep idempotent logout working) |
| L7 | 25 concurrent failing logouts (pool size 10), then a normal request | (false successes) | ✔ all code 0; next request served in 141 ms; **0 open InnoDB transactions** (no leaked connection) |
| L8 | 3 customer logouts concurrent with 2 driver logins | all succeed | all succeed; no deadlock |

### 3.2 Customer update_device (REC-REV-006)

| Check | Scenario | Before | After |
| --- | --- | --- | --- |
| U1 | `{}`, `""`, whitespace-only | code '0' validation, row unchanged | same |
| U2 | Valid update | code 1; row updated; session token kept | same |
| U3 | Identical values ×3 | 1,1,1; token still valid | 1,1,1; token still valid |
| U4 | DB update fails | code 0, row unchanged | same |
| U5 | No matching Customer device record | ✘ code 1 **and the Driver-typed row was overwritten** | ✔ code 0, row unchanged |
| U6 | **Driver session** on `/customer/update_device` | ✘ code 1; driver push token overwritten | ✔ code 0; driver push token unchanged |
| U7 | `device_type="android"`, `os_version="17.4.1-beta"` | code 1; stored `"a"`, `"17.4.1-b"` | **unchanged by design** (§7) |

### 3.3 Driver login concurrency (REC-REV-001)

Before each trial, D1, D2 and customer B are reset to `login='Offline'`, `last_login=2000-01-01`. Victim traffic is 30 read-only `/customer/details` requests (SELECT-only) spread over about 120 ms.

| Check | Scenario | Before | After |
| --- | --- | --- | --- |
| R0 | Normal D1 login | D1 Online/new `last_login`; others untouched | same |
| R1 | D1 login + concurrent **customer** requests ×20 | ✘ customer written **13/20**; D1 update lost 13/20 | ✔ **0/20**, D1 updated 20/20 |
| R2 | D1 login + concurrent **driver D2** requests ×20 | ✘ D2 written **12/20**; D1 lost 12/20 | ✔ **0/20**, D1 updated 20/20 |
| R3 | D1 + D2 log in **simultaneously** + customer traffic ×20 | ✘ both updated only 12/20; customer written 8/20 | ✔ both 20/20; customer 0/20 |

**Response compatibility:** R0 before and after: HTTP 200, `code` 14 (number), the same message, 48 `data` keys with an identical key-set hash, `data.token` present and equal to the stored token. The collection's encrypted-response tests pass unchanged (§5).

The earlier REC-REVIEW-003 §11.3 run (7/10, 7/10) is consistent with these larger before-runs.

## 4. Transaction and connection handling review

| Item | Finding |
| --- | --- |
| Storage engine | All 87 tables InnoDB (including `tbl_user` and `tbl_user_device`), so transactions are supported. |
| Server settings | `REPEATABLE-READ`, `autocommit = 1`, `innodb_lock_wait_timeout = 50`. |
| Pool | `mysql` 2.18.1 `createPool({connectionLimit: 10})` ([config/database.js](../../../config/database.js)). `getConnection`, `beginTransaction`, `commit`, `rollback` and `release` are native to this driver; no new dependency was added. |
| Prior transaction use | None in this repository: logout is the first. No shared helper exists; one was not introduced, to keep scope minimal. |
| Matched-row semantics | The driver's default flags include `CLIENT_FOUND_ROWS`, so `affectedRows` counts matched rows: identical updates (L6, U3) succeed. Runtime-confirmed (REC-REVIEW-003: identical `affectedRows = 1, changedRows = 0`). |
| Release paths | Every exit releases exactly once: after `commit`, after `rollback`, or directly on `beginTransaction` failure. `getConnection` failure has no connection to release. Verified by L7 (25 failures > pool size, then normal service) and 0 open transactions after each run. |
| Lock footprint | `tbl_user_device` has **no index on `user_id`**, so the device UPDATE scans and locks the table's rows until commit. Before, the lock ended with the statement; now it lasts until the second single-row PK update commits (milliseconds). Token **reads** in `validate_token` are consistent non-locking reads and are not blocked. No deadlock cycle is possible with the other writers: all are single-statement autocommit. L8 exercised the overlap. **Recommendation (not done: schema change not authorised):** index `tbl_user_device(user_id)`. |
| Fatal connection error | On a fatal error, `rollback` returns an error and the connection is released; the `mysql` pool discards fatally-errored connections. Not fault-injected (that would need killing a server thread). |

## 5. Postman regression (Node stand-in, NOT Postman Desktop)

The collection `testing/postman/DigitalRide.postman_collection.json` (71 requests) was run with the existing Postman-sandbox stand-in. It executes the collection's own pre-request and test scripts through the gateway, with REC-B03 fixtures loaded and then removed.

| Run | PASS | FAIL | SKIP | Failures |
| --- | --- | --- | --- | --- |
| Before (baseline image) | 69 | 2 | 0 | APP-BOOT-005 EN, APP-BOOT-005 BN (no terms content, known) |
| After (REC-FIX-002 image) | 69 | 2 | 0 | same |

The per-request outcome list and per-request HTTP / `code` / code type were **identical** (diffed). That includes CUS-SES-001 Update Device (code 1), CUS-SES-004 Logout (code 1), Details After Logout (401), and Login Again After Logout (code 1). **Postman Desktop evidence: none in this task**; Saiful's Desktop run remains pending.

## 6. Database integrity and cleanup evidence

| Check | Before run | After run |
| --- | --- | --- |
| Non-synthetic `tbl_user` + `tbl_user_device` rows (39 + 39), SHA-256 of all columns | `d6496c03` → `d6496c03` | `d6496c03` → `d6496c03` |
| New `tbl_notification` / `tbl_driver_service_login` rows | 0 / 0 | 0 / 0 |
| Synthetic users / devices removed | 12 / 12 | 12 / 12 |
| Orphan device rows | 0 | 0 |
| Triggers in schema after run | 0 | 0 |
| Open InnoDB transactions | 0 | 0 |
| Redis keys from driver logins deleted | 2 | 2 |
| Collection runs: fixtures (static OTP + 2 customers) | loaded, then 0 remaining | loaded, then 0 remaining |
| Collection runs: account created by the signup request | 1, removed (id above pre-run max, `recovery+…@example.test`, `10…` phone) | same |
| Final DB | users 39, devices 39, orphans 0, static OTP fixture 0 | same |

The MySQL volume `digitalride_api_mysql_data` was untouched. Only the `api` service was rebuilt (`--no-deps`). API logs for both runs: no SQL errors, deadlocks or unhandled exceptions. Push attempts from driver login stayed inside the `Internal=true` network: `EAI_AGAIN`, no external delivery. No SMS, payment, push or MQTT service was reachable.

## 7. Documented separately: silent column truncation (no change)

`tbl_user_device.device_type` is `char(1)` and `os_version` is `varchar(8)`. Under the required non-strict `sql_mode`, longer values are cut without error (`"android"` → `"a"`, `"17.4.1-beta"` → `"17.4.1-b"`), runtime-confirmed by U7 before and after. `device_name`/`model_name` (64) and `uuid` (64) behave the same beyond their lengths. Pending decision: confirm the mobile apps' actual `device_type` values (`A`/`I` expected) before adding an `in:` rule or widening columns. Neither is authorised here.

## 8. Remaining security and operational limitations

- **Role not enforced at the middleware (KI-SEC-001).** A driver token still reaches every `/customer/*` endpoint: `details` returns the driver's own row (code 1, runtime-observed). Only logout and update_device are now role-scoped.
- **Driver login (REC-B04):** D-AUTH-01 (dead Inactive/unverified branches), D-AUTH-02 (email path not role-scoped, SQL concatenation), D-AUTH-03 (`serviceonoff` verification gate dead), possible process crash in `driver/details` (missing procedure). See REC-B04_PREPARATION.md.
- `globals.login_user_id` / `globals.login_user` are still written per request (no reader). `localizify.setLocale` is still process-global per request: a language mix-up is possible under concurrency (not identity; untested).
- **Failed logout leaves the session valid by design (L2/L3):** the client gets code 0 and must retry. This is the atomic choice requested; the alternative (revoke anyway) was not taken.
- `update_customer`, `update_user_device` and most other model SQL still concatenate request values (KI-SEC-002 class).
- KI-SEC-003, 011, 012, 016 unchanged (public-deployment blockers).
- `tbl_user_device(user_id)` is unindexed (§4).

## 9. Proposals (not executed)

### 9.1 Email validation compatibility (deferred policy, §6 of the brief)

Problem (REC-REVIEW-003 §11.4): `signup` accepts any non-blank email, but `edit_profile` requires the `email` format. An account with a non-conforming stored email cannot save **any** profile change. The recovered dump has 0 such accounts out of 101; production is unknown.

Options, least change first:
1. **Trim-then-validate in `edit_profile` only:** trim `request.email` before `Validator.make`. This removes the keyboard trailing-space failure; the format rule stays. Smallest change, no contract change.
2. **Unchanged-email bypass:** in `edit_profile`, apply `email` format validation only when the submitted email differs from the stored one. Legacy accounts can still edit other fields, and new values must be valid. Needs one extra read.
3. **Align signup to `required|email`:** stops new bad data, but rejects some sign-ups the app currently allows. Needs mobile confirmation of the client-side rule.

Recommendation: 1 + 2 now, 3 after mobile confirmation. Before choosing, run a production count of non-conforming emails with the same regex (counts only).

### 9.2 Accumulated Postman test accounts: narrowly scoped cleanup

Current dev DB: **39 users, all `Customer`, all `@example.test`**, ids 1–55: 32 with `10…` phones and 7 from older runs with `17…`/`19…` phones. Referencing rows across all 50 user-reference columns: **only `tbl_user_device` (39)**.

Proposed procedure (not executed):
1. Dry run, saved to the report: `SELECT id, LEFT(email, 9), LEFT(phone, 2) FROM tbl_user WHERE user_type = 'Customer' AND email LIKE '%@example.test'`. Record the explicit id list. Gate: abort if any row lacks the `@example.test` domain or if any non-device table references an id (re-run the reference-count query).
2. Back up both tables (`mysqldump digitalridemain tbl_user tbl_user_device`).
3. In one transaction: `DELETE FROM tbl_user_device WHERE user_id IN (<list>)`, then `DELETE FROM tbl_user WHERE id IN (<list>) AND email LIKE '%@example.test' AND user_type = 'Customer'`. Expect 39 / 39; roll back on any other count.
4. Verify 0 orphans and unchanged counts elsewhere. Going forward: the collection runner removes the account it creates, as done in this task.

## 10. Proposed core demonstration API sequence (source-based)

Built on `API_DEPENDENCY_MAP.md` (core journey) and re-checked in source for this report. **Nothing here invents business or financial rules.** Status: **V** = backend-verified, **D** = discovered only, **B** = blocked.

| # | Step | Endpoint | Status | Source blocker / prerequisite |
| --- | --- | --- | --- | --- |
| 1 | App start | `APP-BOOT-001/002 api_version`, `APP-BOOT-003 get_service_city_list` | V | none |
| 2 | Customer register / login | `CUS-AUTH-001 otp_verification` (static-OTP fixture) → `CUS-AUTH-004 signup` or `CUS-AUTH-005 login` | V | SMS must stay unreachable; KI-SEC-011 accepted for local only |
| 3 | Customer location | `CUS-SES-003 update_location` | V | none |
| 4 | Driver login | `DRV-AUTH-005 login` | D | Needs an approved synthetic driver (REC-B04 §8). **Skip `DRV-PRO-001 details`** (missing procedure; possible crash) |
| 5 | Driver availability | `DRV-AVL-001 serviceonoff` (On only) → `DRV-LOC-001 update_location` (sets `currently_online = 1`, H3 cell) | D | **Do not call `serviceonoff` Off** (no-`WHERE` update). Verification gate is dead (D-AUTH-03), so the driver fixture must be truly Verified |
| 6 | Vehicle selection | `CUS-VEH-001 get_vehicle_list`, `CUS-NEAR-001 nearby_driver` | D | Redis vehicle cache; dispatch filter (REC-B04 §5) |
| 7 | Fare estimation | `CUS-FARE-003 fareestimation` (`get_fareestimation`) | D | Uses Google distance (external, unreachable) → **REQUIRES ANALYSIS**: offline behaviour unknown. `CUS-FARE-001/002` blocked by missing `tbl_vehicle.order_in` (KI-DEF-003). Which fare endpoint the app uses is open (KI-Q-001). Fare seed tables empty (KI-DEP-002) |
| 8 | Ride request | `CUS-BOOK-001 place_order` (`add_place_order`; client supplies `distance`, `amount`, `base_fare`, …) | D | Validated fields come from step 7. Driver notification is push/MQTT (unreachable), so delivery locally means driver polling via `DRV-REQ-001 check_ride_status` |
| 9 | Driver acceptance | `DRV-REQ-001 check_ride_status` → `DRV-REQ-002 accept_request` | D | push attempted (harmless offline) |
| 10 | Ride start | `DRV-ACT-001 arrived_request` → `DRV-ACT-002 start_request` | D | push attempted |
| 11 | Ride completion | `DRV-ACT-003 complete_request` | D | 625-line handler: computes fare and **writes wallet, referral wallet, `tbl_driver_settlement_amount`, commission** from existing legacy rules. Run with `payment_type = Cash`, synthetic accounts only, then inspect; amounts are legacy-computed and **not validated** (financial procedures missing, KI-DEF-001) |
| 12 | Payment confirmation | `CUS-BOOK-002 confirm_ride` (`payment_type`, optional `wallet`) | D | Writes wallet/settlement fields. **Exclude IBBL and bKash** (external gateways, financial) |
| 13 | History | `CUS-ACT-001 check_ride_status`, `CUS-HIST-001 ride_details`, `CUS-HIST-002 my_rides`; driver `DRV-HIST-001/002` | D | none known beyond seed data. **Skip `DRV-HIST-004 add_rate`** (missing procedure) |
| 14 | Logout | `CUS-SES-004 logout` (V, REC-FIX-002), `DRV-SES-003 logout` | V / D | none |

**Prerequisites for a first demo** (proposal, needs approval):
- (a) a synthetic seed pack: approved driver + document + details + vehicle + owner + bank; fare tables for one city and one vehicle; settings and commission rows;
- (b) a decision on the fare endpoint and on Google-distance behaviour offline;
- (c) driver-side polling instead of push;
- (d) excluding `serviceonoff` Off, `driver/details`, `DRV-HIST-004` and all payment gateways from the demo path;
- (e) treating completion amounts as legacy output, not verified financial behaviour.

Order of work: REC-B04 (steps 4–5) → seed pack → steps 6–8 analysis → 9–13.

## 11. Exact diff

```diff
diff --git a/modules/v1/Customer/customer_model.js b/modules/v1/Customer/customer_model.js
index 1f55464..c8c7762 100644
--- a/modules/v1/Customer/customer_model.js
+++ b/modules/v1/Customer/customer_model.js
@@ -3077,8 +3077,13 @@ var Customer = {
         }
         // Wait for the update and report its result, instead of answering success
         // before the write runs (KI-DEF-024). Parameterised (KI-SEC class).
-        con.query("UPDATE tbl_user_device SET ? WHERE user_id = ?", [params, req.user_id], function (err, result, fields) {
-            if (err) {
+        // Only the authenticated customer's own Customer device row is updated, so a
+        // driver session cannot change its push token through this endpoint
+        // (REC-REV-006). affectedRows counts matched rows (the mysql driver sets
+        // CLIENT_FOUND_ROWS by default): 0 means no such row. An identical update still
+        // matches 1 row and succeeds; changedRows would be 0, so it is not used.
+        con.query("UPDATE tbl_user_device SET ? WHERE user_type = 'Customer' AND user_id = ?", [params, req.user_id], function (err, result, fields) {
+            if (err || !result || result.affectedRows === 0) {
                 callback(null, t('text_user_err'), 0);
             } else {
                 callback(true, t('device_updated_success'), 1);
@@ -3210,19 +3215,64 @@ var Customer = {
     },
 
     // Logout
-    logout: function (req, callback) {
-        // Mark the user Offline (not security-critical, left fire-and-forget).
-        Customer.update_customer(req, { login: 'Offline' });
-        // Clear the session and push tokens, and only then answer, so the token
-        // is actually revoked before the client sees success (KI-DEF-027). This
-        // closes the brief window in which the old token still worked.
-        con.query(
-            "UPDATE tbl_user_device SET ? WHERE user_type = 'Customer' AND user_id = ?",
-            [{ token: '', device_token: '' }, req],
-            function (err, result, fields) {
-                callback(true, t('customer_logout'), 1);
+    // user_id is req.user_id, set by common.validate_token from the session token.
+    // Clearing the session/push tokens and marking the customer Offline run in one
+    // transaction on one pooled connection: success is returned only after both
+    // writes commit, and any failure rolls both back, so the token is never left
+    // valid behind a success response and no partial state is kept (KI-DEF-027,
+    // REC-REV-005). Both writes are limited to user_type 'Customer', so a driver
+    // session cannot log out through this endpoint.
+    logout: function (user_id, callback) {
+        const fail = function () {
+            callback(null, t('text_user_err'), 0);
+        };
+        if (!Number.isInteger(Number(user_id)) || Number(user_id) <= 0) {
+            return fail();
+        }
+        con.getConnection(function (err, connection) {
+            if (err) {
+                return fail();
             }
-        );
+            const rollback = function () {
+                connection.rollback(function () {
+                    connection.release();
+                    fail();
+                });
+            };
+            connection.beginTransaction(function (err) {
+                if (err) {
+                    connection.release();
+                    return fail();
+                }
+                // affectedRows counts matched rows (the mysql driver sets CLIENT_FOUND_ROWS
+                // by default), so 0 means there is no such Customer row.
+                connection.query(
+                    "UPDATE tbl_user_device SET ? WHERE user_type = 'Customer' AND user_id = ?",
+                    [{ token: '', device_token: '' }, user_id],
+                    function (err, result) {
+                        if (err || !result || result.affectedRows === 0) {
+                            return rollback();
+                        }
+                        connection.query(
+                            "UPDATE tbl_user SET ? WHERE user_type = 'Customer' AND id = ?",
+                            [{ login: 'Offline' }, user_id],
+                            function (err, result) {
+                                if (err || !result || result.affectedRows === 0) {
+                                    return rollback();
+                                }
+                                connection.commit(function (err) {
+                                    if (err) {
+                                        return rollback();
+                                    }
+                                    connection.release();
+                                    callback(true, t('customer_logout'), 1);
+                                });
+                            }
+                        );
+                    }
+                );
+            });
+        });
     },
 
     /*
diff --git a/modules/v1/Driver/driver_model.js b/modules/v1/Driver/driver_model.js
index 2092ced..cb6c950 100644
--- a/modules/v1/Driver/driver_model.js
+++ b/modules/v1/Driver/driver_model.js
@@ -597,7 +597,10 @@ var Driver = {
                                         last_login: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                         login: "Online"
                                     };
-                                    Driver.update_driver(globals.login_user_id,login_params)
+                                    // Use this request's driver id, not the process-wide
+                                    // globals.login_user_id, which concurrent requests overwrite
+                                    // during the awaits above (REC-REV-001, REC-FIX-002).
+                                    Driver.update_driver(result[0].id,login_params)
                                     //callback(response);
                                 }
                             });
```
