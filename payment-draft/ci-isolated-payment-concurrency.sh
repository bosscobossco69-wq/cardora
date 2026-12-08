#!/usr/bin/env bash
set -euo pipefail
psql -v ON_ERROR_STOP=1 <<'SQL'
insert into auth.users(id) values
 ('f3000000-0000-4000-8000-000000000001'),
 ('f3000000-0000-4000-8000-000000000002');
insert into txv_sandbox_business.users(id,auth_user_id,status,role) values
 ('f3100000-0000-4000-8000-000000000001','f3000000-0000-4000-8000-000000000001','active','user'),
 ('f3100000-0000-4000-8000-000000000002','f3000000-0000-4000-8000-000000000002','active','user');
insert into txv_sandbox_business.seller_profiles values ('f3200000-0000-4000-8000-000000000001','f3100000-0000-4000-8000-000000000002','approved','verified');
insert into txv_sandbox_business.listings values ('f3300000-0000-4000-8000-000000000001','active','MYR',1,100);
insert into txv_sandbox_business.listing_details values ('f3300000-0000-4000-8000-000000000001','f3200000-0000-4000-8000-000000000001',7.50);
insert into txv_isolated_payments_private.stripe_seller_accounts(seller_profile_id,stripe_account_id,country)
 values ('f3200000-0000-4000-8000-000000000001','acct_ContextTest','MY');
select txv_sandbox_business.submit_partner_application_draft('f3100000-0000-4000-8000-000000000002','seller');
select txv_sandbox_business.decide_partner_application_draft('f3100000-0000-4000-8000-000000000002','seller','approved','ci_checkout');
select public.txv_isolated_sandbox_create_order('f3400000-0000-4000-8000-000000000001','f3000000-0000-4000-8000-000000000001','f3300000-0000-4000-8000-000000000001',1);
select public.txv_isolated_sandbox_checkout_bind('f3400000-0000-4000-8000-000000000001','acct_ContextTest','cs_test_SyncTest',10000,750,false);

SQL
sql="select txv_isolated_payments_private.sync_verified_payment_draft('f3400000-0000-4000-8000-000000000001','acct_ContextTest','cs_test_SyncTest','pi_SyncTest','evt_Concurrent',10750);"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
psql -v ON_ERROR_STOP=1 -Atc "$sql" > "$tmp/a" &
a=$!
psql -v ON_ERROR_STOP=1 -Atc "$sql" > "$tmp/b" &
b=$!
wait "$a"
wait "$b"
test "$(cat "$tmp/a" "$tmp/b" | sort)" = "$(printf 'already_paid\nrecorded')"
test "$(psql -Atc "select count(*) from txv_isolated_payments_private.processed_payment_events where event_id='evt_Concurrent'")" = 1
test "$(psql -Atc "select count(*) from txv_isolated_payments_private.sandbox_payment_receipts where order_id='f3400000-0000-4000-8000-000000000001'")" = 1
echo "Concurrent payment replay passed"
