# REC-B04 Preparation — Driver Authentication Discovery

For: technical lead. Prepared 2026-12-14 under REC-FIX-002 §5. **Read-only investigation.** No driver code was changed for this report, no driver branch was activated, and no REC-B04 implementation was started. Status: uncommitted.

Evidence labels:

- **[SRC]** source-confirmed: read in this repository or in the admin backend.
- **[RUN]** runtime-confirmed on the local Docker stack.
- **[INF]** inferred from source or data, not executed.
- **[BIZ]** needs a business-owner or mobile-team decision.

Sources read: `modules/v1/Driver/{route,driver_model}.js`, `modules/v1/Customer/customer_model.js` (dispatch queries), the recovered dump (driver rows, as aggregate counts only), and the .NET admin backend `F:\digitalrideworkspace\adminpanel_digitalride` at `723cb55`, read only. **Mobile app source is not available** in the workspace.

---

## 1. Driver login query and selected fields

| # | Finding | Label |
| --- | --- | --- |
| 1.1 | `login` runs `SELECT id, name FROM tbl_user where <where>` ([driver_model.js:542](../../../modules/v1/Driver/driver_model.js#L542)). Only `id` and `name` are available to the login decision. | [SRC] |
| 1.2 | **New defect D-AUTH-01 — unreachable status and verification branches.** The `result[0].is_verified == 'Unverified' \|\| 'Pending'` → code 17 branch ([:576](../../../modules/v1/Driver/driver_model.js#L576)) and the `result[0].status == 'Inactive'` → code 3 branch ([:588](../../../modules/v1/Driver/driver_model.js#L588)) test fields that were never selected, so they are always `undefined` and can never run. `Driver.details` computes its own code 3 / 17 from `SELECT *`, but `login` names that callback `(response, err)` and ignores the code. The original status gate around the whole flow is commented out ([:545](../../../modules/v1/Driver/driver_model.js#L545), [:608](../../../modules/v1/Driver/driver_model.js#L608)). **Effect:** a driver of any `status` or `is_verified` gets a token and a code from {1, 14, 15, 16, 18, 19} (19 = licence expiry, which *is* checked through `details` data), never 3 or 17. Per REC-FIX-002 §5 the branches are **not** activated here. | [SRC]; the Inactive/Pending login itself is not runtime-tested |
| 1.3 | Runtime: a synthetic `Active`/`Verified` driver with no vehicle data logs in with code 14 "Driver vehicle details not added." plus a token and 48 data keys. Identical before and after REC-FIX-002. | [RUN] |
| 1.4 | **New defect D-AUTH-02 — email login is not role-scoped.** The phone path filters `user_type = 'Driver'`; the email path is only `( email = '<input>' )` (string-concatenated). A **customer's** email therefore matches. `add_device_info` then rewrites that customer's device row with `user_type: 'Driver'` and a new token, and the customer's `tbl_user` row is set `Online`. If a customer and a driver share an email, `result[0]` is whichever row MySQL returns first. | [SRC]; not runtime-tested |
| 1.5 | `add_device_info` (login path): if the user has no device row it calls back `(null, "Token not Found", 2)`, but the login callback takes only `token`, so login continues and returns `token: null` with a normal code. If the device `UPDATE` errors, the callback never fires and the request hangs. | [SRC] |
| 1.6 | REC-FIX-002 fixed the one `globals.login_user_id` reader in this flow (`update_driver(result[0].id, …)`). The process-global writes remain, with no reader. | [SRC][RUN] |

## 2. Driver status values

Schema (bootstrap = recovered DB): `tbl_user.status enum('Active','Inactive','Deleted','Not Approved') NOT NULL`, `is_verified enum('Pending','Verified','Unverified') NOT NULL`, `is_service enum('Off','On')`, `is_free enum('Busy','Free')`, `login enum('Offline','Online')`, `currently_online tinyint(1) default 0`; `tbl_driver_document.status enum('Unverified','Verified','Pending')`. [SRC]

Implicit defaults: both `insertData` paths omit `status` and `is_verified`. For a `NOT NULL` ENUM without a `DEFAULT`, MySQL stores the first member, so a new driver is `status = 'Active'` (runtime-confirmed in REC-REVIEW-003 §4.2) and `is_verified = 'Pending'`. [RUN] / [INF]

Recovered dump, 57 drivers (aggregate counts only): [SRC data]

| Field | Values |
| --- | --- |
| status | Active 55, Inactive 2 (`Deleted` and `Not Approved` 0) |
| is_verified | Pending 29, Verified 28 |
| status × is_verified | Active+Pending 29, Active+Verified 26, Inactive+Verified 2 |
| is_service | On 49, Off 8. So **Pending drivers with service On exist** (see 4.2) |
| tbl_driver_document.status | 36 rows, **all `Unverified`** |
| currently_online | column absent from the dump (added by migration 004) |

Writers of these fields:

| Writer | Effect | Label |
| --- | --- | --- |
| Backend `get_settlement_details` ([driver_model.js:414-430](../../../modules/v1/Driver/driver_model.js#L414-L430)) | over target → `is_service = 'Off'`, `status = 'Inactive'`, code 3 | [SRC]; dormant (missing procedure) |
| Backend `edit_driver_documents` ([driver_model.js:965-972](../../../modules/v1/Driver/driver_model.js#L965-L972)) | `is_verified = 'Pending'`, `is_service = 'Off'`; document `status = 'Pending'` | [SRC] |
| Backend `update_location` ([driver_model.js:3513](../../../modules/v1/Driver/driver_model.js#L3513)) | `currently_online = 1`. **Nothing in this backend sets it back to 0.** | [SRC]; who resets it is [INF]/[BIZ] |
| Admin `CreateDriverDocuments` (`DriverController.cs:279`, `:309`, `:335`) | sets `tbl_user.is_verified` **and** the document `status` to the admin-chosen value | [SRC admin] |
| Admin `UpdateDriver` (`DriverController.cs:671`) | forces `is_service = 'Off'` unless `IsVerified == 'Verified'` | [SRC admin] |
| Admin status toggle (`DriverController.cs:1221`) | flips `Active` ⇄ `Inactive` only | [SRC admin] |
| Admin document status toggle (`DriverDocumentController.cs:410`) | flips `Active` ⇄ `Inactive`, values **not in** `tbl_driver_document.status`'s enum; in non-strict mode they would be stored as `''` | [SRC admin]; storage effect [INF] |
| `Not Approved` / `Deleted` | written by **neither** application | [SRC] |

## 3. Document verification and approval

- Approval is an admin action: `CreateDriverDocuments` sets user and document status together. [SRC admin]
- The dump's 28 `Verified` drivers all have `Unverified` documents, so either the dump predates an admin step or a different admin path set `is_verified`. Not determinable from source. [INF] → [BIZ]/data owner.
- Backend re-verification: editing documents resets the driver to `Pending` and service `Off`. [SRC]

## 4. Settlement restrictions and availability

| # | Finding | Label |
| --- | --- | --- |
| 4.1 | `driver/details` ([route.js:967](../../../modules/v1/Driver/route.js#L967)) always calls `get_settlement_details` → `CALL getDriverSettlementAmount` (missing, KI-DEF-001). The callback does `result[0][0]` with no error check, so with the procedure missing it throws a `TypeError` inside a `mysql` callback. That probably surfaces as an uncaught exception that ends the API process (`server.js` only handles `unhandledRejection`). **Must be confirmed under controlled conditions in REC-B04 before any demo touches `driver/details`.** | [SRC]; crash is [INF] |
| 4.2 | **New defect D-AUTH-03 — `serviceonoff` verification gate is dead.** `update_service` selects `is_verified` but tests `userService[0].is_service === 'Unverified' \|\| 'Pending'` ([driver_model.js:3308](../../../modules/v1/Driver/driver_model.js#L3308)), which is never true. Any driver, Pending or Unverified included, can switch service On through the API. Consistent with the dump (49 On, 29 Pending). | [SRC]; data consistent [INF] |
| 4.3 | `serviceonoff` Off path runs `UPDATE tbl_driver_service_login SET ?` with **no `WHERE`** ([driver_model.js:3334](../../../modules/v1/Driver/driver_model.js#L3334); CLAUDE.md known defect, line shifted). Any demo that turns a driver Off overwrites every row of that table. | [SRC] |
| 4.4 | Legacy settlement design: the commented-out predecessor of `get_settlement_details` ([driver_model.js:432-455](../../../modules/v1/Driver/driver_model.js#L432-L455)) set `login = 'Offline'`, `is_service = 'Off'`, `status = 'Inactive'` **and deleted the driver's `tbl_user_device` rows**, i.e. it ended the session. This is historical evidence that an over-limit driver was meant to be logged out, which is consistent with REC-FIX-001's `status = 'Active'` token check. It **revises** the REC-REVIEW-003 §4.3 concern, but the intended current behaviour is a business decision. | [SRC] (commented code) → [BIZ] |

## 5. Dispatch eligibility (source-confirmed)

Nearby and auto-assign queries ([customer_model.js:400-468](../../../modules/v1/Customer/customer_model.js#L400-L468), [:1417](../../../modules/v1/Customer/customer_model.js#L1417)) require **all** of the following:

`user_type = 'Driver'`, `login = 'Online'`, `is_free = 'Free'`, `is_service = 'On'`, `is_verified = 'Verified'`, `status = 'Active'`, `currently_online = 1`, `tbl_driver_document.status = 'Verified'` (joined), plus `tbl_driver_details` (joined) and a vehicle match. [SRC]

So unverified drivers who switch service On (4.2) are still filtered out of dispatch. Only drivers with both an admin-verified user row and an admin-verified document row are dispatchable. **No driver in the recovered dump qualifies** (all documents `Unverified`). [INF from data]

## 6. Mobile response-code handling

Driver mobile source is not available. Backend login codes: `1` ok, `11` unknown driver, `14` no vehicle, `15` no vehicle owner, `16` no documents, `17` documents not verified (dead in login, live in `details`), `18` no bank data, `19` licence expired, `3` inactive (dead in login, live in `details` and settlement). How the app routes each code (onboarding screens, block screen) is **[BIZ]/mobile team**. `MOBILE_INTEGRATION_GUIDE.md` documents customer codes only.

## 7. Decisions needed before REC-B04 implementation

1. **[BIZ]** Should login refuse `Inactive` / `Deleted` / `Not Approved` drivers (code 3, no token), as the commented legacy gate did, or issue a token and let the middleware reject it?
2. **[BIZ]** Should login return code 17 for `Pending`/`Unverified` drivers (an onboarding screen) while still issuing a token for document upload?
3. **[BIZ]** Should an over-limit (settlement) driver be logged out (legacy §4.4) or keep access to settlement screens?
4. **[BIZ]/admin** Who resets `currently_online` to 0, and is `Not Approved` still used?
5. Technical: fix D-AUTH-02 (role-scope the email path) and D-AUTH-03 (`is_verified` gate) as part of REC-B04, with the same before/after method as REC-FIX-002.

## 8. Required REC-B04 fixtures (synthetic)

A fully-approved dispatchable driver: `status = 'Active'`, `is_verified = 'Verified'`, a `tbl_driver_document` row `Verified`, `tbl_driver_details`, vehicle and owner rows, a bank row, a licence expiry in the future, `is_service = 'Off'` at start. Add variants `Inactive`, `Pending`, `Not Approved`, and a customer/driver email collision for D-AUTH-02. Keep `ENABLE_SCHEDULED_JOBS=false` and the API on the internal network.
