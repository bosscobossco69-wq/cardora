// Offline maturity gate. Inputs must be derived from trusted persisted order records.
// No default refund window: business policy must explicitly configure it.
export function rewardMaturity(input:{status:string;paymentVerified:boolean;completedAtMs:number;refundWindowMs:number;nowMs:number;refundPending:boolean;disputePending:boolean}){
 const {status,paymentVerified,completedAtMs,refundWindowMs,nowMs,refundPending,disputePending}=input;
 if([completedAtMs,refundWindowMs,nowMs].some(n=>!Number.isSafeInteger(n)||n<0)||completedAtMs===0||refundWindowMs===0||completedAtMs>nowMs||!Number.isSafeInteger(completedAtMs+refundWindowMs)||[paymentVerified,refundPending,disputePending].some(v=>typeof v!=="boolean"))throw new Error("INVALID_MATURITY_INPUT");
 if(status!=="completed"||!paymentVerified||refundPending||disputePending)return false;
 return nowMs>=completedAtMs+refundWindowMs;
}
