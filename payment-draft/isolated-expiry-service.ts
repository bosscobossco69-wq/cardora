import {retrieveExpiredSandboxSession} from "./stripe-expiry-client.ts";
type Binding={orderId:string;accountId:string;sessionId:string;amountSen:number};
type Config=Parameters<typeof retrieveExpiredSandboxSession>[0];
// Internal worker only. Lookup and release must use trusted isolated database credentials.
// Never expose a release endpoint accepting browser-supplied account or session IDs.
export function isolatedExpiryService(config:Config,deps:{
 lookup:(orderId:string)=>Promise<Binding|null>;
 release:(verified:{orderId:string;accountId:string;sessionId:string})=>Promise<unknown>;
},transport:typeof fetch=fetch){
 return async(orderId:string)=>{
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId))throw Error("INVALID_ORDER");
  const binding=await deps.lookup(orderId);
  if(!binding||binding.orderId!==orderId)throw Error("BINDING_NOT_FOUND");
  const verified=await retrieveExpiredSandboxSession(config,binding,transport);
  const status=await deps.release(verified);
  if(status!=="released"&&status!=="already_released")throw Error("RELEASE_FAILED");
  return status;
 };
}
