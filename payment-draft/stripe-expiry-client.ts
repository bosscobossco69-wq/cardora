import {verifyExpiredSession} from "./stripe-expiry-policy.ts";
// Server only; expected binding must originate from trusted database, never client input.
export async function retrieveExpiredSandboxSession(config:{restrictedKey:string;platformAccountId:string},expected:{accountId:string;sessionId:string;orderId:string;amountSen:number},transport:typeof fetch=fetch){
 if(config.platformAccountId!=="acct_1UbuWvDNJlzqcLqZ"||!/^rk_test_[A-Za-z0-9]+$/.test(config.restrictedKey))throw Error("SANDBOX_CONFIG_REQUIRED");
 if(!/^acct_[A-Za-z0-9]+$/.test(expected.accountId)||expected.accountId===config.platformAccountId||!/^cs_test_[A-Za-z0-9]+$/.test(expected.sessionId))throw Error("INVALID_BINDING");
 const headers={Authorization:"Bearer "+config.restrictedKey,"Stripe-Version":"2026-11-18.endive"};
 const platform=await transport("https://api.stripe.com/v1/account",{headers,redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!platform.ok||(await platform.json()).id!==config.platformAccountId)throw Error("STRIPE_PLATFORM_MISMATCH");
 const response=await transport("https://api.stripe.com/v1/checkout/sessions/"+expected.sessionId,{headers:{...headers,"Stripe-Account":expected.accountId},redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("STRIPE_SESSION_LOOKUP_FAILED");
 verifyExpiredSession(await response.json(),expected);
 return {orderId:expected.orderId,accountId:expected.accountId,sessionId:expected.sessionId};
}
