-- Se elimina la mini-app Expandlogy: su registro en el Hub y los accesos.
-- (Sus tablas exp_* ya se eliminaron en 20260729190000.)
delete from project_access where project_id in (select id from projects where slug = 'expandlogy');
delete from projects where slug = 'expandlogy';
