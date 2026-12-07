type Binding={p_order:string;p_account:string;p_session:string;p_item:number;p_shipping:number;p_agent:boolean};
export function sandboxCheckoutBinder(config:{projectRef:string;approvedSandboxRef:string;serviceKey:string},transport:typeof fetch=fetch){
 const ref=config.projectRef;
 if(!/^[a-z0-9]{20}$/.test(ref)||ref==="fdkfquvzbswxocyrhduk"||ref!==config.approvedSandboxRef||!config.serviceKey)throw Error("ISOLATED_DATABASE_REQUIRED");
 return async(binding:Binding)=>{
 const response=await transport("https://"+ref+".supabase.co/rest/v1/rpc/txv_sandbox_checkout_bind",{method:"POST",headers:{apikey:config.serviceKey,Authorization:"Bearer "+config.serviceKey,"Content-Type":"application/json"},body:JSON.stringify(binding),redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("CHECKOUT_BIND_RPC_FAILED");
 const status=await response.json();
 if(status!=="bound"&&status!=="already_bound")throw Error("CHECKOUT_BIND_RPC_INVALID");
 return status as "bound"|"already_bound";
 };
}
