import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('home-preview.html','utf8');
const root=fs.readFileSync('index.html','utf8');
assert.match(root,/href="\/join\.html"/);assert.match(root,/>TRIXOVEL</);
assert.match(root,/<meta name="robots" content="index,follow">/);
assert.match(root,/<link rel="canonical" href="https:\/\/trixovel\.com\/">/);
assert.doesNotMatch(root,/<meta[^>]*name="robots"[^>]*noindex/);
const sitemap=fs.readFileSync('sitemap.xml','utf8');
assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),['https://trixovel.com/', ...['fees.html','listing-guide.html','how-to-spot-a-fake-pokemon-card.html','pokemon-card-numbers-explained.html','sar-sir-ar-difference.html','privacy.html','terms.html','refund.html','support.html'].map(page=>'https://trixovel.com/'+page)]);
assert.match(fs.readFileSync('robots.txt','utf8'),/Sitemap: https:\/\/trixovel\.com\/sitemap\.xml/);
for(const page of ['join.html','reset-password.html','collection-preview.html','packs-live-preview.html','home-preview.html'])assert.match(fs.readFileSync(page,'utf8'),/noindex,nofollow/);
for(const page of ['fees.html','listing-guide.html','sar-sir-ar-difference.html','how-to-spot-a-fake-pokemon-card.html','pokemon-card-numbers-explained.html']){
 const content=fs.readFileSync(page,'utf8');assert.match(content,/<meta name="robots" content="index,follow">/);
 assert.ok(content.includes('<link rel="canonical" href="https://trixovel.com/'+page+'">'));
 assert.doesNotMatch(content,/cardora-rose\.vercel\.app/);
}

assert.doesNotMatch(root,/crqqockaetgacddxkqpb/);
const sql=fs.readFileSync('supabase/drafts/CARDORA_DRAFT_community_snapshot.sql','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
assert.match(html,/href="https:\/\/cardora-rose\.vercel\.app\/join\.html"/);
assert.match(html,/noindex,nofollow/);
assert.match(sql,/enable row level security/);
assert.match(sql,/security invoker/);
assert.match(sql,/grant select on public\.cardora_community_snapshot to anon, authenticated/);
assert.match(sql,/revoke all on function cardora_metrics_private\.refresh_community_snapshot\(\) from public, anon, authenticated/);
const elements=new Map();
const get=id=>{if(!elements.has(id))elements.set(id,{textContent:'',setAttribute(){},addEventListener(){}});return elements.get(id)};
const document={hidden:true,documentElement:{},querySelectorAll:()=>[],getElementById:get,addEventListener(){}};
let interval;
const context=vm.createContext({document,Intl,Date,AbortController,setTimeout,clearTimeout,setInterval:(fn,ms)=>{interval=ms},fetch:()=>{throw Error('network forbidden in offline test')}});
vm.runInContext(script,context);
assert.equal(interval,60000);
const now=Date.parse('2026-11-25T16:00:02Z');
const row={registered_members:3,verified_members:2,new_today:1,day_myt:'2026-11-26',measured_at:'2026-11-25T16:00:00Z'};
context.row=row;context.now=now;
const valid=()=>vm.runInContext('validSnapshot(row,now)',context);
assert.equal(valid(),true);
for(const patch of [{registered_members:-1},{verified_members:4},{new_today:4},{registered_members:'3'},{day_myt:'2026-11-25'},{measured_at:'2026-11-25T15:50:00Z'},{measured_at:'2026-11-25T16:01:00Z'}]){
context.row={...row,...patch};assert.equal(valid(),false,JSON.stringify(patch));}
vm.runInContext('renderStats()',context);
for(const id of ['members','verified','today'])assert.equal(get(id).textContent,'—');

const rootScripts=[...root.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const metrics=['views','network','reward-progress'];
const flush=()=>new Promise(resolve=>setImmediate(resolve));
for(const metric of metrics){
 const source=rootScripts.find(x=>x.includes('environment+"-'+metric+'"'));
 assert.ok(source,metric+' public aggregate script');
 for(const origin of ['https://trixovel.com','https://untrusted.example.invalid']){
  const nodes=new Map(),calls=[],intervals=[];
  const get=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',removeAttribute(k){delete this[k]}});return nodes.get(id)};
  let payload={environment:'production',total_views:12,today_views:2,verified_sellers:3,verified_partners:4,active_sellers:5,target_sellers:100,rewards_unlocked:false};
  const ctx=vm.createContext({location:{origin},document:{visibilityState:'visible',getElementById:get,addEventListener(){}},window:{addEventListener(){}},AbortSignal,setInterval:(fn,ms)=>{assert.equal(ms,60000);intervals.push(fn)},fetch:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>payload}}});
  vm.runInContext(source,ctx);await flush();
  if(origin!=='https://trixovel.com'){assert.equal(calls.length,0);continue;}
  assert.equal(calls.length,1);assert.equal(calls[0].url,'https://fdkfquvzbswxocyrhduk.supabase.co/functions/v1/txv-production-'+metric);
  assert.equal(calls[0].options.credentials,'omit');assert.equal(calls[0].options.cache,'no-store');assert.equal(calls[0].options.headers,undefined);
  const id=({views:'txvTotalViews',network:'txvVerifiedSellers','reward-progress':'txvActiveProgress'})[metric];
  assert.equal(get(id).textContent,({views:'12',network:'3','reward-progress':'5 / 100'})[metric]);
  payload={...payload,environment:'preview'};intervals[0]();await flush();assert.match(get(id).textContent,/^—/);
  payload={...payload,environment:'production',total_views:-1,verified_sellers:-1,active_sellers:-1};intervals[0]();await flush();assert.match(get(id).textContent,/^—/);
 }
}
const languageScript=rootScripts.find(x=>x.includes('function setLang(next)'));assert.ok(languageScript);
const langNodes=new Map(),saved=new Map();
const el=id=>{if(!langNodes.has(id))langNodes.set(id,{setAttribute(){},addEventListener(){}});return langNodes.get(id)};
const langDoc={documentElement:{},getElementById:el,querySelectorAll:()=>[]};
const langCtx=vm.createContext({document:langDoc,localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)}});
vm.runInContext(languageScript,langCtx);
for(const [locale,expected] of [['en','en-US'],['zh','zh-Hans'],['ms','en-US'],['th','en-US']]){vm.runInContext('setLang('+JSON.stringify(locale)+')',langCtx);assert.equal(langDoc.documentElement.lang,expected);}
console.log('PASS: current public aggregate isolation, invalid data fallback and bilingual homepage');
