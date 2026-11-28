CREATE OR REPLACE FUNCTION public.solar_import_telemetry(p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); n integer; inserted integer;
begin
 if u is null or not exists(select 1 from public.solar_settings where owner_id=u) then raise exception 'Configured account required' using errcode='42501'; end if;
 if p_rows is null or jsonb_typeof(p_rows)<>'array' then raise exception 'Expected array';end if;
 n:=jsonb_array_length(p_rows);
 if n<1 or n>500 then raise exception 'Batch must contain 1–500 rows';end if;
 if exists(select 1 from jsonb_to_recordset(p_rows) as r(recorded_at timestamptz,load_w double precision,grid_w double precision,pv_w double precision,battery_w double precision,soc_pct double precision,grid_v double precision,mppt1_w double precision,mppt2_w double precision) where recorded_at is null or not isfinite(recorded_at) or recorded_at<'2000-01-01'::timestamptz or recorded_at>now()+interval '1 minute' or soc_pct<0 or soc_pct>100 or grid_v<0 or (load_w is null and grid_w is null and pv_w is null and battery_w is null and soc_pct is null and grid_v is null and mppt1_w is null and mppt2_w is null) or exists(select 1 from unnest(array[load_w,grid_w,pv_w,battery_w,soc_pct,grid_v,mppt1_w,mppt2_w]) v where v is not null and not(v between -1000000000 and 1000000000))) then raise exception 'Invalid sensor row';end if;
 if (select count(distinct (x->>'recorded_at')::timestamptz) from jsonb_array_elements(p_rows) x)<>n then raise exception 'Duplicate timestamps in batch';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,1));
 insert into public.solar_telemetry(owner_id,recorded_at,load_w,grid_w,pv_w,battery_w,soc_pct,grid_v,mppt1_w,mppt2_w)
 select u,r.* from jsonb_to_recordset(p_rows) as r(recorded_at timestamptz,load_w double precision,grid_w double precision,pv_w double precision,battery_w double precision,soc_pct double precision,grid_v double precision,mppt1_w double precision,mppt2_w double precision)
 on conflict do nothing;
 get diagnostics inserted=row_count;
 if exists(select 1 from jsonb_to_recordset(p_rows) as r(recorded_at timestamptz,load_w double precision,grid_w double precision,pv_w double precision,battery_w double precision,soc_pct double precision,grid_v double precision,mppt1_w double precision,mppt2_w double precision) left join public.solar_telemetry t on t.owner_id=u and t.recorded_at=r.recorded_at where t.recorded_at is null or row(t.load_w,t.grid_w,t.pv_w,t.battery_w,t.soc_pct,t.grid_v,t.mppt1_w,t.mppt2_w) is distinct from row(r.load_w,r.grid_w,r.pv_w,r.battery_w,r.soc_pct,r.grid_v,r.mppt1_w,r.mppt2_w)) then raise exception 'Conflicting existing timestamp; batch rolled back';end if;
 return jsonb_build_object('accepted',n,'inserted',inserted,'existing',n-inserted);
end $function$;

REVOKE ALL ON FUNCTION public.solar_import_telemetry(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.solar_import_telemetry(jsonb) TO authenticated;
