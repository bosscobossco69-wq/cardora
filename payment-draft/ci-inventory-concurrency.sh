#!/usr/bin/env bash
set -euo pipefail
psql -v ON_ERROR_STOP=1 <<'SQL'
update public.listings set inventory=1 where id='40000000-0000-4000-8000-000000000001';
insert into public.orders(id,user_id,status,total,currency) values
('50000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','sandbox_reserved',108,'MYR'),
('50000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000003','sandbox_reserved',108,'MYR');
insert into public.order_items(order_id,listing_id,quantity,unit_price) select id,'40000000-0000-4000-8000-000000000001',1,100 from public.orders where id in ('50000000-0000-4000-8000-000000000004','50000000-0000-4000-8000-000000000005');
SQL
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
psql -v ON_ERROR_STOP=1 -c "begin; set role service_role; select public.txv_sandbox_reserve_inventory('50000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1); select pg_sleep(2); commit;" >"$tmp/a" 2>&1 &
a=$!
psql -v ON_ERROR_STOP=1 -c "begin; set role service_role; select public.txv_sandbox_reserve_inventory('50000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000003','40000000-0000-4000-8000-000000000001',1); select pg_sleep(2); commit;" >"$tmp/b" 2>&1 &
b=$!
ra=0; rb=0
wait "$a" || ra=$?
wait "$b" || rb=$?
cat "$tmp/a" "$tmp/b"
if [[ "$ra" == 0 && "$rb" != 0 ]]; then grep -q LISTING_NOT_AVAILABLE "$tmp/b"
elif [[ "$rb" == 0 && "$ra" != 0 ]]; then grep -q LISTING_NOT_AVAILABLE "$tmp/a"
else exit 1; fi
psql -v ON_ERROR_STOP=1 <<'SQL'
do $$ begin
 if (select inventory from public.listings where id='40000000-0000-4000-8000-000000000001')<>0 then raise exception 'inventory incorrect'; end if;
 if (select count(*) from txv_payments_private.sandbox_inventory_reservations where order_id in ('50000000-0000-4000-8000-000000000004','50000000-0000-4000-8000-000000000005'))<>1 then raise exception 'race reservation count incorrect'; end if;
end $$;
SQL
