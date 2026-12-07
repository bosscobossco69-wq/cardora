// Offline policy gate; not an authentication endpoint.
// Inputs MUST originate from verified server-side database and Stripe API reads.
export type SellerPaymentState = {
 userStatus: string; sellerStatus: string; verificationStatus: string;
 country: string; accountId: string; accountCountry: string;
 livemode: boolean; cardPaymentsStatus: string; payoutsEnabled: boolean;
};
export function sellerPaymentBlockers(s: SellerPaymentState): string[] {
 const reasons: string[] = [];
 if(s.userStatus !== "active" || s.sellerStatus !== "approved" || s.verificationStatus !== "verified") reasons.push("SELLER_NOT_APPROVED");
 if(s.country !== "MY" || s.accountCountry !== "MY") reasons.push("COUNTRY_NOT_SUPPORTED");
 if(!/^acct_[A-Za-z0-9]+$/.test(s.accountId)) reasons.push("ACCOUNT_MISSING");
 if(s.livemode !== false) reasons.push("LIVE_MODE_DISABLED");
 if(s.cardPaymentsStatus !== "active" || s.payoutsEnabled !== true) reasons.push("STRIPE_NOT_READY");
 return reasons;
}
