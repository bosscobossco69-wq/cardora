import {cumulativeRefundDraft,type RefundRecord} from "./refund-cumulative-policy.ts";
const r:RefundRecord={refundId:"re_One",accountId:"acct_Test",paymentIntentId:"pi_Test",amountSen:300,status:"succeeded"};
const sum=(records:RefundRecord[],paid=1000)=>cumulativeRefundDraft("acct_Test","pi_Test",paid,records);
const cases:[string,RefundRecord[],number][]=[
 ["empty",[],0],["single",[r],300],["duplicate",[r,r],300],
 ["multiple",[r,{...r,refundId:"re_Two",amountSen:700}],1000],
 ["pending",[r,{...r,refundId:"re_Two",status:"pending"}],300],
 ["failed",[{...r,status:"failed"}],0],["canceled",[{...r,status:"canceled"}],0],
 ["requires action",[{...r,status:"requires_action"}],0],
 ["reordered",[{...r,refundId:"re_Two",amountSen:700},r],1000]
];
for(const [name,records,expected] of cases)Deno.test("refund cumulative "+name,()=>{if(sum(records)!==expected)throw Error("WRONG_TOTAL");});
const invalid:[string,RefundRecord[],string][]=[
 ["excess",[r,{...r,refundId:"re_Two",amountSen:701}],"REFUND_TOTAL_EXCEEDED"],
 ["amount conflict",[r,{...r,amountSen:301}],"REFUND_SNAPSHOT_CONFLICT"],
 ["status conflict",[r,{...r,status:"pending"}],"REFUND_SNAPSHOT_CONFLICT"],
 ["account",[{...r,accountId:"acct_Other"}],"INVALID_REFUND"],
 ["intent",[{...r,paymentIntentId:"pi_Other"}],"INVALID_REFUND"],
 ["fraction",[{...r,amountSen:1.5}],"INVALID_REFUND"],
 ["zero",[{...r,amountSen:0}],"INVALID_REFUND"],
 ["unknown status",[{...r,status:"unknown"}],"INVALID_REFUND"]
];
for(const [name,records,expected] of invalid)Deno.test("refund cumulative rejects "+name,()=>{let actual="";try{sum(records);}catch(e){actual=(e as Error).message;}if(actual!==expected)throw Error("EXPECTED "+expected+" GOT "+actual);});
