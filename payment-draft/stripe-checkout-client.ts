import {checkoutRequest} from "./checkout-request.ts";
import type {SellerPaymentState} from "./seller-payment-policy.ts";
// Server only. Not an HTTP endpoint. Caller must reserve an authenticated buyer order first.
// Secret must come from isolated server configuration; never from a browser.
export async function createSandboxCheckout(config:{restrictedKey:string;platformAccountId:string}, order:{id:string;seller:SellerPaymentState;itemSen:number;shippingSen:number;agentEligible:boolean}, transport:typeof fetch=fetch) {
 if(config.platformAccountId!=="acct_1UbuWvDNJlzqcLqZ" || !/^rk_test_[A-Za-z0-9]+$/.test(config.restrictedKey)) throw Error("SANDBOX_CONFIG_REQUIRED");
 const request=checkoutRequest(order.id,order.seller,order.itemSen,order.shippingSen,order.agentEligible);
 // Verify key belongs to the intended platform before sending a connected-account request.
 const headers={Authorization:"Bearer "+config.restrictedKey,"Stripe-Version":"2026-11-18.endive"};
 const platform=await transport("https://api.stripe.com/v1/account",{headers,redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!platform.ok)throw Error("STRIPE_PLATFORM_CHECK_FAILED");
 const account=await platform.json();
 if(account.id!==config.platformAccountId)throw Error("STRIPE_PLATFORM_MISMATCH");
 const response=await transport("https://api.stripe.com/v1/checkout/sessions",{method:"POST",headers:{...headers,...request.headers,"Content-Type":"application/x-www-form-urlencoded"},body:request.body,redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error("STRIPE_CHECKOUT_FAILED");
 const session=await response.json();
 if(session.object!=="checkout.session" || session.livemode!==false || !/^cs_test_[A-Za-z0-9_]+$/.test(session.id??"") || session.mode!=="payment" || session.currency!=="myr" || session.amount_total!==request.quote.total || session.metadata?.txv_order_id!==order.id || typeof session.url!=="string")throw Error("STRIPE_SESSION_MISMATCH");
 const url=new URL(session.url);
 if(url.origin!=="https://checkout.stripe.com" || url.username || url.password)throw Error("STRIPE_CHECKOUT_URL_INVALID");
 // Persist session binding atomically before returning URL to buyer.
 return {sessionId:session.id as string,checkoutUrl:url.href,accountId:order.seller.accountId,quote:request.quote};
}
