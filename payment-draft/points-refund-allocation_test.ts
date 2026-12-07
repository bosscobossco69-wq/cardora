import {quoteRedeemedPointsRefund as q} from "./points-refund-allocation.ts";
function eq(a:number,b:number){if(a!==b)throw new Error(`Expected ${b}, got ${a}`);}
Deno.test("split refund restores exact original discount",()=>{let points=0,cash=0,prev=0;for(const n of [3333,6666,10000]){const x=q(10000,101,prev,n);points+=x.restoredPointUnits;cash+=x.cashMerchandiseRefundSen;prev=n;}eq(points,20200);eq(cash,9899);});
Deno.test("zero delta and full refund",()=>{eq(q(10000,100,5000,5000).restoredSen,0);eq(q(10000,100,0,10000).cashMerchandiseRefundSen,9900);});
Deno.test("reject invalid cumulative refund",()=>{for(const args of [[100,1,50,49],[100,1,0,101],[100,100,0,100], [100,1.5,0,10]]){let rejected=false;try{q(args[0],args[1],args[2],args[3]);}catch{rejected=true;}if(!rejected)throw new Error("INVALID_ACCEPTED");}});
