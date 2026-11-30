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

docker compose up -d --build
docker compose ps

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

The recovery baseline includes both previous schema migrations:

- Migration 001: API version column corrections.
- Migration 002: tbl_user.city_id restoration.

Do not apply these migrations again to a fresh bootstrap database.

Existing MySQL volumes are not automatically migrated.

The verified fresh database contains:

- 87 base tables
- 1 view
- 1 API version record
- 1 service city
- 26 vehicle records
- No historical customers, drivers, rides or wallet records

## 6. Local services

- Node.js API
- MySQL 8.0
- Redis 7
- Nginx gateway

Only the Nginx gateway publishes a localhost port.

## 7. Useful commands

docker compose ps
docker compose logs --tail=100 api
docker compose logs --tail=100 mysql
docker compose restart api
docker compose down

Do not execute docker compose down -v against an existing
database unless intentional data deletion is approved.

## 8. Known limitations

- This is an isolated developer recovery environment.
- Customer login integration verification is pending.
- Driver and ride workflows require further verification.
- Historical vehicle pricing is not approved production pricing.
- Business settings are not included in the development seed.
- External SMS, payment, storage and push services are not configured.
- The legacy PHP encryption utility is not available through Nginx.
- Legacy authentication and dependency security issues remain.
- Public deployment and real financial operations are not approved.

## 9. Recovery scope

Restore and validate the existing application incrementally.
Do not introduce unnecessary dependency upgrades, architecture
changes or new business features during the December recovery.
