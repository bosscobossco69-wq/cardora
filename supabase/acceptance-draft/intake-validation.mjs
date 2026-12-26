// Pure intake validation; no network, no role activation, no payment.
export function buildIntake(input, consentVersion) {
  if (!input || !['seller','agent'].includes(input.kind)) throw new Error('INVALID_KIND');
  if (input.consent !== true || typeof consentVersion !== 'string' || !consentVersion.trim()) throw new Error('CONSENT_REQUIRED');
  const field=(key,max,required=true)=>{
    const value=input[key] ?? '';
    if(typeof value !== 'string') throw new Error('INVALID_'+key.toUpperCase());
    const clean=value.trim();
    if((required&&!clean)||clean.length>max) throw new Error('INVALID_'+key.toUpperCase());
    return clean;
  };
  return {kind:input.kind,name:field('name',120),region:field('region',100),contact:field('contact',40,false),categories:field('categories',200),details:field('details',800,false),consent_version:consentVersion};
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
// Client guard only: server must enforce verified identity, consent version,
// rate limits and concurrent duplicate prevention before enabling writes.
