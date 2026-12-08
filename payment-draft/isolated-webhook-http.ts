import {isolatedSandboxWebhookAdapter} from "./isolated-demo-rpc-adapters.ts";
const MAX=1024*1024;
export function webhookHttpHandler(process:(raw:Uint8Array,signature:string)=>Promise<string>){
 return async(req:Request):Promise<Response>=>{
  const reply=(status:number)=>new Response(null,{status,headers:{"Cache-Control":"no-store"}});
  if(req.method!=="POST")return reply(405);
  const signature=req.headers.get("stripe-signature");
  if(!signature||signature.length>8192)return reply(400);
  if(!req.body)return reply(400);
  const reader=req.body.getReader();
  const chunks:Uint8Array[]=[];let size=0;
  try{
   while(true){const {done,value}=await reader.read();if(done)break;
    size+=value.byteLength;if(size>MAX){await reader.cancel();return reply(413);}chunks.push(value);
   }
  }catch{return reply(400);}finally{reader.releaseLock();}
  const raw=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){raw.set(chunk,offset);offset+=chunk.byteLength;}
  try{const result=await process(raw,signature);
   return reply(["recorded","already_paid","ignored"].includes(result)?200:503);
  }catch{return reply(503);}
 };
}
// Configure only on a dedicated sandbox server; never expose credentials to the browser.
export function createIsolatedWebhookHttp(config:{projectUrl:string;serviceKey:string;webhookSecret:string}){
 return webhookHttpHandler(isolatedSandboxWebhookAdapter(config.projectUrl,config.serviceKey,config.webhookSecret));
}
