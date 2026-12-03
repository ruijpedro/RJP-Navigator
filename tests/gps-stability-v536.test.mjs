import test from 'node:test';
import assert from 'node:assert/strict';
import {stabilizeRailFix} from '../src/lib/gps-stability.js';
const fix=line=>({nearest:{line,pk:123,pkLabel:'0,123'}});
test('switch requires three distinct fixes and never reuses old PK',()=>{
 let a=stabilizeRailFix({},fix('A'),1);
 a=stabilizeRailFix(a.state,fix('B'),2);assert.equal(a.result.nearest.pk,null);
 a=stabilizeRailFix(a.state,fix('B'),2);assert.equal(a.state.count,1);
 a=stabilizeRailFix(a.state,fix('B'),3);assert.equal(a.result.nearest.pk,null);
 a=stabilizeRailFix(a.state,fix('B'),4);assert.equal(a.result.nearest.pk,123);
});
test('ambiguity clears history',()=>assert.deepEqual(stabilizeRailFix({line:'A'},{...fix('B'),ambiguous:true},2).state,{}));
