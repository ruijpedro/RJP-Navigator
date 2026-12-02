import test from 'node:test';import assert from 'node:assert/strict';import {buildRoadAnchors,roadKey} from '../src/lib/road-controls.mjs';import {calibratedPk} from '../src/lib/ipSpatial.mjs';
const road={name:'EN109',detail:'test',points:[[39,-9],[39.001,-9]]};
const controls=[{road:'EN109',section:'test',pk:10000,lat:39,lng:-9},{road:'EN109',section:'test',pk:10111,lat:39.001,lng:-9}];
test('bounded calibration on one road segment',()=>{const a=buildRoadAnchors([road],controls)[roadKey(road)];assert.equal(a.length,2);assert.ok(Math.abs(calibratedPk(a[1].chainage/2,a)-10055.5)<1);assert.equal(calibratedPk(a[1].chainage+1,a),null);});
test('reject mixed sections and wrong road',()=>{assert.deepEqual(buildRoadAnchors([road],[controls[0],{...controls[1],section:'other'}]),{});assert.deepEqual(buildRoadAnchors([{...road,name:'EN1'}],controls),{});});
