// Server only: response must come from authenticated Stripe retrieval in the bound connected account.
export function verifyExpiredSession(session:unknown,expected:{sessionId:string;orderId:string;amountSen:number}){
 if(!session||typeof session!=="object")throw Error("INVALID_SESSION");
 const s=session as Record<string,unknown>;
 if(!/^cs_test_[A-Za-z0-9]+$/.test(expected.sessionId)||s.id!==expected.sessionId||s.object!=="checkout.session"||s.livemode!==false||s.mode!=="payment"||s.currency!=="myr"||!Number.isSafeInteger(expected.amountSen)||expected.amountSen<=0||s.amount_total!==expected.amountSen||(s.metadata as Record<string,unknown>|undefined)?.txv_order_id!==expected.orderId)throw Error("CHECKOUT_MISMATCH");
 if(s.status!=="expired"||s.payment_status!=="unpaid"||s.payment_intent!==null)throw Error("RELEASE_NOT_SAFE");
 return true;
}
