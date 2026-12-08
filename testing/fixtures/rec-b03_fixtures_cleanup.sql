-- Removes the REC-B03 development-only fixtures created by
-- testing/fixtures/rec-b03_fixtures.sql, including the device and session
-- rows that login tests create for them. LOCAL DATABASE ONLY.
-- Deletes only the exact synthetic identities below.
--
-- Apply:
--   docker exec -i digitalride_mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" digitalridemain' < testing/fixtures/rec-b03_fixtures_cleanup.sql

DELETE d FROM tbl_user_device d
  JOIN tbl_user u ON u.id = d.user_id
 WHERE u.user_type = 'Customer'
   AND u.email IN ('recovery+fixture-inactive@example.test', 'recovery+fixture-nameless@example.test');

DELETE FROM tbl_user
 WHERE user_type = 'Customer'
   AND email IN ('recovery+fixture-inactive@example.test', 'recovery+fixture-nameless@example.test');

DELETE FROM tbl_static_otp
 WHERE country_code = '+880' AND phone = '1099000001' AND user_type = 'customer';

SELECT 'tbl_static_otp' AS fixture, COUNT(*) AS rows_remaining
  FROM tbl_static_otp WHERE country_code = '+880' AND phone = '1099000001' AND user_type = 'customer'
UNION ALL
SELECT 'tbl_user fixtures', COUNT(*) FROM tbl_user
 WHERE email IN ('recovery+fixture-inactive@example.test', 'recovery+fixture-nameless@example.test');
