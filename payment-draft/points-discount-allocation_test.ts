import {quotePointsDiscount as q} from "./points-discount-allocation.ts";
function eq(a:unknown,b:unknown){if(a!==b)throw new Error(`Expected ${b}, got ${a}`);}
function rejects(fn:()=>unknown){try{fn();}catch{return;}throw new Error("Expected rejection");}
Deno.test("discount preserves seller proceeds and agent reward",()=>{const x=q(10000,1000,true,true,100,20000,50);eq(x.buyerChargeSen,10900);eq(x.adjustedPlatformFee,400);eq(x.sellerBeforeProcessingFees,10500);eq(x.agentFee,125);eq(x.retainedUnits,35000);});
Deno.test("reject insufficient points and funding",()=>{rejects(()=>q(10000,0,true,true,101,20000,0));rejects(()=>q(10000,0,true,true,326,100000,0));rejects(()=>q(10000,0,true,true,300,100000,26));});
Deno.test("reject invalid and shipping-only discount",()=>{rejects(()=>q(100,10000,false,false,100,20000,0));rejects(()=>q(10000,0,false,false,-1,0,0));rejects(()=>q(10000,0,false,false,1,199,0));});
