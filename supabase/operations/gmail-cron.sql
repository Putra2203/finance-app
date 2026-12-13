-- Operator-only. Enable Cron, pg_net and Vault first. Set the two named Vault secrets
-- in the dashboard. Review the canonical production origin before scheduling.
select cron.schedule(
  'compound-gmail',
  '*/5 * * * *',
  $job$
  delete from private.sync_runs where finished_at is not null and started_at < now() - interval '30 days';
  delete from private.gmail_oauth_state where expires_at <= now();
  delete from cron.job_run_details
    where jobid = (select jobid from cron.job where jobname = 'compound-gmail')
      and end_time < now() - interval '30 days';
  select net.http_post(
    url := rtrim(origin.decrypted_secret, '/') || '/api/internal/gmail/sync',
    headers := jsonb_build_object('Authorization', 'Bearer ' || bearer.decrypted_secret,
                                  'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 35000
  )
  from vault.decrypted_secrets origin cross join vault.decrypted_secrets bearer
  where origin.name = 'compound_app_origin' and bearer.name = 'compound_gmail_sync_secret'
    and origin.decrypted_secret ~ '^https://[a-zA-Z0-9.-]+/?$';
  $job$
);
