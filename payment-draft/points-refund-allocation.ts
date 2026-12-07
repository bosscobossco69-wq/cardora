// Offline refund allocation proposal. No receipt ingestion or mutation.
// Cumulative proportional restoration avoids split-refund rounding drift.
export function quoteRedeemedPointsRefund(merchandiseSen:number,discountSen:number,previousRefundedMerchandiseSen:number,cumulativeRefundedMerchandiseSen:number){
 for(const n of [merchandiseSen,discountSen,previousRefundedMerchandiseSen,cumulativeRefundedMerchandiseSen]) if(!Number.isSafeInteger(n)||n<0||n>99999999)throw new Error("INVALID_REFUND_AMOUNT");
 if(merchandiseSen===0||discountSen>=merchandiseSen||previousRefundedMerchandiseSen>cumulativeRefundedMerchandiseSen||cumulativeRefundedMerchandiseSen>merchandiseSen)throw new Error("INVALID_REFUND_RANGE");
 const cumulative=(n:number)=>Number(BigInt(discountSen)*BigInt(n)/BigInt(merchandiseSen));
 const restoredSen=cumulative(cumulativeRefundedMerchandiseSen)-cumulative(previousRefundedMerchandiseSen);
 const merchandiseRefundDelta=cumulativeRefundedMerchandiseSen-previousRefundedMerchandiseSen;
 return {restoredSen,restoredPointUnits:restoredSen*200,cashMerchandiseRefundSen:merchandiseRefundDelta-restoredSen};
}
