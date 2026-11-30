-- Migration: 001
-- Task: REC-DB-002
-- Purpose: Restore API version column names expected by
-- both the legacy and current Digital Ride backend.
--
-- Existing column types, defaults and values are preserved.
-- iOS version columns remain unchanged pending verification.

ALTER TABLE tbl_api_version
    RENAME COLUMN android_customer TO customer_play_store,
    RENAME COLUMN android_driver TO driver_play_store;
