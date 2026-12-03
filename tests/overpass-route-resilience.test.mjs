import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchOverpass} from '../src/lib/osm.js';
test('XML response falls back to another mirror',async()=>{
 let calls=0;
 const result=await fetchOverpass('[out:json];out;',async()=>{
  calls++;
  if(calls===1)return {ok:true,headers:{get:()=> 'application/xml'},json:async()=>{throw Error('XML');}};
  return {ok:true,headers:{get:()=> 'application/json'},json:async()=>({elements:[{id:1}]})};
 });
 assert.equal(calls,2);assert.equal(result.elements.length,1);
});
test('Invalid JSON on every mirror produces a controlled error',async()=>{
 await assert.rejects(fetchOverpass('[out:json];out;',async()=>({ok:true,json:async()=>{throw new SyntaxError('Unexpected token <');}})),/JSON esperado/);
});
test('Partial runtime error is rejected',async()=>{
 await assert.rejects(fetchOverpass('[out:json];out;',async()=>({ok:true,json:async()=>({elements:[],remark:'runtime error: timeout'})})),/timeout/);
});
