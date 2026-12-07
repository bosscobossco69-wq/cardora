# TRIXOVEL commercial release rules — approved 2026-12-07

- Ordinary buyer membership permanently free; unique referral code generated at registration.
- Seller and agent applications require approval before selling or earning agent commissions.
- Platform transaction fee 5%; eligible agent receives 25% of platform fee.
- Eligible buyer referrer earns shopping points worth 0.5% of referred friend's merchandise purchases, on every qualifying purchase. No reward for registration alone. 100 points = MYR 1; points redeemable for card purchases, not withdrawable.
- Award only after order completion and refund window ends; reverse corresponding reward on refunds. Both agent and buyer reward may apply to one eligible order; MYR 100 example: seller 95 before Stripe fees, agent 1.25, buyer reward 0.50, platform 3.25 before costs.
- Stripe only; no legacy wallet or ToyyibPay. Live streaming out of scope.

## Implementation gates (not yet approved as detailed business rules)
Define fractional-point rounding, partial refunds after redemption, attribution conflicts, self-referral prevention, immutable referral attribution, refund-window duration, discount funding and accounting before enabling redemption. Use integer money arithmetic, server-trusted attribution, idempotent reward ledger, and no client-side balance writes. Do not enable real money flows before Stripe eligibility and end-to-end sandbox validation. Keep payment drafts out of public deployment. Preserve existing production policy updates when integrating the divergent branches.

This document records approved commercial policy, not evidence of implementation or production readiness.
