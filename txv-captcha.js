/* Explicit preview and production origins; single-use challenge. No server secret. */
(()=>{'use strict';
const origins=new Set(['https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app','https://trixovel.com','https://cardora-git-draft-txv-neon-wine-20261209-pokemon-treasure.vercel.app']);
let busy=false;
const labels={en:['Security verification','Cancel','Verification failed. Please try again.'],zh:['人机安全验证','取消','验证失败，请重试。'],ms:['Pengesahan keselamatan','Batal','Pengesahan gagal. Cuba lagi.'],th:['การยืนยันความปลอดภัย','ยกเลิก','การยืนยันล้มเหลว โปรดลองอีกครั้ง']};
window.txvCaptcha=async function(){
if(!origins.has(location.origin)||busy)throw Error('CAPTCHA_UNAVAILABLE');
busy=true;
try{
const start=Date.now();
while(!window.turnstile?.render){if(Date.now()-start>12000)throw Error('CAPTCHA_LOAD_FAILED');await new Promise(r=>setTimeout(r,100));}
return await new Promise((resolve,reject)=>{
const l=labels[document.documentElement.lang.slice(0,2)]||labels.en;
const d=document.createElement('dialog'), h=document.createElement('h2'), host=document.createElement('div'), cancel=document.createElement('button');
h.textContent=l[0];d.setAttribute('aria-label',l[0]);cancel.textContent=l[1];cancel.type='button';
cancel.style.setProperty('background','#E5FF00','important');
cancel.style.setProperty('color','#21151F','important');
d.style.cssText='max-width:calc(100vw - 24px);padding:16px;background:#291820;color:#fff4eb;border:1px solid #ab8745;border-radius:14px;box-sizing:border-box';
host.style.cssText='width:100%;min-width:0';
d.append(h,host,cancel);document.body.append(d);
let id, timer, done=false;
function finish(token,reason='CAPTCHA_FAILED'){if(done)return;done=true;clearTimeout(timer);try{if(id!==undefined)window.turnstile.remove(id)}catch{}d.remove();if(token)resolve(token);else reject(Error(reason));}
cancel.onclick=()=>finish(null,'CAPTCHA_CANCELLED');d.addEventListener('cancel',e=>{e.preventDefault();finish()});
timer=setTimeout(()=>finish(null,'CAPTCHA_TIMEOUT'),120000);
try{d.showModal();id=window.turnstile.render(host,{sitekey:'0x4AAAAAAGikd2cZddZhpR-o',theme:'dark',size:'flexible',callback:t=>finish(t),'error-callback':()=>finish(null,'CAPTCHA_PROVIDER_ERROR'),'expired-callback':()=>finish(null,'CAPTCHA_EXPIRED'),'timeout-callback':()=>finish(null,'CAPTCHA_TIMEOUT')});}catch{finish();}
});
}finally{busy=false;}
};
})();
