# CLAUDE.md

Guidance for Claude Code (and humans) working in this repository.

## What this is

Digital Ride backend: a Node.js / Express REST API for a Bangladesh
ride-hailing platform. It serves the customer app, the driver app and
parts of the admin panel (a separate .NET application shares the same
MySQL database).

Domains: rides (bike, car, CNG, micro bus, ambulance, intercity), corporate
parcel delivery, bus coach booking, driver settlement and payouts (IBBL,
bKash B2C), campaigns, ride targets and referral bonuses.

The code is legacy (2019-2022) and is being **recovered** on branch
`feature/rec-001-backend-recovery`. Scope rule: restore and validate the
existing behaviour incrementally. Do not upgrade dependencies, restructure
the architecture or add business features unless explicitly asked.

## Commands

```bash
# Full local stack (MySQL 8, Redis 7, API, Nginx gateway on 127.0.0.1:7071)
docker compose up -d --build
docker compose logs --tail=100 api
docker compose restart api

# Docker Desktop on Windows: no host bind mounts (they can arrive as empty
# directories); config and code are baked into images, so rebuild after edits
docker compose -f docker-compose-dev.yml up -d --build

# API only, against services you run yourself (needs a populated .env)
npm start          # node server.js
npm run start:dev  # nodemon
```

There is no automated test suite (`npm test` is a stub) and no linter.
Manual testing uses Postman: `testing/postman/` and `docs/API_TESTING.md`.
Local setup details: `docs/LOCAL_SETUP.md`.

Never run `docker compose down -v` on an existing database without
explicit approval: it deletes the MySQL volume.

## Layout

```
server.js                     Express app, route mounting, Redis connect, cron
config/
  common.js                   Shared helpers AND the auth middleware
                              (validate_token, encryption/decryption, push,
                              SMS, settings, referral, withdraw, ...)
  database.js                 mysql (v2) connection pool from DB_* env vars
  constants.js                globals built from .env
  redis-client.js             node-redis v4 client
  *.js (dhaka, bangladesh_map, ...)  static geo polygons
modules/v1/<Domain>/
  route.js                    express.Router: decrypt -> validate -> model -> encrypt
  *_model.js / service.js     business logic + raw SQL
helper/                       validation_failure, api_call_helper
languages/{en,bn,tm,bg}.json  localizify strings, used via t('key')
database/migrations/          numbered schema migrations (see below)
docker/mysql/bootstrap/       schema + seed run on a fresh Docker volume
testing/postman/              Postman collection and environment
```

Mounted route prefixes (server.js): `/api/v1/driver`, `/customer`,
`/parcel`, `/bus_coach`, `/referral-bonus`, `/campaign`, `/bkash-payment`,
`/redis`, `/api_document`, and the IBBL gateway at `/`.

## Request / response conventions

- `common.validate_token` runs before every module except `api_document`
  and `redis`. It requires an `api-key` header (AES-encrypted with
  `cryptlib`, key/IV from `KEY`/`IV`) and, except for the whitelisted
  method names in that function, a valid user session token.
- Request bodies are encrypted: routes start with
  `common.decryption(req.body, function(request){ ... })`.
- Responses are encrypted: `common.encryption(response_data, cb)` then
  `res.json(...)`.
- Response shape is `{ code, message, data }` with string codes:
  `'1'` success, `'0'` error, `'2'` not found / empty, `'3'` special
  states (e.g. driver deactivated), `'-1'` invalid api-key.
- Validation uses the `Validator` package (`Validator.make(request, rules)`)
  and `helper/validation_failure.js`.
- Messages are localised: `t('text_key')`; locale comes from the
  `accept-language` header.

Follow these patterns in new endpoints so the mobile apps can talk to them.

## Data access

- MySQL through the callback-style `mysql` pool: `con.query(sql, params, cb)`.
- Most SQL is built by string concatenation, and `con.query("INSERT INTO t
  SET ?", obj)` / `"UPDATE t SET ? WHERE ..."` with JS objects whose keys
  are column names. A key that is not a column makes the query fail, so a
  new object key requires a schema migration.
- When you touch a query, prefer `?` placeholders over concatenation, but
  do not rewrite untouched queries (recovery scope).
- The schema relies on MySQL **non-strict** `sql_mode`
  (`docker/mysql/custom.cnf`): many legacy columns are `NOT NULL` without
  defaults and inserts omit them. Do not enable strict mode.
- Other stores: Redis caches vehicle lists, H3 surge zones, notifications
  and promotions (`modules/v1/Caching_service`); MongoDB/mongoose stores
  driver online statistics (`Driver/driver_schema.js`); MQTT is used for
  live location (`config/common.js`).
- Cron (`server.js`) only runs when `ENABLE_SCHEDULED_JOBS=true`; keep it
  `false` locally.

## Database

### Source of truth

- `digitalridemain.sql` (repo root, **git-ignored**) is the recovered MySQL
  8.0.38 dump: 52 tables with data. It contains real customer and driver
  data. Never commit it, paste its rows, or send it to an external service.
