import {verifyStripeWebhook} from "./webhook-signature.ts";
import {verifiedCheckoutEvent,type ExpectedCheckout} from "./checkout-event-policy.ts";
// Dependency-injected sandbox handler. No deployment or database credentials.
export async function processSandboxWebhook(raw:Uint8Array,signature:string,secret:string,deps:{
 lookup:(sessionId:string,accountId:string)=>Promise<ExpectedCheckout|null>;
 record:(payment:NonNullable<ReturnType<typeof verifiedCheckoutEvent>>)=>Promise<"recorded"|"already_paid">;
}){
 await verifyStripeWebhook(raw,signature,secret);
 const event=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw));
 if(event?.livemode!==false)throw Error("LIVE_MODE_DISABLED");
 if(["refund.created","refund.updated","refund.failed","charge.refunded"].includes(event.type))throw Error("REFUND_PROCESSING_NOT_READY");
 if(event.type!=="checkout.session.completed"&&event.type!=="checkout.session.async_payment_succeeded")return "ignored";
 const session=event.data?.object?.id,account=event.account;
 if(typeof session!=="string"||!/^cs_test_[A-Za-z0-9]+$/.test(session)||typeof account!=="string"||!/^acct_[A-Za-z0-9]+$/.test(account))throw Error("INVALID_CONTEXT");
 const expected=await deps.lookup(session,account);
 if(!expected)throw Error("CHECKOUT_NOT_BOUND");
 const payment=verifiedCheckoutEvent(event,expected);
 if(!payment)return "ignored";
 const result=await deps.record(payment);
 if(result!=="recorded"&&result!=="already_paid")throw Error("RECORD_FAILED");
 return result;
}
