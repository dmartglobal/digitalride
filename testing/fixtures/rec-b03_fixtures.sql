-- REC-B03 development-only test fixtures. LOCAL DATABASE ONLY.
--
-- Creates synthetic records for:
--   1. CUS-AUTH-001 static OTP path   (tbl_static_otp, user_type customer)
--   2. CUS-AUTH-005 inactive login    (tbl_user status Inactive)
--   3. CUS-AUTH-005 login, empty name (tbl_user name '')
--
-- All identities are synthetic: +880 10xx numbers are not assigned to any
-- Bangladeshi mobile operator, and emails use the reserved .test domain.
-- No real customer or employee data is used.
--
-- SAFETY: if the static OTP row is missing, /customer/otp_verification falls
-- through to common.send_sms, which posts to the production SMS providers.
-- Run the OTP request only against an API that cannot reach the internet
-- (the Docker stack: the api container is on an internal network). See
-- docs/API_TESTING.md, "Static OTP fixture".
--
-- Idempotent: each insert is skipped when the record already exists.
-- Remove with testing/fixtures/rec-b03_fixtures_cleanup.sql.
--
-- Apply:
--   docker exec -i digitalride_mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" digitalridemain' < testing/fixtures/rec-b03_fixtures.sql

INSERT INTO tbl_static_otp (country_code, phone, user_type, otp)
SELECT '+880', '1099000001', 'customer', '1234'
WHERE NOT EXISTS (SELECT 1 FROM tbl_static_otp
                  WHERE country_code = '+880' AND phone = '1099000001' AND user_type = 'customer');

INSERT INTO tbl_user (user_type, name, email, country_code, phone, status, login, is_verified)
SELECT 'Customer', 'Recovery Fixture Inactive', 'recovery+fixture-inactive@example.test', '+880', '1099000011',
       'Inactive', 'Offline', 'Verified'
WHERE NOT EXISTS (SELECT 1 FROM tbl_user
                  WHERE email = 'recovery+fixture-inactive@example.test' OR (country_code = '+880' AND phone = '1099000011'));

INSERT INTO tbl_user (user_type, name, email, country_code, phone, status, login, is_verified)
SELECT 'Customer', '', 'recovery+fixture-nameless@example.test', '+880', '1099000012',
       'Active', 'Offline', 'Verified'
WHERE NOT EXISTS (SELECT 1 FROM tbl_user
                  WHERE email = 'recovery+fixture-nameless@example.test' OR (country_code = '+880' AND phone = '1099000012'));

SELECT 'tbl_static_otp' AS fixture, COUNT(*) AS rows_present
  FROM tbl_static_otp WHERE country_code = '+880' AND phone = '1099000001' AND user_type = 'customer'
UNION ALL
SELECT 'tbl_user inactive', COUNT(*) FROM tbl_user WHERE email = 'recovery+fixture-inactive@example.test'
UNION ALL
SELECT 'tbl_user nameless', COUNT(*) FROM tbl_user WHERE email = 'recovery+fixture-nameless@example.test';