- The dump is incomplete relative to the code. Migrations 001-004 bring it
  to the schema the code expects (87 tables).

### Migrations (`database/migrations/`)

| File | What it does |
| --- | --- |
| 001_correct_api_version_columns.sql | Renames `tbl_api_version.android_customer/android_driver` to `customer_play_store/driver_play_store` (for a production DB that already has the table). |
| 002_restore_user_city_id.sql | Adds `tbl_user.city_id`. |
| 003_create_missing_tables.sql | Creates the 35 tables the code uses that the dump lacks (parcel, campaign, city/zone fares, chat, complaints, settlement, referral bonus, ...). `CREATE TABLE IF NOT EXISTS`. |
| 004_add_missing_columns.sql | Adds missing columns and ENUM values on 13 existing tables (`tbl_ride`, `tbl_user`, `tbl_fare_with_time`, `tbl_settlement_history`, ...). Run once. |

Applying to a database restored from `digitalridemain.sql`:

```bash
mysql digitalridemain < database/migrations/002_restore_user_city_id.sql
mysql digitalridemain < database/migrations/003_create_missing_tables.sql
mysql digitalridemain < database/migrations/004_add_missing_columns.sql
```

Skip 001 there: the dump has no `tbl_api_version`, and 003 creates it with
the corrected column names.

The Docker bootstrap (`docker/mysql/bootstrap/01-recovery-schema.sql`) is
the dump's schema with 001-004 already applied, so a fresh volume needs no
migrations. **When you add a migration, also apply the same change to the
bootstrap file** and to `docs/LOCAL_SETUP.md`.

Columns commented `-- inferred` in 003 are not referenced by name in this
repo (the table is read with `SELECT *` or written by the admin panel);
verify them against production when possible.

### Naming conventions

- Tables `tbl_<name>` (a few legacy exceptions: `idtbl_vehicle_assign_to`,
  `table_fleet_issue`, `ci_sessions`). Some names keep historical
  misspellings the code depends on: `tbl_ride_target_achivement`,
  `final_detination`, `parcel_reciver_*`, `tentetive_minutes`,
  `tbl_driver_prefered_location`. Do not "fix" them in SQL alone.
- Timestamps: `insertdate` / `updatetime` in older tables, `insert_date`
  in parcel tables.
- Status flags are mostly string ENUMs (`'Active'/'Inactive'`,
  `'yes'/'no'`, `'On'/'Off'`). In non-strict mode a value missing from an
  ENUM is silently stored as `''`, so add new values to the ENUM.

### Missing stored procedures

The code calls procedures that are in neither the dump nor the bootstrap.
Their logic (settlement limits, bonus targets) is not recoverable from this
repo; do not invent it. Until they are restored, these calls fail:

| Procedure | Caller |
| --- | --- |
| `getDriverSettlementAmount(user_id, @SettlementTarget, @CurrentAdjustAmount)` | `Driver/driver_model.js` `get_settlement_details` |
| `rideTargetBonusByUserId(user_id, datetime, @id, @numberOfRideQuantity, @rideAmountValue, @promotionValue)` | `Driver/driver_model.js` `add_rate` |
| `RideTargetBonusAchivementByUserId(...)` | `Driver/driver_model.js` target history |
| `GenerateUniqueValue('tbl_promocode', 'promocode')` | `Customer/customer_model.js` promocode request |

`GetCurrentBonusByUserId` and `GetAllDriverSettlementByDriverIdAndDate`
appear only in commented-out code.

## Known defects (do not fix silently)

Report these if they block a task; fix only when asked.

- `Driver/driver_model.js:3331` runs `UPDATE tbl_driver_service_login SET ?`
  with no `WHERE`, overwriting every row's `driver_id`/`login_time`.
- `Driver/driver_model.js:4508` and `Customer/vehicle_fare_estimations.js:244`
  update `tbl_driver_commission` / `tbl_promotions` without `WHERE`
  (probably intended as a global version bump, but check).
- `Parcel/service.js` `add_parcel_business_order` (around lines 100-135)
  references an undefined `rules` object, writes the key
  `'pickup_longitude;'` from `req.req.pickup_longitude`, and inserts order
  data into `tbl_parcel_business_outlet`.
- `config/common.js` `get_notification_list` and `get_cms_page_contents`
  query columns that do not exist (`tbl_notification.user_id/user_type`,
  `tbl_cms_pages.user_type`); neither function is called.
- SQL is widely built by concatenating request values (injection risk).

## Secrets and safety

- `.env`, `pem/`, `*.p8`, and database dumps are git-ignored. Keep them so.
  `pem/` and `*.p8` were only added to `.gitignore` under REC-SEC-001. Before
  that, the APNs key `pem/AuthKey_*.p8` was tracked and pushed (from the initial
  commit onwards), so it is still in Git history. Treat that key as compromised
  until the Apple developer account owner revokes it. Do not rewrite history
  without approval.
- Use only local, non-production credentials (`.env.example`).
- External integrations (SMS, IBBL, bKash, S3, push, MQTT host) are not
  configured for local use. Do not point them at production.
