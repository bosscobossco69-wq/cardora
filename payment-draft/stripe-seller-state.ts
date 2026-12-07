// Sandbox-only adapter. Call only with an authenticated Stripe API response.
import type {SellerPaymentState} from "./seller-payment-policy.ts";
type Account = {
 id?: string; livemode?: boolean; closed?: boolean;
 identity?: {country?: string};
 configuration?: {merchant?: {applied?: boolean; capabilities?: {
 card_payments?: {status?: string};
 stripe_balance?: {payouts?: {status?: string}};
 }}};
};
export function stripeSellerState(account:Account, expectedAccountId:string,
 local:Pick<SellerPaymentState,"userStatus"|"sellerStatus"|"verificationStatus"|"country">):SellerPaymentState {
 if(account.id!==expectedAccountId || !/^acct_[A-Za-z0-9]+$/.test(expectedAccountId) ||
 account.livemode!==false || account.closed!==false) throw new Error("INVALID_STRIPE_ACCOUNT");
 const merchant=account.configuration?.merchant;
 if(merchant?.applied!==true) throw new Error("MERCHANT_NOT_CONFIGURED");
 return {...local,accountId:expectedAccountId,accountCountry:account.identity?.country??"",
 livemode:false,cardPaymentsStatus:merchant.capabilities?.card_payments?.status??"unknown",
 payoutsEnabled:merchant.capabilities?.stripe_balance?.payouts?.status==="active"};
}
