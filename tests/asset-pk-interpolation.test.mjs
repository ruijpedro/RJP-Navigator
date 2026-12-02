import test from 'node:test';
import assert from 'node:assert/strict';
import {pointFromPK,locateAssetsByPK} from '../src/lib/gps-nearest.js';
const coords=[[39,-9],[39.01,-9],[39.02,-9]];
const anchors=[{pk:10000,position:'start'},{pk:12000,position:'end'}];
test('interpolate along corridor, never extrapolate',()=>{
 const p=pointFromPK('11+000',coords,anchors);
 assert.ok(p);assert.ok(Math.abs(p.lat-39.01)<1e-8);
 assert.equal(pointFromPK('13+000',coords,anchors),null);
 assert.equal(pointFromPK('11+000',coords,anchors.slice(0,1)),null);
});
test('preserve existing coordinates and label estimates',()=>{
 const result=locateAssetsByPK([{pk:'11+000',lat:'',lng:''},{pk:'13+000'},{pk:'11+000',lat:39.1,lng:-9}],coords,anchors);
 assert.deepEqual(result.map(x=>x.locationStatus),['estimated','unavailable','existing']);
 assert.equal(result[2].lat,39.1);
});
test('support decreasing chainage',()=>{
 const p=pointFromPK('11+000',coords,[{pk:12000,position:'start'},{pk:10000,position:'end'}]);
 assert.ok(p);assert.ok(Math.abs(p.lat-39.01)<1e-8);
});

import {validGPS,deriveAssetLocation,metersBetween} from '../src/lib/rail.js';
test('missing coordinates are not GPS fixes',()=>{assert.equal(validGPS(null,null),false);assert.equal(validGPS('', ''),false);});
test('asset inventory exposes interpolation interval',()=>{const route={coords,length:metersBetween(coords[0],coords[2])};const a=deriveAssetLocation({key:'a',pk:'100+000',lat:null,lng:null},{},{},route);assert.equal(a.gpsStatus,'Estimado pelo traçado');assert.equal(a.referenceGapMeters,170000);});

import {auditCorridorCalibration} from '../src/lib/gps-nearest.js';
test('audit rejects distant controls and reports calibrated span',()=>{const a=auditCorridorCalibration(coords,[{pk:10000,lat:39,lng:-9},{pk:12000,lat:39.02,lng:-9},{pk:13000,lat:40,lng:-9}]);assert.equal(a.calibrated,true);assert.equal(a.coveredPKMeters,2000);assert.equal(a.points[2].accepted,false);assert.equal(a.intervals[0].valid,true);});
