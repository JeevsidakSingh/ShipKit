-- Monthly quota reset: resets scans_this_month = 0 for all users on the 1st of each month.
-- Requires pg_cron extension (available on Supabase Pro and above).
-- To enable: Dashboard → Database → Extensions → pg_cron

CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Run at 00:00 UTC on the 1st of every month
SELECT cron.schedule(
  'monthly-quota-reset',
  '0 0 1 * *',
  $$
    UPDATE users
    SET
      scans_this_month = 0,
      quota_reset_at = date_trunc('month', NOW()) + interval '1 month'
    WHERE quota_reset_at <= NOW();
  $$
);
