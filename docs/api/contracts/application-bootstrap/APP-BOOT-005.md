# APP-BOOT-005 — Terms and Conditions

| Item | Value |
| --- | --- |
| Functional group | 00 Application Bootstrap and Shared Services |
| Recovery batch | REC-B01 |
| Method and URL | `POST {base}/api/v1/customer/terms_and_condition` |
| Authentication | Public: encrypted `api-key` header only (on the middleware's public list). No session token. |
| Source | `modules/v1/Customer/route.js:2220` → `modules/v1/Customer/customer_model.js:3678` (`terms_and_condition`), commit `73ade41` |
| Status | **BLOCKED** (updated 2026-12-08). English works where `tbl_cms_pages` row id 1 exists (technical lead's database), but that text needs company confirmation. Bangla fails everywhere: column `contents_bn` missing (migration 005 proposed, not applied) and no approved Bangla text. Postman: Desktop run by the technical lead (`4643e5c`), diagnostic corrected 2026-12-08. Mobile: not tested. |

## 1. Business purpose

Returns the company's terms and conditions page so the customer app can show it, typically before or during registration. The text is maintained by the company as a content page (CMS) in the database, so it can change without an app release.

**PROPOSED** (mobile developers to confirm): shown from a "Terms and Conditions" link on the registration screen or in settings. Only the customer app route exists; there is no driver route for this endpoint.

Controlled by row **id 1** of `tbl_cms_pages`: `title`, `contents` (English) and `contents_bn` (Bangla). The text must come from the company; the recovery team does not write it.

## 2. Request

| Part | Value |
| --- | --- |
| Headers | `Content-Type: text/plain`, `api-key: <encrypted API key>`, `Accept-Language: en` for English |
| Body | Ignored (no validation rules). Send encrypted `{}`; an empty body also works. |

```json
{}
```

**Language rule (from the code):** English is returned only when `Accept-Language` is exactly `en` or `English`. Any other value, including `bn`, `en-US` or no header, selects the Bangla content.

## 3. Business logic (from the code)

1. The middleware checks the encrypted `api-key`; the endpoint is public.
2. The route decrypts the body and runs an empty validation.
3. English: `SELECT title, CONVERT(contents USING utf8) AS contents FROM tbl_cms_pages WHERE id = 1`.
   Otherwise: `SELECT title, CONVERT(contents_bn USING utf8) AS contents FROM tbl_cms_pages WHERE id = 1`.
4. Query succeeds: code `'1'` with `data` = the row. If the row does not exist, `data` is absent but the code is still `'1'`.
5. Query fails: code `'0'`, `data: null`.
6. The messages are copied from the complaint feature: "Complain added successfully." and "Failed to insert Complain." (KI-DEF-019).

## 4. Response

`code` is a **string**.

Intended success (once content exists), shape from the code:

```json
{
    "code": "1",
    "message": "Complain added successfully.",
    "data": {
        "title": "<terms title>",
        "contents": "<terms text>"
    }
}
```

Actual responses on the local database (2026-12-07, a fresh Docker volume with no CMS rows):

| Request | HTTP | Decrypted response |
| --- | --- | --- |
| `Accept-Language: en` | 200 | `{"code":"1","message":"Complain added successfully."}`: **no `data`**, because `tbl_cms_pages` is empty |
| `Accept-Language: bn` | 200 | `{"code":"0","message":"অভিযোগ সংযোজন ব্যর্থ হয়েছে।","data":null}`: MySQL error 1054, unknown column `contents_bn` |
| No `Accept-Language` | 200 | `{"code":"0","message":"Failed to insert Complain.","data":null}`: Bangla branch, same error |
| Missing or invalid `api-key` | 401 | `{"code":"-1","message":"Invalid api-key","data":""}` |

On the technical lead's database (restored from the dump, row id 1 present), `en` returns code `'1'` with `data.title` and `data.contents` (English text, 33,614 bytes); `bn` returns code `'0'` as above.

After migration 005 (proposed, tested only on a disposable database): `bn` would return code `'1'` with `data.contents: null` (or no `data` where row id 1 is missing) until approved Bangla text is loaded. The Postman content test keeps failing in that state, by design.

## 5. Database

| Table | Columns | Operation | State (2026-12-08) |
| --- | --- | --- | --- |
| `tbl_cms_pages` | `title`, `contents`, `contents_bn` (row `id = 1`) | Read | Technical lead's database: 3 rows (ids 1 terms, 2 privacy policy, 6 about us), as in the dump. Fresh Docker volume (this computer): 0 rows. **Column `contents_bn` exists nowhere**: not in any database, the dump, the bootstrap schema or Git history. |

Columns that exist: `id`, `page_name`, `title`, `contents` (`LONGBLOB NOT NULL`), `insertdate`. Table character set `utf8mb3`.

Content blockers (KI-DEP-006): the English terms name Digital Ride Ltd and need company confirmation; privacy policy and about us hold Lorem Ipsum (not read by any backend route); there is no approved Bangla text.

## 6. External dependencies

None.

## 7. Test cases and results

Executed 2026-12-07, Docker gateway `http://127.0.0.1:7071`, commit `73ade41`.

| Case | Expected | Actual | Result |
| --- | --- | --- | --- |
| Valid, `en` | 200, `'1'`, `data.title` and `data.contents` | 200, `'1'`, no `data` | **Fail** (no content: KI-DEP-005) |
| Valid, `bn` | 200, `'1'`, Bangla content | 200, `'0'` | **Fail** (missing column: KI-DEF-018) |
| No `Accept-Language` | Document actual | 200, `'0'` (Bangla branch) | Recorded |
| Empty body / plain body, `en` | Same as valid `en` | Same | Consistent |
| Missing `api-key` | 401, `-1` | 401, `"-1"` | Pass |
| Invalid `api-key` | 401, `-1` | 401, `"-1"` | Pass |
| Database | Read-only | No row changed | Pass |

Postman: `APP-BOOT-005 — Terms and Conditions (English)`, `... (Bangla)` and two negative requests. The content tests fail until the blockers are resolved; the negative requests pass.

Technical lead's Postman Desktop run (`4643e5c`): English passed (row id 1 present), Bangla failed 2 assertions (code `'0'`; no data), negatives passed. Local Node.js stand-in run 2026-12-08: English fails (no rows), Bangla fails as above.

2026-12-08: the content assertion's failure message no longer claims that row id 1 is missing. It now reports what the response held, for example `no terms data object in the response (response code "0", message "Failed to insert Complain.", data null)`. The assertions themselves are unchanged.

## 8. Blockers and proposed minimum corrections (need approval)

| Blocker | Proposed correction | Owner |
| --- | --- | --- |
| No terms content (KI-DEP-005) | Company supplies the approved English and Bangla text; load it as `tbl_cms_pages` row id 1 through an approved seed script | Business owner, technical lead |
| `contents_bn` missing (KI-DEF-018) | **Prepared, not applied:** `database/migrations/005_add_cms_pages_contents_bn.sql` (`LONGBLOB NULL` after `contents`, guarded, no data change), the same column in `docker/mysql/bootstrap/01-recovery-schema.sql`, and `docs/LOCAL_SETUP.md`. Evidence and test: `docs/api/reports/REC-B01_CLOSURE.md`. No code change | Technical lead approval; production schema check (KI-Q-009) |
| English text not confirmed (KI-DEP-006) | Company confirms the existing English terms or supplies a replacement | Business owner |

KI-DEF-019 (complaint messages) does not block the apps if they display `data` and ignore `message`; leave it unless the technical lead decides otherwise.

## 9. Mobile integration

- Not ready. Do not integrate until the status is BACKEND_VERIFIED.
- When ready: send `Accept-Language: en` exactly for English (not `en-US`), `bn` for Bangla. Show `data.title` and `data.contents`; `contents` may contain HTML (REQUIRES_ANALYSIS once real content exists). Do not show `message`.
- Treat missing `data` as "terms unavailable".

## 10. Technical review

Not reviewed. Awaiting technical lead approval of migration 005 and the content decisions in section 8.
