// Call only after raw-body signature verification. No refund execution or reward writes.
export type RefundInboxEvent={eventId:string;accountId:string;refundId:string;paymentIntentId:string;amountSen:number;status:string;eventType:string;created:number};
export function refundInboxEnvelope(input:unknown):RefundInboxEvent {
 const e=input as {id?:unknown;account?:unknown;livemode?:unknown;type?:unknown;created?:unknown;data?:{object?:Record<string,unknown>}}|null;
 const r=e?.data?.object;
 const valid=(v:unknown,p:RegExp):v is string=>typeof v==="string"&&p.test(v);
 if(!e||e.livemode!==false||!valid(e.id,/^evt_[A-Za-z0-9]+$/)||!valid(e.account,/^acct_[A-Za-z0-9]+$/)||typeof e.type!=="string"||!["refund.created","refund.updated","refund.failed"].includes(e.type)||typeof e.created!=="number"||!Number.isSafeInteger(e.created)||e.created<=0||!r||r.object!=="refund"||!valid(r.id,/^re_[A-Za-z0-9]+$/)||!valid(r.payment_intent,/^pi_[A-Za-z0-9]+$/)||r.currency!=="myr"||typeof r.amount!=="number"||!Number.isSafeInteger(r.amount)||r.amount<=0||r.amount>99999999||typeof r.status!=="string"||!["pending","requires_action","succeeded","failed","canceled"].includes(r.status))throw Error("INVALID_REFUND_ENVELOPE");
 return {eventId:e.id,accountId:e.account,refundId:r.id,paymentIntentId:r.payment_intent,amountSen:r.amount,status:r.status,eventType:e.type,created:e.created};
}
export async function acceptVerifiedRefundDraft(input:unknown, persist:(event:RefundInboxEvent)=>Promise<"stored"|"duplicate">):Promise<"stored"|"duplicate">{
 const result=await persist(refundInboxEnvelope(input));
 if(result!=="stored"&&result!=="duplicate")throw Error("REFUND_INBOX_NOT_DURABLE");
 return result;
}
