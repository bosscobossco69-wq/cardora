import { rewardMaturity } from "./reward-maturity.ts";
const base={status:"completed",paymentVerified:true,completedAtMs:1000,refundWindowMs:500,nowMs:1500,refundPending:false,disputePending:false};
Deno.test("maturity boundary",()=>{if(!rewardMaturity(base)||rewardMaturity({...base,nowMs:1499}))throw new Error("BOUNDARY")});
Deno.test("unpaid incomplete or disputed orders blocked",()=>{for(const patch of [{status:"paid"},{paymentVerified:false},{refundPending:true},{disputePending:true}])if(rewardMaturity({...base,...patch}))throw new Error("UNSAFE_AWARD")});
Deno.test("missing window or invalid clock fails closed",()=>{for(const patch of [{refundWindowMs:0},{completedAtMs:2000},{nowMs:NaN},{refundWindowMs:Infinity}]){let rejected=false;try{rewardMaturity({...base,...patch})}catch{rejected=true}if(!rejected)throw new Error("INVALID_ACCEPTED")}});
