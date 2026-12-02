update private.entitlement_catalog set label = 'Planes y documentos en PDF y TXT' where key = 'exports';
update private.entitlement_catalog set label = 'Formato de exportación retirado' where key = 'exports.tex';
update private.plan_entitlements set value = 'false'::jsonb where entitlement_key = 'exports.tex';

do $migration$
declare
  original text;
  amended text;
begin
  original := pg_get_functiondef('private.require_portal_capability(uuid,text,text)'::regprocedure);
  amended := replace(original, $before$if p_action='export_plan' then capability:=case p_format when 'tex' then 'exports.tex' else 'exports' end; end if;$before$,
    $after$if p_action='export_plan' then
      if p_format is null or p_format not in ('pdf','txt') then raise exception 'invalid_action'; end if;
      capability:='exports';
    end if;$after$);
  if amended = original then raise exception 'Unexpected document entitlement guard'; end if;
  execute amended;

  original := pg_get_functiondef('public.patient_portal(text,jsonb)'::regprocedure);
  amended := replace(original, $before$p_data->>'format' is distinct from 'pdf'$before$,
    $after$coalesce(p_data->>'format','') not in ('pdf','txt')$after$);
  if amended = original then raise exception 'Unexpected patient document format guard'; end if;
  execute amended;
end
$migration$;
