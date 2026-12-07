import {sellerPaymentBlockers, type SellerPaymentState} from "./seller-payment-policy.ts";
const valid: SellerPaymentState = {userStatus:"active",sellerStatus:"approved",verificationStatus:"verified",country:"MY",accountId:"acct_TestFixture",accountCountry:"MY",livemode:false,cardPaymentsStatus:"active",payoutsEnabled:true};
Deno.test("eligible sandbox seller",()=>{if(sellerPaymentBlockers(valid).length)throw new Error("Unexpected rejection");});
const cases: [Partial<SellerPaymentState>,string][] = [
 [{userStatus:"disabled"},"SELLER_NOT_APPROVED"],
 [{sellerStatus:"pending"},"SELLER_NOT_APPROVED"],
 [{verificationStatus:"pending"},"SELLER_NOT_APPROVED"],
 [{country:"SG"},"COUNTRY_NOT_SUPPORTED"],
 [{accountCountry:"US"},"COUNTRY_NOT_SUPPORTED"],
 [{accountId:""},"ACCOUNT_MISSING"],
 [{livemode:true},"LIVE_MODE_DISABLED"],
 [{cardPaymentsStatus:"pending"},"STRIPE_NOT_READY"],
 [{payoutsEnabled:false},"STRIPE_NOT_READY"]
];
for(const [patch,reason] of cases) Deno.test(JSON.stringify(patch),()=>{if(!sellerPaymentBlockers({...valid,...patch}).includes(reason))throw new Error("Unsafe acceptance");});
