// Offline proposal only: platform-funded discount from current fee margin.
// No Stripe calls. Policy approval and processing-fee reserve required.
import { quoteCommercialAllocation } from "./commercial-allocation.ts";
export function quotePointsDiscount(itemSen:number,shippingSen:number,eligibleAgent:boolean,eligibleReferral:boolean,discountSen:number,availablePointUnits:number,processingReserveSen:number) {
 const q=quoteCommercialAllocation(itemSen,shippingSen,eligibleAgent,eligibleReferral);
 for(const n of [discountSen,availablePointUnits,processingReserveSen]) if(!Number.isSafeInteger(n)||n<0) throw new Error("INVALID_DISCOUNT_INPUT");
 if(discountSen>=itemSen || discountSen>Math.floor(availablePointUnits/200)) throw new Error("POINT_LIMIT");
 const adjustedPlatformFee=q.platformFee-discountSen;
 const retainedUnits=q.platformRetainedUnits-(discountSen+processingReserveSen)*200;
 if(adjustedPlatformFee<0 || retainedUnits<0) throw new Error("INSUFFICIENT_FUNDING");
 const buyerChargeSen=q.total-discountSen;
 if(buyerChargeSen-adjustedPlatformFee!==q.sellerBeforeProcessingFees) throw new Error("ALLOCATION_MISMATCH");
 return {...q,discountSen,redeemedPointUnits:discountSen*200,buyerChargeSen,adjustedPlatformFee,processingReserveSen,retainedUnits};
}
