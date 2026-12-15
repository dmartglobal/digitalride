# DigitalRide Staging Deployment

## Status

Infrastructure preparation and local gateway validation.
External deployment is not yet authorized.

## Objective

Provide a restricted shared API environment for mobile
application recovery and integration testing.

## Target API

https://stagingapi.digitalrideglobal.com/api/v1

## Architecture

Mobile applications and Postman
  -> Host Nginx HTTPS
  -> Loopback gateway port 7071
  -> Restricted Docker Nginx gateway
  -> Legacy Express API
  -> Private MySQL and Redis

## Configuration files

- docker-compose-staging.yml
- .env.staging.example
- .env.staging.api.example
- docker/nginx/Dockerfile.staging
- docker/nginx/staging.conf

## Environment separation

Compose project: digitalride-staging

Database: digitalridemain

Volumes:
- digitalride-staging_mysql_data
- digitalride-staging_redis_data

Networks:
- digitalride-staging_backend (internal)
- digitalride-staging_ingress

MySQL, Redis and Express have no published host ports.

Only the gateway is published to the host loopback interface.

## Credential management

Actual configuration files must remain outside Git:

- /opt/digitalride/config/staging/.env
- /opt/digitalride/config/staging/api.env

Use independent staging credentials and restrictive permissions.

The MySQL root password must not be injected into the API.

The application environment contract remains provisional
pending REC-SEC-005 credential inventory.

Empty integration credentials do not guarantee that
external integration requests are disabled.

## Access policy

The gateway uses a default-deny policy.

Only explicitly listed POST endpoints are candidates
for restricted staging access.

Signup, OTP verification, driver login, driver details,
payments, Redis management and unreviewed endpoints
remain blocked.

Gateway routing acceptance does not constitute backend
authentication or business-function acceptance.

## Local validation evidence

Date: 2026-12-15

Baseline: d18feab41cf40201db58de50de9d661d45a54af5

- Docker Compose validation: PASS
- Gateway image build: PASS
- Nginx syntax validation: PASS
- Initial gateway tests: 34/35
- Corrected HEAD test: PASS
- Combined gateway acceptance: 35/35
- Expected mock upstream requests: 13
- Actual mock upstream requests: 13
- Temporary test resources: removed
- Development containers: preserved

Gateway regression test:

testing/deployment/staging_gateway_test.py

The saved regression script must be independently rerun
against the isolated mock upstream before final acceptance.

## Mandatory deployment gates

- Approved backend release commit.
- Credential inventory and environment contract accepted.
- Independent staging credentials generated securely.
- Synthetic database bootstrap verified.
- Runtime network isolation verified.
- Host Nginx HTTPS configured.
- Developer access restrictions verified.
- Host-level rate limiting configured.
- Trusted forwarding headers configured.
- Remote Postman acceptance completed.
- Mobile compatibility verified.

## Operational restrictions

Do not import historical production data.

Do not contact real SMS, payment, email, MQTT or push
notification services.

Do not modify existing DmartGlobal services.

Do not publish MySQL, Redis or Express ports.

Do not use global Docker cleanup commands.

Do not expose unreviewed endpoints.

## Known limitations

Node.js 18 is retained temporarily for legacy compatibility.

The API container health check verifies HTTP responsiveness,
not full application readiness.

Customer signup remains blocked pending REC-FIX-003A.

OTP verification remains blocked pending fixture and
integration isolation acceptance.

Driver details remains blocked pending settlement dependency
and backend security acceptance.

## Deployment authorization

Pending technical lead approval.

## Reproducible gateway acceptance

Date: 2026-12-15

Runner:
  bash testing/deployment/run_gateway_tests.sh

Prerequisites:
- Docker running.
- Python 3 and curl available.
- Local node:18-bullseye-slim image available.
- Staging gateway image built from current source.
- Local port 17071 available.
- No existing dr_gateway_test resources.

Results:
- Test environment identity guard: PASS
- Gateway regression: 35/35 PASS
- Expected upstream requests: 13
- Actual upstream requests: 13
- Runner exit code: 0
- Automatic container cleanup: PASS
- Automatic network cleanup: PASS
- Existing development containers: preserved

Additional credential protection:
- api.env excluded from Git.
- Nested api.env files excluded from Git.
- api.env exclusion rules added to Docker build context.

This acceptance covers gateway routing behavior only.
Backend authentication, runtime isolation and external
deployment authorization remain separate acceptance gates.

## REC-SEC-005 security review amendment

Date: 2026-12-15

Customer verify_referral_code is blocked pending
REC-FIX-004A SQL injection correction and acceptance.

The revised gateway policy supersedes the earlier
13-endpoint candidate allowlist.

Current candidate endpoints: 12
Gateway regression scenarios: 35
Expected mock upstream requests: 12

Customer login and profile integration remain conditional.

Only synthetic customer data is permitted.

Empty integration credentials do not disable hardcoded
external integrations. Runtime network isolation is mandatory.

Independent staging API_KEY, KEY and IV values must be
coordinated with the mobile development team.

## REC-DEPLOY-003A Release 1 amendment

Date: 2026-12-15

The gateway allowlist is reduced to the four Release 1
endpoints and supersedes the 12-endpoint candidate list:

- POST /api/v1/customer/api_version
- POST /api/v1/customer/get_service_city_list
- POST /api/v1/driver/api_version
- POST /api/v1/driver/get_service_city_list

The eight Release 2 customer endpoints (verification, login,
details, edit_profile, update_device, update_uuid,
update_location, logout) are blocked and covered by the
blocked-route tests.

Gateway regression scenarios: 37
Expected mock upstream requests: 4

The test runner accepts GATEWAY_IMAGE to test a review build;
the default remains digitalride-gateway:staging.
