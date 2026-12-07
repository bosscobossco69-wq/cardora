import { buyerReferralReward } from "./buyer-referral-reward.ts";
function equal(a: number,b: number) { if(a!==b) throw new Error("Unexpected reward: "+a+" expected "+b); }
for(const [item,refund,units] of [[10000,0,10000],[100000,20000,80000],[10000,10000,0],[1,0,1],[99999999,0,99999999]]) {
 Deno.test("referral "+item+" refund "+refund,()=>{const r=buyerReferralReward(item,refund);equal(r.rewardPointUnits,units);equal(r.unitsPerPoint,200);});
}
for(const [item,refund] of [[0,0],[-1,0],[100,101],[100,-1],[100.5,0],[100,0.5],[100000000,0],[NaN,0],[100,Infinity]]) {
 Deno.test("reject referral "+item+" refund "+refund,()=>{let rejected=false;try{buyerReferralReward(item,refund);}catch(e){rejected=e instanceof Error && e.message==="INVALID_REFERRAL_AMOUNT";}if(!rejected)throw new Error("Invalid amount accepted");});
}
