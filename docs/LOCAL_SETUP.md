# DigitalRide Backend — Local Development Setup

## Recovery branch

feature/rec-001-backend-recovery

## Requirements

- Git
- Docker Engine or Docker Desktop
- Docker Compose V2
- WSL2 or Linux recommended

Host installations of Node.js, MySQL and Redis are not required.

## 1. Update the existing branch

git pull --ff-only origin feature/rec-001-backend-recovery

## 2. Configure the local environment

For a new environment:

cp .env.example .env
chmod 600 .env

Configure MYSQL_PASSWORD and MYSQL_ROOT_PASSWORD with local passwords.
Keep DB_PASSWORD consistent with MYSQL_PASSWORD.

The provided encryption values are for local development only.
Never use production credentials.

Keep ENABLE_SCHEDULED_JOBS=false.

Optionally enable ENABLE_DEV_USER_LIST=true for synthetic test accounts.

Do not overwrite an existing .env without reviewing its configuration.

## 3. Build and start

Linux, macOS, WSL2:

docker compose up -d --build
docker compose ps

Docker Desktop on Windows:

docker compose -f docker-compose-dev.yml up -d --build
docker compose -f docker-compose-dev.yml ps

The Windows file uses no host bind mounts. Docker Desktop can mount host
files (notably from non-system drives such as F:) as empty directories,
which silently drops the MySQL config and stops the Nginx gateway.

MySQL config, bootstrap SQL and Nginx config are built into local images
(docker/mysql/Dockerfile, docker/nginx/Dockerfile). On Windows the API
code is too. Rebuild with --build after changing any of them; a restart
alone does not pick up changes.

## 4. API documentation

http://localhost:7071/api/v1/api_document/api_docs

Code reference:

http://localhost:7071/api/v1/api_document/code

Developer User List:

http://localhost:7071/api/v1/api_document/user_list

The User List is disabled by default.

## 5. Database initialization

Fresh MySQL volumes automatically execute:

docker/mysql/bootstrap/01-recovery-schema.sql
docker/mysql/bootstrap/02-development-seed.sql

The recovery baseline includes all schema migrations:

- Migration 001: API version column corrections.
- Migration 002: tbl_user.city_id restoration.
- Migration 003: 35 tables used by the code but absent from digitalridemain.sql.
- Migration 004: missing columns and ENUM values on existing tables.
- Migration 005 (**approved 2026-12-08; applied to the local development
  database**): `tbl_cms_pages.contents_bn` (`LONGBLOB NULL`), the Bangla
  terms column read by `customer/terms_and_condition` (KI-DEF-018). The
  column is present but empty; approved Bangla content is still needed
  (KI-DEP-005).

Do not apply these migrations again to a fresh bootstrap database.

Migration 005 is guarded: it adds the column only if it is missing, changes
no existing row, and can run more than once. Apply it to an existing volume
(for example one restored from digitalridemain.sql) with:

    docker compose -f docker-compose-dev.yml exec -T mysql sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" digitalridemain' < database/migrations/005_add_cms_pages_contents_bn.sql

A fresh volume already has the column from the bootstrap schema; running
005 there prints "migration 005 skipped".

Existing MySQL volumes are not automatically migrated. A volume created
before migrations 003/004 holds the earlier, incomplete table guesses:
recreate it (after approval, see section 7) or migrate it by hand.

The fresh database contains:

- 87 base tables
- No views
- No stored procedures (see CLAUDE.md, "Missing stored procedures")
- 1 API version record
- 1 service city
- 26 vehicle records
- No historical customers, drivers, rides or wallet records

## 6. Local services

- Node.js API
- MySQL 8.0
- Redis 7
- Nginx gateway

Published localhost ports:

- 127.0.0.1:7071 Nginx gateway (API)
- 127.0.0.1:3307 MySQL (developer access)

Inside the Docker network the API is api:7071 and the gateway is
gateway:80. When running npm start on the host instead of Docker, set
DB_HOST=127.0.0.1 and DB_PORT=3307 in .env.

## 7. Useful commands

docker compose ps
docker compose logs --tail=100 api
docker compose logs --tail=100 mysql
docker compose restart api
docker compose down

Do not execute docker compose down -v against an existing
database unless intentional data deletion is approved.

## 8. Troubleshooting

API returns "Error occured, try after some time." and logs
ER_NOT_SUPPORTED_AUTH_MODE: the database user was created while
custom.cnf was not loaded, so it uses caching_sha2_password, which the
legacy mysql driver cannot use. Check, then fix without deleting data:

docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "SELECT user, plugin FROM mysql.user; SELECT @@GLOBAL.sql_mode;"'
docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "ALTER USER '"'"'digitalride'"'"'@'"'"'%'"'"' IDENTIFIED WITH mysql_native_password BY '"'"'$MYSQL_PASSWORD'"'"';"'

sql_mode must not contain STRICT_TRANS_TABLES; if it does, custom.cnf
was not loaded: rebuild the mysql image.

Gateway stays in "Created" with "not a directory" errors: a host file
mount failed. Use docker-compose-dev.yml on Windows.

## 9. Known limitations

- This is an isolated developer recovery environment.
- Customer login integration verification is pending.
- Driver and ride workflows require further verification.
- Historical vehicle pricing is not approved production pricing.
- Business settings are not included in the development seed.
- External SMS, payment, storage and push services are not configured.
- The legacy PHP encryption utility is not available through Nginx.
- Legacy authentication and dependency security issues remain.
- Public deployment and real financial operations are not approved.

## 10. Recovery scope

Restore and validate the existing application incrementally.
Do not introduce unnecessary dependency upgrades, architecture
changes or new business features during the December recovery.
