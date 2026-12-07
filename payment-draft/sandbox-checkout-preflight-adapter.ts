type Preflight={p_order:string;p_auth_user:string;p_account:string;p_item:number;p_shipping:number;p_agent:boolean};
export function sandboxCheckoutPreflight(config:{projectRef:string;approvedSandboxRef:string;serviceKey:string},transport:typeof fetch=fetch){
 const ref=config.projectRef;
 if(!/^[a-z0-9]{20}$/.test(ref)||ref==="fdkfquvzbswxocyrhduk"||ref!==config.approvedSandboxRef||!config.serviceKey)throw Error("ISOLATED_DATABASE_REQUIRED");
 return async(input:Preflight)=>{
 const response=await transport("https://"+ref+".supabase.co/rest/v1/rpc/txv_sandbox_checkout_preflight",{method:"POST",headers:{apikey:config.serviceKey,Authorization:"Bearer "+config.serviceKey,"Content-Type":"application/json"},body:JSON.stringify(input),redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("CHECKOUT_PREFLIGHT_RPC_FAILED");
 if(await response.json()!=="eligible")throw Error("CHECKOUT_PREFLIGHT_RPC_INVALID");
 return "eligible" as const;
 };
}
