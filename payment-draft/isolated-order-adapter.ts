const origin="https://crqqockaetgacddxkqpb.supabase.co";
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function isolatedOrderService(config:{projectUrl:string;serviceKey:string;anonKey:string},transport:typeof fetch=fetch){
 if(config.projectUrl!==origin||!config.serviceKey||!config.anonKey||config.serviceKey===config.anonKey)throw Error("ISOLATED_CONFIG_REQUIRED");
 return async(token:string,input:{orderId:string;listingId:string;quantity:number})=>{
  if(!token||token.length>8192||!uuid(input.orderId)||!uuid(input.listingId)||!Number.isSafeInteger(input.quantity)||input.quantity<1||input.quantity>2147483647)throw Error("INVALID_REQUEST");
  const auth=await transport(origin+"/auth/v1/user",{headers:{apikey:config.anonKey,Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!auth.ok)throw Error("AUTH_REQUIRED");
  const user=await auth.json();
  if(!uuid(user.id)||user.is_anonymous!==false||typeof user.email_confirmed_at!=="string"||!Number.isFinite(Date.parse(user.email_confirmed_at)))throw Error("AUTH_REQUIRED");
  const res=await transport(origin+"/rest/v1/rpc/txv_isolated_sandbox_create_order",{method:"POST",headers:{apikey:config.serviceKey,Authorization:"Bearer "+config.serviceKey,"Content-Type":"application/json"},body:JSON.stringify({p_order:input.orderId,p_auth_user:user.id,p_listing:input.listingId,p_quantity:input.quantity}),redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error("ORDER_CREATE_FAILED");
  const r=await res.json();
  if(r.order_id!==input.orderId||r.listing_id!==input.listingId||r.quantity!==input.quantity||!uuid(r.buyer_id)||!uuid(r.seller_profile_id)||!Number.isSafeInteger(r.item_sen)||r.item_sen<1||!Number.isSafeInteger(r.shipping_sen)||r.shipping_sen<0||r.item_sen+r.shipping_sen>99999999)throw Error("INVALID_RESERVATION");
  return {authUserId:user.id,orderId:r.order_id as string,sellerProfileId:r.seller_profile_id,itemSen:r.item_sen as number,shippingSen:r.shipping_sen as number};
 };
}
