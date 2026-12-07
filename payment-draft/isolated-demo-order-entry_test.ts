import {isolatedOrderEntry} from "./isolated-demo-order-entry.ts";
const config={projectRef:"crqqockaetgacddxkqpb",publicKey:"public-test",serviceKey:"service-test",enabled:true};
const orderId="50000000-0000-4000-8000-000000000001",listingId="40000000-0000-4000-8000-000000000001",buyer="10000000-0000-4000-8000-000000000001";
const input={orderId,listingId,quantity:1},token="aaa.bbb.ccc";
function mock(options:{authStatus?:number;rpcStatus?:number;badResult?:boolean}={}){
 const calls:string[]=[];
 const transport=(async(url,init)=>{
 calls.push(String(url));
 const h=new Headers(init?.headers);
 if(String(url).endsWith("/auth/v1/user")){
 if(h.get("Authorization")!=="Bearer "+token||h.get("apikey")!==config.publicKey)throw Error("AUTH_HEADERS");
 return new Response(JSON.stringify({id:buyer,is_anonymous:false,role:"authenticated",email_confirmed_at:"2026-12-07T00:00:00Z"}),{status:options.authStatus??200});
 }
 if(String(url)!=="https://"+config.projectRef+".supabase.co/rest/v1/rpc/txv_isolated_sandbox_create_order"||h.get("Authorization")!=="Bearer "+config.serviceKey)throw Error("RPC_HEADERS");
 const body=JSON.parse(String(init?.body));
 if(body.p_auth_user!==buyer||body.p_order!==orderId||body.p_listing!==listingId||body.p_quantity!==1)throw Error("RPC_INPUT");
 return new Response(JSON.stringify({order_id:orderId,listing_id:listingId,quantity:1,item_sen:options.badResult?-1:10000,shipping_sen:500}),{status:options.rpcStatus??200});
 }) as typeof fetch;
 return {calls,transport};
}
async function rejects(fn:()=>unknown,expected:string){try{await fn();}catch(e){if(e instanceof Error&&e.message===expected)return;throw e;}throw Error("EXPECTED_REJECTION");}
Deno.test("verified identity is forwarded, server price returned",async()=>{const m=mock();const r=await isolatedOrderEntry(config,m.transport)(token,input);if(r.itemSen!==10000||r.shippingSen!==500||m.calls.length!==2)throw Error("WRONG_RESULT");});
Deno.test("disabled entry makes no network calls",async()=>{const m=mock();await rejects(()=>isolatedOrderEntry({...config,enabled:false},m.transport)(token,input),"ORDER_ENTRY_DISABLED");if(m.calls.length)throw Error("NETWORK_CALL");});
Deno.test("production project rejected",async()=>{await rejects(()=>isolatedOrderEntry({...config,projectRef:"fdkfquvzbswxocyrhduk"}),"ISOLATED_CONFIG_REQUIRED");});
for(const extra of [{userId:buyer},{itemSen:1},{shippingSen:0},{quantity:0},{quantity:1.5}]){
 Deno.test("reject manipulated input "+JSON.stringify(extra),async()=>{const m=mock();await rejects(()=>isolatedOrderEntry(config,m.transport)(token,{...input,...extra}),"INVALID_ORDER");if(m.calls.length)throw Error("NETWORK_CALL");});
}
Deno.test("invalid auth never reaches RPC",async()=>{const m=mock({authStatus:401});await rejects(()=>isolatedOrderEntry(config,m.transport)(token,input),"AUTH_INVALID");if(m.calls.length!==1)throw Error("RPC_CALLED");});
Deno.test("RPC failure rejected",async()=>{const m=mock({rpcStatus:403});await rejects(()=>isolatedOrderEntry(config,m.transport)(token,input),"ORDER_RPC_FAILED");});
Deno.test("invalid reservation rejected",async()=>{const m=mock({badResult:true});await rejects(()=>isolatedOrderEntry(config,m.transport)(token,input),"INVALID_RESERVATION");});
