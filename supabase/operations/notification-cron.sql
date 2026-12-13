-- Operator-only. Set the canonical HTTPS app origin and dispatch bearer in Vault.
select cron.schedule(
  'compound-notifications',
  '*/5 * * * *',
  $job$
  delete from private.notifications where created_at < now() - interval '90 days';
  delete from private.notification_deliveries where updated_at < now() - interval '30 days';
  delete from cron.job_run_details
    where jobid=(select jobid from cron.job where jobname='compound-notifications')
      and end_time < now() - interval '30 days';
  select net.http_post(
    url := rtrim(origin.decrypted_secret,'/') || '/api/internal/notifications/dispatch',
    headers := jsonb_build_object('Authorization','Bearer '||bearer.decrypted_secret,'Content-Type','application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 35000
  )
  from vault.decrypted_secrets origin cross join vault.decrypted_secrets bearer
  where origin.name='compound_app_origin' and bearer.name='compound_notification_dispatch_secret'
    and origin.decrypted_secret ~ '^https://[a-zA-Z0-9.-]+/?$';
  $job$
);
