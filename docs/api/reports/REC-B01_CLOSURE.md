# REC-B01 Closure — CMS Schema Compatibility Proposal and Content Blockers

For: technical lead. Prepared 2026-12-08. Baseline `4643e5c`. **Decision requested:** approve migration 005 (section 4) for application to existing development databases, and the matching bootstrap change for fresh installs.

APP-BOOT-001 to 004 are complete apart from Saiful's Postman Desktop run (see `REC-TEST-002.md`). APP-BOOT-005 stays BLOCKED until both language variants return approved content.

## 1. The defect

`POST /api/v1/customer/terms_and_condition` (APP-BOOT-005), `modules/v1/Customer/customer_model.js:3678-3693`:

```js
var language = req.headers['accept-language'];
if (language === 'English' || language === 'en') {
    query = "SELECT title, CONVERT(contents USING utf8) as contents FROM tbl_cms_pages WHERE id = 1";
} else {
    query = "SELECT title, CONVERT(contents_bn USING utf8) as contents FROM tbl_cms_pages WHERE id = 1";
}
```

Every request that is not exactly `en` or `English` (including `bn`, `en-US` and no header) reads `contents_bn`. The column does not exist: MySQL error 1054, response code `'0'`, `data: null`.

Reproduced: locally 2026-12-07 and 2026-12-08; in the technical lead's Postman Desktop run on `4643e5c` (2 failed assertions, Bangla request).

## 2. Evidence for the original column definition

| Source | Finding |
| --- | --- |
| Application source | Only `customer_model.js:3684` names `contents_bn`. It reads it exactly like `contents` (`CONVERT(... USING utf8)`), in the same query shape |
| `digitalridemain.sql` (MySQL 8.0.38 dump) | `tbl_cms_pages`: `id bigint`, `page_name text`, `title text`, `contents longblob NOT NULL`, `insertdate timestamp`; `utf8mb3`; `AUTO_INCREMENT=7`. No `contents_bn`. Rows 1 (`terms_and_conditions`), 2 (`privacypolicy`), 6 (`aboutus`) |
| Migrations 001-004 | No reference |
| Bootstrap schema | Same definition as the dump, no `contents_bn` |
| Git history (all branches, `git log -S contents_bn`) | Only in the source since the initial commit; never in any schema file |
| Other code | `common.get_cms_page_contents` (unused) reads `tbl_cms_pages` with a `user_type` column that also does not exist (CLAUDE.md known defect) |
| Admin panel | Not available in this repository; its CMS editor probably writes the column (KI-Q-009) |

**Conclusion: the original definition cannot be established from the available evidence.** The dump was taken from a database that never had the column, or the column was added after the dump. The definition below is a proposed compatibility definition, for approval.

## 3. Proposed definition and justification

```sql
ALTER TABLE tbl_cms_pages ADD COLUMN contents_bn LONGBLOB NULL AFTER contents;
```

| Choice | Reason |
| --- | --- |
| `LONGBLOB` | Same type as `contents`, which the same function reads the same way. Bangla UTF-8 (3 bytes per character) survives `CONVERT(... USING utf8)` because Bangla is within utf8mb3 (tested, section 5) |
| `NULL` | No approved Bangla text exists. `NOT NULL` without a value would store an empty string on existing rows in non-strict mode, which looks like content. NULL keeps "no Bangla text" explicit |
| `AFTER contents` | Keeps the English and Bangla columns together; no effect on the code, which names columns |
| No default, no data | English text is not copied into the Bangla column (instruction 5.3) |

Alternative considered: `LONGTEXT CHARACTER SET utf8mb4 NULL`. It would also work with the existing query, but it breaks symmetry with `contents`, and the admin panel may write bytes the same way for both columns. Rejected unless the admin panel shows otherwise.

## 4. Prepared changes (not applied)

