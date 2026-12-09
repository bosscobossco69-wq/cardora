(()=>{'use strict';
const key='trixovel-language',pref='txv-language-preference';
let saved;try{saved=localStorage.getItem(pref)||localStorage.getItem(key);if(saved)localStorage.setItem(key,saved)}catch{}
document.addEventListener('DOMContentLoaded',()=>{
const labels={en:'English',zh:'简体中文',ms:'Bahasa Melayu',th:'ไทย'};
const native=document.querySelector('select#languageSelect,select#language');
const ids={en:['en','langEn','feeEn'],zh:['zh','langZh','feeZh'],ms:['ms','langMs'],th:['th','langTh']};
const buttons={};for(const l of Object.keys(labels)){const b=document.querySelector('button[data-lang="'+l+'"]')||ids[l].map(id=>document.getElementById(id)).find(e=>e&&e.tagName==='BUTTON');if(b)buttons[l]=b;}
if(!native&&!Object.keys(buttons).length)return;
const select=native||document.createElement('select');
select.classList.add('txv-language-control');select.setAttribute('aria-label','Language / 语言 / Bahasa / ภาษา');
if(!native){for(const [l,b] of Object.entries(buttons)){b.classList.add('txv-language-legacy');if(!b.disabled&&!b.hidden)select.add(new Option(labels[l],l));}document.body.append(select);}
let current;try{current=localStorage.getItem(key)}catch{}
if(!native){select.value=[...select.options].some(o=>o.value===current)?current:'en';select.addEventListener('change',()=>{buttons[select.value]?.click()});}
select.addEventListener('change',()=>{try{localStorage.setItem(pref,select.value)}catch{}});
try{if(saved)localStorage.setItem(pref,saved);else if(current)localStorage.setItem(pref,current)}catch{}
});
})();