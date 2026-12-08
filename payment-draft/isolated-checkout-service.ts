import {isolatedOrderService} from "./isolated-order-adapter.ts";
import {isolatedSellerService} from "./isolated-seller-adapter.ts";
import {isolatedSandboxCheckoutBinder,isolatedSandboxCheckoutPreflight} from "./isolated-demo-rpc-adapters.ts";
import {prepareSandboxCheckout} from "./sandbox-checkout-orchestrator.ts";
type Config={projectUrl:string;serviceKey:string;anonKey:string;restrictedKey:string;platformAccountId:string};
// Internal sandbox service only. Do not expose until reservation recovery and rate limits are implemented.
export function isolatedCheckoutService(config:Config,transport:typeof fetch=fetch){
 const order=isolatedOrderService(config,transport);
 const seller=isolatedSellerService(config,transport);
 const db={projectRef:"crqqockaetgacddxkqpb",approvedSandboxRef:"crqqockaetgacddxkqpb",serviceKey:config.serviceKey};
 const preflight=isolatedSandboxCheckoutPreflight(db,transport);
 const bind=isolatedSandboxCheckoutBinder(db,transport);
 return async(token:string,input:{orderId:string;listingId:string;quantity:number})=>{
  const reservation=await order(token,input);
  const state=await seller(reservation.orderId,reservation.authUserId);
  // Agent attribution is not yet trusted; sandbox checkout does not award agent commission.
  return await prepareSandboxCheckout(config,{id:reservation.orderId,seller:state,itemSen:reservation.itemSen,shippingSen:reservation.shippingSen,agentEligible:false},reservation.authUserId,preflight,bind,transport);
 };
}
