-- Limpieza diaria del historial de pg_cron.
-- cron.job_run_details crecía sin límite (10k filas desde agosto) porque nada lo borraba.
-- Se conservan 2 días, igual que en el proyecto Acrosoft.
select cron.schedule(
  'cleanup-cron-job-details',
  '5 3 * * *',
  $$ delete from cron.job_run_details where start_time < now() - interval '2 days' $$
);
