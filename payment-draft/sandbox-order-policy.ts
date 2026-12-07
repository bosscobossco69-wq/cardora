// Server-side policy only. All fields except requested quantity originate from trusted database reads.
// Database reservation must recheck these conditions under a row lock.
export type BuyerSnapshot={id:string;authUserId:string;status:string;role:string};
export type ListingSnapshot={id:string;sellerUserId:string;status:string;currency:string;inventory:number;unitPriceSen:number;shippingSen:number};
export function validateOrderSnapshot(auth:{id:string;confirmed:boolean;anonymous:boolean},buyer:BuyerSnapshot,listing:ListingSnapshot,quantity:number){
 if(auth.confirmed!==true||auth.anonymous!==false||!auth.id||buyer.authUserId!==auth.id||buyer.status!=="active"||buyer.role!=="user"||!buyer.id)throw Error("BUYER_NOT_ELIGIBLE");
 if(!listing.sellerUserId||buyer.id===listing.sellerUserId)throw Error("SELF_PURCHASE_BLOCKED");
 if(listing.status!=="active"||listing.currency.toUpperCase()!=="MYR")throw Error("LISTING_NOT_AVAILABLE");
 if(!Number.isSafeInteger(quantity)||quantity<1||!Number.isSafeInteger(listing.inventory)||quantity>listing.inventory)throw Error("INSUFFICIENT_INVENTORY");
 if(!Number.isSafeInteger(listing.unitPriceSen)||listing.unitPriceSen<=0||!Number.isSafeInteger(listing.shippingSen)||listing.shippingSen<0)throw Error("INVALID_PRICE");
 const itemSen=listing.unitPriceSen*quantity;
 if(!Number.isSafeInteger(itemSen)||itemSen+listing.shippingSen>99999999)throw Error("INVALID_TOTAL");
 return {buyerId:buyer.id,listingId:listing.id,quantity,itemSen,shippingSen:listing.shippingSen};
}
