// Pure sandbox policy. Inputs must come from trusted server records, never request bodies.
export type AgentContext = {
  agentId: string;
  buyerId: string;
  sellerId: string;
  active: boolean;
  approved: boolean;
  attributionVerified: boolean;
  duplicateIdentity: boolean | null;
  currency: string;
  merchandiseSen: number;
};
export function agentEligibility(c: AgentContext | null): { eligible: boolean; reason: string } {
  const deny = (reason: string) => ({ eligible: false, reason });
  if (!c || !c.attributionVerified) return deny("UNVERIFIED_ATTRIBUTION");
  if (![c.agentId,c.buyerId,c.sellerId].every(x => typeof x === "string" && x.trim() !== "" && x === x.trim())) return deny("INVALID_IDENTITY");
  if (c.agentId === c.buyerId || c.agentId === c.sellerId) return deny("SELF_OR_CONFLICTING_ATTRIBUTION");
  if (c.duplicateIdentity !== false) return deny("IDENTITY_NOT_CLEARED");
  if (c.active !== true || c.approved !== true) return deny("AGENT_NOT_APPROVED");
  if (c.currency !== "MYR") return deny("INVALID_CURRENCY");
  if (!Number.isSafeInteger(c.merchandiseSen) || c.merchandiseSen < 1 || c.merchandiseSen > 99999999) return deny("INVALID_AMOUNT");
  return { eligible: true, reason: "ELIGIBLE" };
}
// No runtime integration or grants. Seller/agent overlap is conservatively blocked
// pending attribution policy approval; duplicate identity must be independently cleared.
