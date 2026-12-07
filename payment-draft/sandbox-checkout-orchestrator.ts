import {createSandboxCheckout} from "./stripe-checkout-client.ts";
type Config=Parameters<typeof createSandboxCheckout>[0];
type Order=Parameters<typeof createSandboxCheckout>[1];
type Binding={p_order:string;p_account:string;p_session:string;p_item:number;p_shipping:number;p_agent:boolean};
type Preflight=Omit<Binding,"p_session">&{p_auth_user:string};
// Internal service only. authUserId must come from a verified nonanonymous confirmed session.
// Preflight is an additional guard, not an atomic lock across the Stripe network request.
export async function prepareSandboxCheckout(config:Config,order:Order,authUserId:string,preflight:(input:Preflight)=>Promise<unknown>,bind:(binding:Binding)=>Promise<unknown>,transport:typeof fetch=fetch){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(authUserId))throw Error("AUTH_REQUIRED");
 const fields={p_order:order.id,p_account:order.seller.accountId,p_item:order.itemSen,p_shipping:order.shippingSen,p_agent:order.agentEligible};
 if(await preflight({...fields,p_auth_user:authUserId})!=="eligible")throw Error("CHECKOUT_PREFLIGHT_FAILED");
 const result=await createSandboxCheckout(config,order,transport);
 const status=await bind({...fields,p_account:result.accountId,p_session:result.sessionId});
 if(status!=="bound"&&status!=="already_bound")throw Error("CHECKOUT_BIND_FAILED");
 return {checkoutUrl:result.checkoutUrl,sessionId:result.sessionId};
}
