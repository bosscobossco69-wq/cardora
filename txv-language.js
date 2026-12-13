(()=>{'use strict';
const key='trixovel-language',pref='txv-language-preference';
let saved;try{saved=localStorage.getItem(pref)||localStorage.getItem(key);if(saved&&!['en','zh'].includes(saved))saved='en';if(saved)localStorage.setItem(key,saved)}catch{}
document.addEventListener('DOMContentLoaded',()=>{
const labels={en:'English',zh:'简体中文'};
const native=document.querySelector('select#languageSelect,select#language');
const ids={en:['en','langEn','feeEn'],zh:['zh','langZh','feeZh'],ms:['ms','langMs'],th:['th','langTh']};
const buttons={};for(const l of Object.keys(labels)){const b=document.querySelector('button[data-lang="'+l+'"]')||ids[l].map(id=>document.getElementById(id)).find(e=>e&&e.tagName==='BUTTON');if(b)buttons[l]=b;}
if(!native&&!Object.keys(buttons).length)return;
for(const l of ['ms','th']){for(const id of ids[l]){const b=document.getElementById(id);if(b){b.hidden=true;b.disabled=true;}}for(const b of document.querySelectorAll('button[data-lang="'+l+'"]')){b.hidden=true;b.disabled=true;}}
const select=native||document.createElement('select');
if(native){for(const o of [...native.options])if(!['en','zh'].includes(o.value))o.remove();if(!['en','zh'].includes(native.value))native.value='en';}
select.classList.add('txv-language-control');select.setAttribute('aria-label','Language / 语言 / Bahasa / ภาษา');
if(!native){for(const [l,b] of Object.entries(buttons)){b.classList.add('txv-language-legacy');if(!b.disabled&&!b.hidden)select.add(new Option(labels[l],l));}document.body.append(select);}
let current;try{current=localStorage.getItem(key)}catch{}
if(!native){select.value=[...select.options].some(o=>o.value===current)?current:'en';select.addEventListener('change',()=>{buttons[select.value]?.click()});}
select.addEventListener('change',()=>{try{localStorage.setItem(pref,select.value)}catch{}});
try{if(saved)localStorage.setItem(pref,saved);else if(current)localStorage.setItem(pref,current)}catch{}

// Shared public header; retain original language handlers.
const bar=document.createElement('div');bar.id='txvSharedHeader';
const toggle=document.createElement('button');toggle.type='button';toggle.id='txvSharedToggle';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','txvSharedMenu');toggle.setAttribute('aria-label','Menu');toggle.innerHTML='<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path d="M5 10H27M5 21H19" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
const brand=document.createElement('a');brand.href='/';brand.className='txv-shared-wordmark';brand.textContent='TRIXOVEL';
const menu=document.createElement('nav');menu.id='txvSharedMenu';menu.hidden=true;
const items=[['/','Home','首页','Utama','หน้าหลัก'],['/collection-preview.html#search','Card search','卡牌查询','Carian kad','ค้นหาการ์ด'],['/collection-preview.html#saved','My collection','我的收藏','Koleksi saya','คอลเลกชันของฉัน'],['/collection-preview.html#card-guide','Card verification','卡牌鉴别','Semakan kad','ตรวจสอบการ์ด'],['/packs-live-preview.html','Packs & live','卡包与直播','Pek & langsung','แพ็กและไลฟ์'],['/join.html','My Account / Sellers / Partners','账户 / 卖家 / 代理','Akaun / Penjual / Rakan','บัญชี / ผู้ขาย / พันธมิตร']];
function menuLabels(){const i=({en:1,zh:2,ms:3,th:4})[select.value]||1;menu.replaceChildren(...items.map(row=>{const a=document.createElement('a');a.href=row[0];a.textContent=row[i];return a}));}
menuLabels();select.addEventListener('change',menuLabels);
const close=()=>{menu.hidden=true;toggle.setAttribute('aria-expanded','false')};toggle.addEventListener('click',()=>{menu.hidden=!menu.hidden;toggle.setAttribute('aria-expanded',String(!menu.hidden))});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){close();toggle.focus()}});menu.addEventListener('click',close);
bar.append(toggle,brand,select,menu);document.body.prepend(bar);document.body.classList.add('txv-shared-header-active');

});
})();