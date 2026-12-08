begin;
create function public.txv_isolated_sandbox_seller_lookup(p_order uuid,p_auth_user uuid)
returns jsonb language sql security invoker set search_path='' as $$
 select jsonb_build_object('accountId',a.stripe_account_id,'country',a.country,'userStatus',u.status,'sellerStatus',s.status,'verificationStatus',s.verification_status)
 from txv_isolated_payments_private.sandbox_inventory_reservations r
 join txv_sandbox_business.orders o on o.id=r.order_id and o.user_id=r.buyer_id
 join txv_sandbox_business.users b on b.id=r.buyer_id
 join txv_sandbox_business.seller_profiles s on s.id=r.seller_profile_id
 join txv_sandbox_business.users u on u.id=s.user_id
 join txv_isolated_payments_private.stripe_seller_accounts a on a.seller_profile_id=s.id
 where r.order_id=p_order and b.auth_user_id=p_auth_user and b.status='active' and b.role='user'
 and o.status='sandbox_reserved' and u.status='active' and s.status='approved' and s.verification_status='verified'
 and u.id<>b.id and a.livemode=false and a.country='MY';
$$;
revoke all on function public.txv_isolated_sandbox_seller_lookup(uuid,uuid) from public,anon,authenticated;
grant execute on function public.txv_isolated_sandbox_seller_lookup(uuid,uuid) to service_role;
commit;
