begin;
-- Read the reserved order and mapped seller using only the verified Auth ID.
create function public.txv_isolated_checkout_context(p_order uuid,p_auth_user uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'accountId',a.stripe_account_id,'itemSen',r.item_sen,'shippingSen',r.shipping_sen,
  'userStatus',seller.status,'sellerStatus',s.status,
  'verificationStatus',s.verification_status,'country',a.country
 )
 from txv_sandbox_business.orders o
 join txv_sandbox_business.users buyer on buyer.id=o.user_id
 join txv_isolated_payments_private.sandbox_inventory_reservations r on r.order_id=o.id and r.buyer_id=buyer.id
 join txv_sandbox_business.seller_profiles s on s.id=r.seller_profile_id
 join txv_sandbox_business.users seller on seller.id=s.user_id
 join txv_isolated_payments_private.stripe_seller_accounts a on a.seller_profile_id=s.id and not a.livemode
 where o.id=p_order and buyer.auth_user_id=p_auth_user and buyer.status='active'
 and o.status='sandbox_reserved' and o.currency='MYR' and o.total=(r.item_sen+r.shipping_sen)::numeric/100
 and seller.status='active' and s.status='approved' and s.verification_status='verified' and a.country='MY'
 and txv_sandbox_business.partner_approved_draft(seller.id,'seller')
$$;
revoke all on function public.txv_isolated_checkout_context(uuid,uuid) from public,anon,authenticated;
grant execute on function public.txv_isolated_checkout_context(uuid,uuid) to service_role;
commit;
