// Pure event binding gate. Call ONLY after raw-body Stripe signature verification.
// This does not update orders. Atomic event deduplication and settlement are required separately.
export type ExpectedCheckout = {
 orderId:string; accountId:string; sessionId:string; amountSen:number;
};
export function verifiedCheckoutEvent(event:unknown, expected:ExpectedCheckout) {
 if(!event || typeof event!=="object") throw new Error("INVALID_EVENT");
 const e=event as {id?:string;type?:string;livemode?:boolean;account?:string;data?:{object?:Record<string,unknown>}};
 if(e.livemode!==false || e.account!==expected.accountId || !/^evt_[A-Za-z0-9]+$/.test(e.id??"")) throw new Error("INVALID_EVENT_CONTEXT");
 if(e.type!=="checkout.session.completed" && e.type!=="checkout.session.async_payment_succeeded") return null;
 const s=e.data?.object;
 if(!s || s.object!=="checkout.session" || s.id!==expected.sessionId || s.livemode!==false || s.mode!=="payment" ||
 s.currency!=="myr" || !Number.isSafeInteger(expected.amountSen) || expected.amountSen<=0 || s.amount_total!==expected.amountSen ||
 (s.metadata as Record<string,unknown>|undefined)?.txv_order_id!==expected.orderId) throw new Error("CHECKOUT_MISMATCH");
 if(s.payment_status!=="paid") return null;
 if(typeof s.payment_intent!=="string" || !/^pi_[A-Za-z0-9]+$/.test(s.payment_intent)) throw new Error("INVALID_PAYMENT_INTENT");
 return {eventId:e.id!,orderId:expected.orderId,accountId:expected.accountId,sessionId:expected.sessionId,paymentIntentId:s.payment_intent,amountSen:expected.amountSen};
}
