import { quotePayment } from "./fee-calculation.ts";
function equal(actual: unknown, expected: unknown) {
 if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error("Unexpected result: "+JSON.stringify(actual));
}
Deno.test("RM100 merchandise with eligible agent",()=>equal(quotePayment(10000,0,true),{currency:"myr",total:10000,platformFee:500,agentFee:125,platformNet:375,sellerBeforeProcessingFees:9500}));
Deno.test("shipping excluded from draft fee base",()=>equal(quotePayment(10000,800,false),{currency:"myr",total:10800,platformFee:500,agentFee:0,platformNet:500,sellerBeforeProcessingFees:10300}));
Deno.test("rounding in integer sen",()=>equal(quotePayment(199,0,true),{currency:"myr",total:199,platformFee:10,agentFee:3,platformNet:7,sellerBeforeProcessingFees:189}));
Deno.test("invalid amounts rejected",()=>{for(const n of [-1,0,1.5,NaN,Infinity,100000000]){let rejected=false;try{quotePayment(n,0,false)}catch{rejected=true}if(!rejected)throw new Error("Accepted invalid amount");}});
