-- Migration: 002
-- Task: REC-DB-003
-- Purpose: Restore user city compatibility required by
-- the Customer API, Driver API and .NET admin application.
--
-- DEFAULT 0 represents an unassigned city during recovery.
-- Historical textual city information is preserved.
-- Historical city mapping is deferred until verified.

ALTER TABLE tbl_user
    ADD COLUMN city_id BIGINT NOT NULL DEFAULT 0
    AFTER city;
