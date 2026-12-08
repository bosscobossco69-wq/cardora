import { agentEligibility, type AgentContext } from "./agent-eligibility.ts";
const valid: AgentContext = {agentId:"agent",buyerId:"buyer",sellerId:"seller",active:true,approved:true,attributionVerified:true,duplicateIdentity:false,currency:"MYR",merchandiseSen:10000};
Deno.test("verified approved agent qualifies",()=>{
 if(!agentEligibility(valid).eligible) throw Error("expected eligibility");
});
const cases: [Partial<AgentContext>,string][] = [
 [{attributionVerified:false},"UNVERIFIED_ATTRIBUTION"],
 [{agentId:""},"INVALID_IDENTITY"],
 [{agentId:"buyer"},"SELF_OR_CONFLICTING_ATTRIBUTION"],
 [{agentId:"seller"},"SELF_OR_CONFLICTING_ATTRIBUTION"],
 [{duplicateIdentity:true},"IDENTITY_NOT_CLEARED"],
 [{duplicateIdentity:null},"IDENTITY_NOT_CLEARED"],
 [{active:false},"AGENT_NOT_APPROVED"],
 [{approved:false},"AGENT_NOT_APPROVED"],
 [{currency:"USD"},"INVALID_CURRENCY"],
 ...[0,-1,1.5,100000000,NaN,Infinity].map(n=>[{merchandiseSen:n},"INVALID_AMOUNT"] as [Partial<AgentContext>,string])
];
for(const [i,[patch,reason]] of cases.entries()) Deno.test("agent rejection "+i+" "+reason,()=>{
 const r=agentEligibility({...valid,...patch});
 if(r.eligible || r.reason!==reason) throw Error("unexpected decision "+r.reason);
});
Deno.test("missing attribution denied",()=>{if(agentEligibility(null).eligible) throw Error("unexpected eligibility");});
Deno.test("amount boundaries",()=>{for(const n of [1,99999999]) if(!agentEligibility({...valid,merchandiseSen:n}).eligible) throw Error("boundary denied");});
