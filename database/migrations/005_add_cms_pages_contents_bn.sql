-- Migration: 005
-- Task: REC-API-002 / REC-B01 closure (APP-BOOT-005, KI-DEF-018)
-- Status: PROPOSED. Do not apply until the technical lead approves.
--
-- Purpose: restore schema compatibility for the existing customer API
-- POST /api/v1/customer/terms_and_condition. For any Accept-Language other
-- than "en" or "English" it runs (Customer/customer_model.js:3684):
--   SELECT title, CONVERT(contents_bn USING utf8) AS contents
--   FROM tbl_cms_pages WHERE id = 1
-- The column exists in neither digitalridemain.sql (MySQL 8.0.38 dump) nor
-- the bootstrap schema, so the query fails with MySQL error 1054.
--
-- Column definition: the original definition was NOT found in any available
-- source (dump, migrations, bootstrap, Git history). LONGBLOB NULL is a
-- proposed compatibility definition:
--   - LONGBLOB matches the existing English column `contents`, which the
--     same function reads with the identical CONVERT(... USING utf8).
--   - NULL because no approved Bangla text exists. Existing rows get NULL;
--     no English text is copied into the Bangla column.
-- To be confirmed against the production schema or the .NET admin panel
-- (KI-Q-009).
--
-- Safety:
--   - Adds one nullable column; changes no existing column or row.
--   - Guarded: does nothing if contents_bn already exists, so it can run on
--     any existing development database, and again without error.
--   - Fresh Docker volumes do not need it: the same column is in
--     docker/mysql/bootstrap/01-recovery-schema.sql.
--
-- Rollback (only if approved, and only while contents_bn holds no approved
-- content): ALTER TABLE tbl_cms_pages DROP COLUMN contents_bn;

SET @contents_bn_exists := (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'tbl_cms_pages'
      AND COLUMN_NAME = 'contents_bn'
);

SET @migration_005 := IF(
    @contents_bn_exists = 0,
    'ALTER TABLE tbl_cms_pages ADD COLUMN contents_bn LONGBLOB NULL AFTER contents',
    'SELECT ''tbl_cms_pages.contents_bn already exists; migration 005 skipped'' AS migration_005'
);

PREPARE migration_005_stmt FROM @migration_005;
EXECUTE migration_005_stmt;
DEALLOCATE PREPARE migration_005_stmt;
