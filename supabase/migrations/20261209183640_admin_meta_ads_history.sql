begin;

create table private.meta_ads_reports (
  id uuid primary key default gen_random_uuid(),
  imported_at timestamptz not null default now(),
  fingerprint bytea not null unique,
  report jsonb not null,
  impressions numeric not null,
  clicks numeric not null,
  spent numeric not null
);
create index meta_ads_reports_newest on private.meta_ads_reports (imported_at desc, id desc);

create table private.meta_ads_dashboard (
  singleton boolean primary key default true check (singleton),
  active_report_id uuid references private.meta_ads_reports(id)
);
insert into private.meta_ads_dashboard default values;

alter table private.meta_ads_reports enable row level security;
alter table private.meta_ads_dashboard enable row level security;
revoke all on private.meta_ads_reports, private.meta_ads_dashboard from public, anon, authenticated, service_role;

create function private.admin_meta_ads_history(p_action text, p_page integer, p_report jsonb, p_report_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  page_size constant integer := 10;
  page_number integer := greatest(1, coalesce(p_page, 1));
  active_id uuid;
  normalized jsonb;
  items jsonb;
  total_impressions numeric;
  total_clicks numeric;
  total_spent numeric;
begin
  perform private.require_platform_admin();

  if p_action = 'get' then
    select report into normalized from private.meta_ads_reports where id = p_report_id;
    if not found then raise exception 'meta_ads_report_missing'; end if;
    return normalized;
  elsif p_action = 'save' then
    if jsonb_typeof(p_report) is distinct from 'object'
      or octet_length(p_report::text) > 2500000
      or coalesce(p_report->>'start', '') !~ '^\d{4}-\d{2}-\d{2}$'
      or coalesce(p_report->>'end', '') !~ '^\d{4}-\d{2}-\d{2}$'
      or (p_report->>'start')::date > (p_report->>'end')::date
      or jsonb_typeof(p_report->'attribution') is distinct from 'string'
      or length(p_report->>'attribution') > 1024
      or jsonb_typeof(p_report->'ads') is distinct from 'array'
    then raise exception 'invalid_meta_ads_report'; end if;

    if jsonb_array_length(p_report->'ads') not between 1 and 20000 or exists (
      select 1 from jsonb_array_elements(p_report->'ads') ad
      where jsonb_typeof(ad->'name') is distinct from 'string'
        or length(ad->>'name') not between 1 and 1024
        or jsonb_typeof(ad->'adSet') is distinct from 'string'
        or length(ad->>'adSet') > 1024
        or coalesce(ad->>'impressions', '') !~ '^\d{1,15}$'
        or coalesce(ad->>'linkClicks', '') !~ '^\d{1,15}$'
        or coalesce(ad->>'spent', '') !~ '^\d{1,15}(\.\d+)?$'
        or jsonb_typeof(ad->'impressions') <> 'number'
        or jsonb_typeof(ad->'linkClicks') <> 'number'
        or jsonb_typeof(ad->'spent') <> 'number'
        or not coalesce(jsonb_typeof(ad->'reach') = 'null' or
          (jsonb_typeof(ad->'reach') = 'number' and ad->>'reach' ~ '^\d{1,15}$'), false)
    ) or exists (
      select 1 from jsonb_array_elements(p_report->'ads') ad group by ad->>'adSet', ad->>'name' having count(*) > 1
    ) then raise exception 'invalid_meta_ads_rows'; end if;

    select jsonb_agg(jsonb_build_object('name', ad->'name', 'adSet', ad->'adSet',
        'impressions', ad->'impressions', 'reach', ad->'reach', 'linkClicks', ad->'linkClicks', 'spent', ad->'spent')
        order by ad->>'adSet', ad->>'name'),
      sum((ad->>'impressions')::numeric), sum((ad->>'linkClicks')::numeric), sum((ad->>'spent')::numeric)
    into items, total_impressions, total_clicks, total_spent
    from jsonb_array_elements(p_report->'ads') ad;

    normalized := jsonb_build_object('start', p_report->'start', 'end', p_report->'end',
      'attribution', p_report->'attribution', 'ads', items);
    insert into private.meta_ads_reports (fingerprint, report, impressions, clicks, spent)
      values (sha256(convert_to(normalized::text, 'UTF8')), normalized, total_impressions, total_clicks, total_spent)
      on conflict (fingerprint) do update set fingerprint = excluded.fingerprint returning id into active_id;
    update private.meta_ads_dashboard set active_report_id = active_id where singleton;
  elsif p_action = 'clear' then
    update private.meta_ads_dashboard set active_report_id = null where singleton;
  elsif p_action is distinct from 'list' then
    raise exception 'invalid_meta_ads_action';
  end if;

  return jsonb_build_object(
    'active', (select r.report from private.meta_ads_dashboard d join private.meta_ads_reports r on r.id = d.active_report_id),
    'activeId', (select active_report_id from private.meta_ads_dashboard where singleton),
    'total', (select count(*) from private.meta_ads_reports),
    'history', (select coalesce(jsonb_agg(to_jsonb(rows) order by rows."importedAt" desc, rows.id desc), '[]'::jsonb)
      from (select r.id, r.imported_at as "importedAt", r.report->>'start' as start, r.report->>'end' as "end",
          r.impressions, r.clicks, r.spent
        from private.meta_ads_reports r order by r.imported_at desc, r.id desc
        limit page_size offset (page_number::bigint - 1) * page_size) rows));
end;
$$;
revoke all on function private.admin_meta_ads_history(text, integer, jsonb, uuid) from public, anon, authenticated, service_role;
grant execute on function private.admin_meta_ads_history(text, integer, jsonb, uuid) to authenticated;

create function public.admin_meta_ads_history(p_action text default 'list', p_page integer default 1, p_report jsonb default null, p_report_id uuid default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.admin_meta_ads_history(p_action, p_page, p_report, p_report_id);
$$;
revoke all on function public.admin_meta_ads_history(text, integer, jsonb, uuid) from public, anon, authenticated, service_role;
grant execute on function public.admin_meta_ads_history(text, integer, jsonb, uuid) to authenticated;

commit;
