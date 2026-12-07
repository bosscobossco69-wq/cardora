import {createSandboxCheckout} from "./stripe-checkout-client.ts";
type Config=Parameters<typeof createSandboxCheckout>[0];
type Order=Parameters<typeof createSandboxCheckout>[1];
type Binding={p_order:string;p_account:string;p_session:string;p_item:number;p_shipping:number;p_agent:boolean};
// Internal service only. Order must originate from authenticated, reserved server-side order data.
export async function prepareSandboxCheckout(config:Config,order:Order,bind:(binding:Binding)=>Promise<unknown>,transport:typeof fetch=fetch){
 const result=await createSandboxCheckout(config,order,transport);
 const status=await bind({p_order:order.id,p_account:result.accountId,p_session:result.sessionId,p_item:order.itemSen,p_shipping:order.shippingSen,p_agent:order.agentEligible});
 if(status!=="bound"&&status!=="already_bound")throw Error("CHECKOUT_BIND_FAILED");
 return {checkoutUrl:result.checkoutUrl,sessionId:result.sessionId};
}
