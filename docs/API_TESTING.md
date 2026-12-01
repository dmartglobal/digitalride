# DigitalRide API Testing

## Development Tools

- Docker Desktop
- Postman Desktop
- MySQL Workbench

## Start the Local Environment

From the repository root:

    docker compose up -d --build

Check the running services:

    docker compose ps

## MySQL Workbench

Create a Standard TCP/IP connection:

| Setting | Value |
| --- | --- |
| Connection Name | DigitalRide Local |
| Hostname | 127.0.0.1 |
| Port | 3307 |
| Username | digitalride |
| Password | MYSQL_PASSWORD from local .env |
| Default Schema | digitalridemain |

MySQL is published on localhost only.

The API continues to use mysql:3306 internally.

## Postman Setup

Create a private workspace named DigitalRide Engineering.

Import the following repository files:

- testing/postman/DigitalRide.postman_collection.json
- testing/postman/Local.postman_environment.json

Select the DigitalRide - Local environment.

Configure the following local environment values:

| Postman Variable | Source |
| --- | --- |
| base_url | http://localhost:7071/api/v1 |
| api_key | API_KEY from .env |
| encryption_key | KEY from .env |
| encryption_iv | IV from .env |

Use plaintext configuration values. The collection handles
legacy encryption automatically.

Do not share populated credentials or session tokens.

## Customer Authentication

The collection provides:

1. Register Customer
2. Login with Phone
3. Login with Email

Configure a dedicated synthetic customer email and phone
number before sending requests.

Use the same customer identity for registration and login.

The collection automatically handles:

- Legacy AES-256-CBC request encryption
- Encrypted API key headers
- Response decryption
- HTTP and business response assertions
- Customer ID and session token extraction

Keep Content-Type as text/plain.

Use the Visualize response view to inspect decrypted responses.

## Environment Configuration Changes

After changing API_KEY, KEY, IV or other API environment
variables in .env, recreate the API container:

    docker compose up -d --no-deps --force-recreate api

A normal container restart does not reload environment variables.

If the gateway returns HTTP 502 after API recreation:

    docker compose restart gateway

## Troubleshooting

### HTTP 401 Unauthorized

- Confirm the correct Postman environment is selected.
- Confirm api_key matches the effective backend API_KEY.
- Confirm encryption_key and encryption_iv are correct.
- Recreate the API container after changing .env.
- Inspect Postman Console for script execution errors.

### CryptoJS

The collection uses the built-in Postman crypto-js module
for compatibility with the tested desktop application.

### Security

This collection is intended for local legacy recovery only.

Use synthetic customer accounts.

Never commit populated credentials, environment secrets,
session tokens or real customer information.

Successful local API testing does not constitute production
security approval.

Swagger/OpenAPI integration is deferred.
