# DigitalRide API Testing

## Development Tools

- Docker Desktop
- Postman Desktop
- MySQL Workbench

## Start the Local Environment

From the repository root:

    docker compose -f docker-compose-dev.yml up -d --build

Check the running services:

    docker compose -f docker-compose-dev.yml ps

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
| base_url | http://127.0.0.1:7071/api/v1 (not localhost, see Troubleshooting) |
| api_key | API_KEY from .env |
| encryption_key | KEY from .env |
| encryption_iv | IV from .env |

Use plaintext configuration values. The collection handles
legacy encryption automatically.

Paste only the part after `=`. For the `.env` line
`API_KEY=abc123`, set `api_key` to `abc123`, not
`API_KEY=abc123`. Do not add quotes or spaces. The collection
refuses to send a request when a value looks like a whole
`.env` line.

Do not share populated credentials or session tokens.

## Customer Authentication

The collection provides:

1. Register Customer
2. Login with Phone
3. Login with Email

Send the requests in order. With `customer_phone` and
`customer_email` empty (the default), Register Customer
generates a unique synthetic identity (phone `10XXXXXXXX`,
email `recovery+...@example.test`) and stores it in the
environment, so both login requests use the same customer.

To register another customer, clear `customer_phone` and
`customer_email` and send Register Customer again. Sending it
again without clearing them tests the duplicate case.

You can also set your own values. The email must end in
`.test`.

Expected business codes (decrypted `code` field):

| Request | Result | HTTP | code |
| --- | --- | --- | --- |
| Register | Success | 200 | `'1'` |
| Register | Email or phone already registered | 200 | `'0'` |
| Register / Login | Missing required field | 200 | `'0'` |
| Login | Success | 200 | `1` (number) |
| Login | Customer not registered | 200 | `'11'` |
| Login | Customer inactive | 200 | `'3'` |
| Any | Missing or invalid api-key | 401 | `'-1'` |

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

    docker compose -f docker-compose-dev.yml up -d --no-deps --force-recreate api

A normal container restart does not reload environment variables.

If the gateway returns HTTP 502 after API recreation:

    docker compose -f docker-compose-dev.yml restart gateway

## Troubleshooting

### HTTP 401 Unauthorized

- Confirm the correct Postman environment is selected.
- Confirm api_key holds only the value, not `API_KEY=value`.
- Confirm api_key matches the effective backend API_KEY.
- Confirm encryption_key and encryption_iv are correct.
- Recreate the API container after changing .env.
- Inspect Postman Console for script execution errors.

### "Error occured, try after some time." and nothing in Docker logs

Another process on the host is answering port 7071, usually a
native `npm start` / `npm run start:dev` left running in a
terminal. Docker publishes the gateway on `127.0.0.1:7071`
(IPv4) only; a native Node server listens on `[::]:7071`.
Postman resolves `localhost` to IPv6 `::1` first and so reaches
the native server, whose `.env` points at `DB_HOST=mysql`, a
Docker-only hostname. Every query fails and no record is
written.

Check what is listening (PowerShell):

    Get-NetTCPConnection -LocalPort 7071 -State Listen

Only `com.docker.backend` on `127.0.0.1` should be listed.
Stop any `node` listener (Ctrl+C in its terminal) and keep
`base_url` on `127.0.0.1`, not `localhost`.

### No response, or no new customer in MySQL

The pre-request script refuses to send a request that has an
empty or unresolved value, and logs the reason to the Postman
Console (View > Show Postman Console), for example
`Missing request value: phone`. Set the value in the
environment, or run Register Customer first.

Postman's generated cURL / code snippet shows the request
before scripts run: plaintext body, no `api-key` header. The
request actually sent is encrypted. Check the Postman Console
to see what was sent.

If Register returns `Sorry! ... is already registered`, that
identity exists already: clear `customer_phone` and
`customer_email` to generate a new one.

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