| File | Change |
| --- | --- |
| `database/migrations/005_add_cms_pages_contents_bn.sql` | New. Checks `information_schema.COLUMNS`; adds the column only if missing, otherwise prints "migration 005 skipped". One prepared statement, no data change. Header documents purpose, evidence, safety and rollback |
| `docker/mysql/bootstrap/01-recovery-schema.sql` | `contents_bn longblob NULL` added to `CREATE TABLE tbl_cms_pages`, so a fresh volume matches a migrated one. Takes effect only when the MySQL image is rebuilt and a **new** volume created |
| `docs/LOCAL_SETUP.md` | Migration 005 listed as proposed, with the command to apply it to an existing volume after approval |

Nothing has been executed against the local `digitalridemain` database or any shared database.

### Effect after approval

| Request | Today | After migration 005, before Bangla text | After approved Bangla text is loaded |
| --- | --- | --- | --- |
| `en` (row id 1 present) | `'1'` with English | Unchanged | Unchanged |
| `bn` / other | `'0'`, `data: null` | `'1'`, `data: {title, contents: null}` | `'1'`, Bangla content |
| Postman Bangla content test | Fails | Still fails (contents null): APP-BOOT-005 stays BLOCKED | Passes |

| Aspect | Impact |
| --- | --- |
| Existing behaviour | Only the Bangla branch changes, from an error to `'1'` with null contents |
| Mobile contract | Response shape unchanged. Apps that show `data.contents` must treat `null` as "terms unavailable" (already in the contract's mobile notes) |
| Database | One nullable column. Existing rows and the English text unchanged (tested) |
| Security | None |
| Code | None |

## 5. Test on a disposable database

2026-12-08, `mysql:8.0` container with `--network none` and no volume, removed afterwards. `tbl_cms_pages` created from the **dump's** definition, filled with three synthetic rows (ids 1, 2, 6; 36,000-byte English placeholder; no company text). `sql_mode=''` as in the project.

| Step | Result |
| --- | --- |
| Bangla query before | `ERROR 1054 Unknown column 'contents_bn'` (reproduces the defect) |
| Migration, first run | Column added |
| Migration, second run | "migration 005 skipped" (idempotent) |
| Migration on an empty table | Column added |
| Existing rows | Ids, page names, byte lengths, MD5 of `contents` and `insertdate` identical before and after |
| `contents_bn` on existing rows | NULL on all 3 |
| English query | Unchanged |
| Bangla query after | Returns the title with `contents` NULL |
| Bangla text round trip through `CONVERT(... USING utf8)` | Identical (synthetic word, inside a rolled-back transaction) |
| Fresh bootstrap table vs migrated dump table | Identical column list, types, nullability, defaults and order |
| Migration on a fresh bootstrap table | Skipped |

## 6. Content blockers (KI-DEP-005, KI-DEP-006)

No legal or company text has been written, generated or copied by the recovery team.

| Blocker | State | Needed from |
| --- | --- | --- |
| Approved Bangla terms and conditions | None exists anywhere | Company |
| Existing English terms (row id 1, 33,614 bytes in the technical lead's database) | Names Digital Ride Ltd; currency and validity unknown | Company confirmation |
| Privacy Policy (row id 2) | Lorem Ipsum placeholder | Company |
| About Us (row id 6) | Lorem Ipsum placeholder | Company |
| Fresh Docker volumes | No CMS rows at all (bootstrap carries schema only) | Decision: load approved CMS rows through an approved seed script, or keep CMS data out of the development seed |

Privacy Policy and About Us are not read by any backend route; they block the platform's public content (admin panel or website), not an API.

## 7. Decisions requested

1. Approve migration 005 as `LONGBLOB NULL AFTER contents`, or give the production definition if the admin panel or a production schema shows it.
2. Approve applying it to existing development databases (technical lead's and Saiful's), and the bootstrap change for fresh installs.
3. Who supplies the Bangla terms and confirms the English terms; how approved CMS text reaches development databases.
4. Whether KI-DEF-019 (complaint messages on the terms endpoint) stays as is (recommended: yes; apps should not show `message`).
