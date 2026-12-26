// Match existing launch intake constraints. No network or role activation.
export function buildIntake(input, consentVersion) {
 if(!input || !['seller','agent'].includes(input.kind)) throw new Error('INVALID_KIND');
 if(input.consent!==true || consentVersion!=='application-v1') throw new Error('CONSENT_REQUIRED');
 const field=(key,min,max)=>{
  const raw=input[key]??'';
  if(typeof raw!=='string'||/[\u0000-\u001f\u007f-\u009f]/u.test(raw)) throw new Error('INVALID_'+key.toUpperCase());
  const value=raw.trim(),len=[...value].length;
  if(len<min||len>max) throw new Error('INVALID_'+key.toUpperCase());
  return value;
 };
 const contact=field('contact',3,160);
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/u.test(contact)) throw new Error('INVALID_CONTACT');
 return {kind:input.kind==='agent'?'partner':'seller',name:field('name',2,80),region:field('region',2,60),contact,categories:field('categories',2,160),details:field('details',0,500),consent_version:consentVersion};
}
export function createIntakeSubmit(send){
 let busy=false;
 return async(input,version)=>{
  if(busy) throw new Error('SUBMISSION_IN_PROGRESS');
  const payload=buildIntake(input,version);
  busy=true;
  try{return await send(payload)}finally{busy=false}
 };
}
// Server RLS and unique constraint remain authoritative.
