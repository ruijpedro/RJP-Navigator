import test from 'node:test';
import assert from 'node:assert/strict';
import {closestRailwayGPS} from '../src/lib/gps-nearest.js';
const coords=[[39,-9],[39.01,-9]];
const network={linhas:[{nome:'Linha do Oeste',segmentos:[{coords}]}]};
const opts={customAnchors:{oeste:[{pk:10000,position:'start'},{pk:11112,position:'end'}]}};
test('clear corridor retains calibrated PK',()=>assert.notEqual(closestRailwayGPS({lat:39.005,lng:-9,acc:8},network,opts).nearest.pk,null));
test('poor GPS suppresses PK',()=>assert.equal(closestRailwayGPS({lat:39.005,lng:-9,acc:150},network,opts).nearest.pk,null));
test('parallel railway suppresses ambiguous PK',()=>{
 const n={linhas:[...network.linhas,{nome:'Linha do Norte',segmentos:[{coords:[[39,-8.9999],[39.01,-8.9999]]}]}]};
 const r=closestRailwayGPS({lat:39.005,lng:-9,acc:10},n,opts);
 assert.equal(r.ambiguous,true);assert.equal(r.nearest.pk,null);
});
