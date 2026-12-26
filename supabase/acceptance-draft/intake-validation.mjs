// Pure validation aligned with existing launch intake constraints.
export function buildIntake(input, consentVersion) {
  if (!input || !['seller','agent'].includes(input.kind)) throw new Error('INVALID_KIND');
  if (input.consent !== true || consentVersion !== 'application-v1') throw new Error('CONSENT_REQUIRED');
  const field=(key,min,max)=>{
    const value=input[key] ?? '';
    if(typeof value !== 'string' || /[\x00-\x1f\x7f]/.test(value)) throw new Error('INVALID_'+key.toUpperCase());
    const clean=value.trim(), length=Array.from(clean).length;
    if(length<min||length>max) throw new Error('INVALID_'+key.toUpperCase());
    return clean;
  };
  const contact=field('contact',3,160);
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)) throw new Error('INVALID_CONTACT');
  return {kind:input.kind==='agent'?'partner':'seller',name:field('name',2,80),region:field('region',2,60),contact,categories:field('categories',2,160),details:field('details',0,500),consent_version:consentVersion};
}
export function createIntakeSubmit(send) {
  let busy=false;
  return async (input,version)=>{
    if(busy) throw new Error('SUBMISSION_IN_PROGRESS');
    const payload=buildIntake(input,version);
    busy=true;
    try { return await send(payload); } finally { busy=false; }
  };
}
// Client validation only. Server must enforce authorization and consent.
