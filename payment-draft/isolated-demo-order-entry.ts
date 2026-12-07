import {verifyIsolatedBuyer} from "./isolated-demo-auth.ts";
const url="https://crqqockaetgacddxkqpb.supabase.co";
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function isolatedOrderEntry(config:{projectRef:string;publicKey:string;serviceKey:string;enabled:boolean},transport:typeof fetch=fetch){
 if(config.projectRef!=="crqqockaetgacddxkqpb"||!config.publicKey||!config.serviceKey||config.publicKey===config.serviceKey)throw Error("ISOLATED_CONFIG_REQUIRED");
 return async(token:string,input:unknown)=>{
 if(config.enabled!==true)throw Error("ORDER_ENTRY_DISABLED");
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("INVALID_ORDER");
 const x=input as Record<string,unknown>;
 if(Object.keys(x).sort().join(",")!=="listingId,orderId,quantity"||!uuid(x.orderId)||!uuid(x.listingId)||typeof x.quantity!=="number"||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>2147483647)throw Error("INVALID_ORDER");
 const auth=await verifyIsolatedBuyer(token,config.publicKey,transport);
 const res=await transport(url+"/rest/v1/rpc/txv_isolated_sandbox_create_order",{method:"POST",headers:{apikey:config.serviceKey,Authorization:"Bearer "+config.serviceKey,"Content-Type":"application/json"},body:JSON.stringify({p_order:x.orderId,p_auth_user:auth,p_listing:x.listingId,p_quantity:x.quantity}),redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error("ORDER_RPC_FAILED");
 const r=await res.json();
 if(!r||r.order_id!==x.orderId||r.listing_id!==x.listingId||r.quantity!==x.quantity||!Number.isSafeInteger(r.item_sen)||r.item_sen<=0||!Number.isSafeInteger(r.shipping_sen)||r.shipping_sen<0||r.item_sen+r.shipping_sen>99999999)throw Error("INVALID_RESERVATION");
 return {orderId:x.orderId,listingId:x.listingId,quantity:x.quantity,itemSen:r.item_sen,shippingSen:r.shipping_sen};
 };
}
