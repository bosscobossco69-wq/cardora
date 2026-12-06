create table public.txv_production_view_guard(day_myt date not null,visitor_hash text not null check(visitor_hash ~ '^[0-9a-f]{64}$'),last_seen timestamptz not null,hits integer not null check(hits between 1 and 30),primary key(day_myt,visitor_hash));
alter table public.txv_production_view_guard enable row level security;
revoke all on public.txv_production_view_guard from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.txv_production_view_guard to service_role;
CREATE OR REPLACE FUNCTION public.txv_production_view_summary()
 RETURNS TABLE(total_views bigint, today_views bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ select coalesce(sum(views),0)::bigint,coalesce(sum(views) filter(where day_myt=(now() at time zone 'Asia/Kuala_Lumpur')::date),0)::bigint from public.txv_website_view_daily where environment='production' $function$
;
CREATE OR REPLACE FUNCTION public.txv_record_production_view(p_hash text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$ declare d date := (now() at time zone 'Asia/Kuala_Lumpur')::date; n integer; begin if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then return false; end if; perform pg_advisory_xact_lock(821671,2); if coalesce((select views from public.txv_website_view_daily where environment='production' and day_myt=d),0)>=5000 then return false; end if; delete from public.txv_production_view_guard where day_myt<d-1; insert into public.txv_production_view_guard as g(day_myt,visitor_hash,last_seen,hits) values(d,p_hash,now(),1) on conflict(day_myt,visitor_hash) do update set last_seen=now(),hits=g.hits+1 where g.last_seen<=now()-interval '60 seconds' and g.hits<30 returning hits into n; if n is null then return false; end if; insert into public.txv_website_view_daily as v(environment,day_myt,views) values('production',d,1) on conflict(environment,day_myt) do update set views=v.views+1; return true; end $function$
;
revoke all on function public.txv_record_production_view(text),public.txv_production_view_summary() from public,anon,authenticated,service_role;
grant execute on function public.txv_record_production_view(text),public.txv_production_view_summary() to service_role;