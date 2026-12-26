import test from 'node:test';
import assert from 'node:assert/strict';
import {buildIntake,createIntakeSubmit} from './intake-validation.mjs';
const valid={kind:'seller',name:'Example',region:'MY',categories:'Cards',consent:true};
test('allowlist excludes owner and approval fields',()=>{const p=buildIntake({...valid,owner_id:'other',status:'accepted',role:'admin'},'test-v1');assert.equal(p.name,'Example');for(const k of ['owner_id','status','role'])assert.equal(Object.hasOwn(p,k),false)});
test('reject missing consent and unsupported role',()=>{assert.throws(()=>buildIntake({...valid,consent:false},'test-v1'));assert.throws(()=>buildIntake({...valid,kind:'admin'},'test-v1'))});
test('reject invalid and oversized fields',()=>{assert.throws(()=>buildIntake({...valid,name:' '.repeat(5)},'test-v1'));assert.throws(()=>buildIntake({...valid,details:'x'.repeat(801)},'test-v1'));assert.throws(()=>buildIntake({...valid,region:42},'test-v1'))});
test('reject simultaneous submission and unlock after failure',async()=>{let reject;const submit=createIntakeSubmit(()=>new Promise((_,r)=>{reject=r}));const first=submit(valid,'test-v1');await assert.rejects(submit(valid,'test-v1'),/SUBMISSION_IN_PROGRESS/);reject(new Error('network'));await assert.rejects(first,/network/);const next=submit(valid,'test-v1');reject(new Error('retry'));await assert.rejects(next,/retry/)});
