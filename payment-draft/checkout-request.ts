import {quotePayment} from "./fee-calculation.ts";
import {sellerPaymentBlockers,type SellerPaymentState} from "./seller-payment-policy.ts";
// Trusted backend inputs only. Never accept prices, seller state or agent eligibility from browser.
// Target API 2026-11-18.endive. Payment methods controlled by Stripe Dashboard.
// No network call. Order reservation and ownership checks must precede this builder.
export function checkoutRequest(orderId:string, seller:SellerPaymentState, itemSen:number, shippingSen:number, eligibleAgent:boolean) {
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId)) throw new Error("INVALID_ORDER");
 if(sellerPaymentBlockers(seller).length) throw new Error("SELLER_NOT_READY");
 const q=quotePayment(itemSen,shippingSen,eligibleAgent);
 if(q.total<200 || q.platformFee<=0 || q.platformFee>=q.total) throw new Error("INVALID_CHECKOUT_AMOUNT");
 const body=new URLSearchParams({
 "mode":"payment","integration_identifier":"txv-sandbox-checkout-qmvtjzpk",
 "line_items[0][price_data][currency]":"myr",
 "line_items[0][price_data][product_data][name]":"Trading card order",
 "line_items[0][price_data][unit_amount]":String(itemSen),
 "line_items[0][quantity]":"1",
 "payment_intent_data[application_fee_amount]":String(q.platformFee),
 "payment_intent_data[metadata][txv_order_id]":orderId,
 "metadata[txv_order_id]":orderId,
 "success_url":"https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app/",
 "cancel_url":"https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app/"
 });
 if(shippingSen>0){body.set("line_items[1][price_data][currency]","myr");body.set("line_items[1][price_data][product_data][name]","Shipping");body.set("line_items[1][price_data][unit_amount]",String(shippingSen));body.set("line_items[1][quantity]","1");}
 return {body,headers:{"Stripe-Account":seller.accountId,"Idempotency-Key":"txv-test-checkout-"+orderId},quote:q};
}
