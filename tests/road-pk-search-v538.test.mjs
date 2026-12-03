import test from 'node:test';
import assert from 'node:assert/strict';
import {searchRoadPK} from '../src/lib/road-pk-search.mjs';
import {roadKey} from '../src/lib/road-controls.mjs';
const a={name:'EN109',detail:'A',points:[[39,-9],[39.01,-9]]};
const b={name:'EN109',detail:'B',points:[[39.02,-9],[39.03,-9]]};
const refs=[{pk:140000,chainage:0},{pk:141000,chainage:1000}];
test('search finds calibrated second segment',()=>{const r=searchRoadPK([a,b],{[roadKey(b)]:refs},'140+287');assert.equal(r.status,'found');assert.equal(r.matches[0].segment,b);});
test('refuses extrapolation and ambiguous matches',()=>{assert.equal(searchRoadPK([a],{[roadKey(a)]:refs},'142').status,'unavailable');assert.equal(searchRoadPK([a,b],{[roadKey(a)]:refs,[roadKey(b)]:refs},'140,287').status,'ambiguous');});
test('rejects malformed PK',()=>assert.equal(searchRoadPK([a],{},'140+2').status,'invalid'));

test('rejects calibration beyond physical segment',()=>assert.equal(searchRoadPK([a],{[roadKey(a)]:[{pk:140000,chainage:0},{pk:142000,chainage:2000}]},'140,100').status,'unavailable'));
test('rejects null reference and unsafe integer',()=>{assert.equal(searchRoadPK([a],{[roadKey(a)]:[null,...refs]},'140,100').status,'unavailable');assert.equal(searchRoadPK([a],{},'999999999999999999999').status,'invalid');});
