// Pure payment arithmetic. No network, credentials or live payment capability.
// Draft policy: MYR merchandise subtotal only; shipping excluded pending final policy.
export function quotePayment(itemSen: number, shippingSen: number, eligibleAgent: boolean) {
  if (!Number.isSafeInteger(itemSen) || itemSen <= 0 || !Number.isSafeInteger(shippingSen) || shippingSen < 0 || typeof eligibleAgent !== "boolean") throw new Error("INVALID_AMOUNT");
  const total = itemSen + shippingSen;
  if (!Number.isSafeInteger(total) || total > 99999999) throw new Error("INVALID_TOTAL");
  const platformFee = Math.floor((itemSen * 5 + 50) / 100);
  const agentFee = eligibleAgent ? Math.floor((platformFee * 25 + 50) / 100) : 0;
  return {currency:"myr", total, platformFee, agentFee, platformNet:platformFee-agentFee, sellerBeforeProcessingFees:total-platformFee};
}
