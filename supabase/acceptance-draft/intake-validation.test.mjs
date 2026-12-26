import test from 'node:test';
import assert from 'node:assert/strict';
import {buildIntake,createIntakeSubmit} from './intake-validation.mjs';
const v={kind:'seller',name:'Example',region:'MY',contact:'test@example.invalid',categories:'Cards',consent:true},version='application-v1';
test('allowlist',()=>{const p=buildIntake({...v,owner_id:'other',status:'accepted',role:'admin'},version);assert.equal(p.name,'Example');for(const k of ['owner_id','status','role'])assert.equal(Object.hasOwn(p,k),false)});
test('agent maps to partner',()=>assert.equal(buildIntake({...v,kind:'agent'},version).kind,'partner'));
test('consent and kind',()=>{for(const x of [{consent:false},{kind:'admin'}])assert.throws(()=>buildIntake({...v,...x},version));assert.throws(()=>buildIntake(v,'old'))});
test('database boundaries',()=>{for(const [key,value] of [['name','x'],['name','x'.repeat(81)],['region','x'.repeat(61)],['categories','x'.repeat(161)],['details','x'.repeat(501)],['contact','123456'],['contact',''],['details','a\nb']])assert.throws(()=>buildIntake({...v,[key]:value},version));assert.equal(buildIntake({...v,name:'x'.repeat(80),details:'x'.repeat(500)},version).details.length,500)});
test('concurrent submission and retry',async()=>{let reject;const submit=createIntakeSubmit(()=>new Promise((_,r)=>{reject=r}));const first=submit(v,version);await assert.rejects(submit(v,version),/SUBMISSION_IN_PROGRESS/);reject(new Error('network'));await assert.rejects(first,/network/);const next=submit(v,version);reject(new Error('retry'));await assert.rejects(next,/retry/)});
