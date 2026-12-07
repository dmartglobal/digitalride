# DigitalRide Mobile Integration Guide

For: customer app and driver app developers. Prepared 2026-12-07 against backend commit `15256c1`.

The backend is being recovered batch by batch. Integrate an API only after the technical lead releases its batch as MOBILE_READY; until then its behaviour may still change. The request and response protocol is the one the existing apps already use and will not change.

## 1. Development environment

| Item | Value |
| --- | --- |
| Backend | Local Docker stack (`docker-compose-dev.yml`), run on a developer computer |
| Base URL on that computer | `http://127.0.0.1:7071/api/v1` |
| Branch | `feature/rec-001-backend-recovery` |
| Test tool | Postman collection in `testing/postman/` (see `docs/API_TESTING.md`) |
| Data | Synthetic test accounts only |

The local stack is isolated: the API cannot reach the internet. SMS, push notifications, MQTT live location, Google distance, S3 and payment gateways do not work locally. Each released batch states which of these it depends on and how they behave.

## 2. Reaching the local backend from an app

`127.0.0.1` means "this device". It reaches the backend only from the computer running Docker. The gateway listens on `127.0.0.1:7071` only, by design, so it is not reachable from the network.

| Where the app runs | How to reach the backend | Status |
| --- | --- | --- |
| iOS Simulator on the Docker computer (Mac) | `http://127.0.0.1:7071/api/v1` (the simulator shares the host's network) | PROPOSED, to be confirmed |
| Android Emulator on the Docker computer | `http://10.0.2.2:7071/api/v1` (the emulator's alias for the host's `127.0.0.1`) | PROPOSED, to be confirmed |
| Physical Android device over USB | `adb reverse tcp:7071 tcp:7071`, then `http://127.0.0.1:7071/api/v1` on the device. Nothing is exposed to the network | PROPOSED, needs approval |
| Physical device over Wi-Fi | Requires publishing the gateway on the computer's LAN address | NOT APPROVED. Needs technical lead approval and firewall rules |
| Public tunnel or cloud exposure | | NOT APPROVED. Do not expose the local gateway |

Local builds use plain `http`. Debug builds may need a platform exception for cleartext HTTP to these local addresses (Android network security configuration; iOS App Transport Security). Keep such exceptions out of release builds.

If the app and the backend run on different computers, agree the setup with the technical lead first.

## 3. Request and response protocol

Unchanged from the existing apps.

| Part | Value |
| --- | --- |
| Method | `POST` for almost every endpoint. A few use `GET` or `PUT`; the inventory lists the method per endpoint |
| URL | `<base>/<module>/<endpoint>`, for example `/customer/login`, `/driver/serviceonoff` |
| `Content-Type` | `text/plain` |
| `api-key` | The app API key, encrypted |
| `token` | The session token, encrypted. Required except on public endpoints |
| `Accept-Language` | `en` or `bn` |
| Body | The JSON object as a string, encrypted, sent as Base64 text |
| Response | A JSON string holding Base64 ciphertext; decrypt it to `{ "code", "message", "data" }` |

Encryption (cryptlib compatible): AES-256-CBC, PKCS7 padding, Base64 output. Key = the first 32 characters of the hex SHA-256 of `KEY`, used as UTF-8 bytes. IV = the 16-character `IV` as UTF-8 bytes. The same key and IV are used for `api-key`, `token`, request body and response.

Local builds use the local `KEY`, `IV` and `API_KEY`, which the technical lead shares privately. Never put production keys in a local build or local keys in a release build.

## 4. Authentication and sessions

| Endpoint type | Headers | Examples |
| --- | --- | --- |
| Public | `api-key` | `api_version`, `get_service_city_list`, `otp_verification`, `verification`, `signup`, `login`, `get_vehicle_list` |
| Customer session | `api-key` + customer `token` | `customer/details`, `customer/place_order` |
| Driver session | `api-key` + driver `token` | `driver/serviceonoff`, `driver/accept_request` |

- `signup` and `login` return `data.token`. Store it securely and send it encrypted in the `token` header.
- Each login or signup **replaces** the user's previous session: one user has one active device and token. Logging in on a second device signs out the first.
- HTTP 401 with code `-1` means the API key or token was rejected. Send the user to login.
- Do not rely on the backend to stop a driver token being used on customer endpoints or the reverse; it currently does not (KI-SEC-001). The app must keep customer and driver sessions separate.
- Do not send a malformed `token` header: the backend currently does not answer such requests (KI-DEF-016).

## 5. Business response codes

| `code` | Meaning | HTTP |
| --- | --- | --- |
| `1` | Success | 200 |
| `0` | Error: missing field, duplicate, or server error. Show `message` | 200 |
| `2` | Not found or empty list | 200 |
| `3` | Special state, for example account inactive | 200 |
| `11` | Login: account not registered | 200 |
| `12` | Customer login succeeded but the profile has no name | 200 |
| `14` to `19` | Driver login states, for example `17` documents not verified, `18` no bank data, `19` licence expired | 200 |
| `-1` | Invalid or missing `api-key` or `token` | 401 |

Some endpoints return `code` as a number and others as a string (customer login returns `1`, signup returns `"1"`). Always compare `String(code)`. Validation errors are HTTP 200 with code `0`, not HTTP 400.

Each endpoint's contract lists its exact codes and messages.

## 6. Release batches

APIs are released to mobile developers in the batches of `API_RECOVERY_ROADMAP.md`. A batch is released once its endpoints are BACKEND_VERIFIED and REVIEW_APPROVED.

| Batch | Customer app | Driver app | Status on 2026-12-07 |
| --- | --- | --- | --- |
| REC-B01 Bootstrap | `api_version`, `get_service_city_list`, `terms_and_condition` | `api_version`, `get_service_city_list` | Version and city list backend-verified, awaiting review; terms blocked (see `MOBILE_HANDOVER_REC-B01.md`) |
| REC-B02 Customer authentication | OTP, verification, referral check, signup, login | | Signup and login backend-verified; awaiting review |
| REC-B03 Customer profile and session | details, edit profile, device, location, logout | | Not started |
| REC-B04 Driver authentication and profile | | OTP, signup, login, profile, documents, session | Not started; `driver/details` blocked (KI-DEF-001) |
| REC-B05 Vehicle discovery | vehicle list, surge and zones | vehicle types, makes, models | Not started |
| REC-B06 Driver availability and location | | online switch, location | Not started |
| REC-B07 Fare and nearby drivers | fare estimation, nearby drivers | | Not started; fare blocked (KI-DEF-003) |
| REC-B08 Ride lifecycle | book, confirm, status, cancel, chat | check, accept, reject, arrive, start, complete, cancel, chat | Not started |
| REC-B09 History and rating | ride details, my rides, rate | ride details, my rides, rate | Not started |
| REC-B10 and later | Addresses, notifications, wallet, promotions, parcel, bus | Notifications, earnings, incentives, parcel | Not started |

Each release note will give, per endpoint: the contract, a synthetic request example, the response codes, prerequisites, and what does not work locally.

## 7. Information needed from the mobile developers

1. Access to the customer and driver app source repositories, or their current builds and versions.
2. The screen-by-screen list of API calls each app makes today. The inventory's screen mapping is PROPOSED and needs confirmation.
3. Which fare endpoint the current customer app calls: `vehicle_fareestimation`, `vehicle_fareestimation_new` or `fareestimation`.
4. How the driver app receives a new ride request: push, MQTT, polling `check_ride_status`, or a mix.
5. How each app compares `code`: as text or as a number.
6. Which devices and emulators each developer will test on (section 2).

## 8. Feedback process

Report each integration problem with:

- API ID (from `API_INVENTORY.csv`) and endpoint.
- App, app version and device or emulator.
- Date and time.
- The synthetic request body (plain JSON, before encryption).
- The decrypted response, with `token` and `device_token` removed.
- What you expected and why.

Never include API keys, encryption keys, session tokens or real customer data in a report, ticket or chat message.

## 9. Test accounts and credentials

- Use only synthetic accounts: emails ending in `.test`, phone numbers in an unallocated range (`10XXXXXXXX`).
- OTP works locally without SMS for phone numbers listed in `tbl_static_otp`: the backend returns OTP `1234` for them. The technical lead will provide approved test numbers once that seed data is approved.
- Drivers can log in only when their documents, vehicle and bank details are approved in the database. A seeded demo driver will be provided with REC-B04.
- Keep local keys out of source control: use a local, git-ignored configuration file for them.
