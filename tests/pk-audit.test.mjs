import test from 'node:test';import assert from 'node:assert/strict';import {auditReferences,diagnoseIterations} from '../src/lib/pk-audit.mjs';
const points=Array.from({length:5},(_,i)=>({pk:1000+i*100,chainage:i*100}));
test('two controls are not independently validated',()=>assert.equal(auditReferences(points.slice(0,2)).status,'unvalidated'));
test('linear controls cross-check',()=>assert.equal(auditReferences(points).maxError,0));
test('anomaly is diagnosed without deleting original',()=>{const p=points.map((x,i)=>i===2?{...x,pk:x.pk+60}:x);const r=diagnoseIterations(p);assert.equal(r.baseline.status,'review');assert.equal(r.accepted.length,5);assert.ok(r.trials.length);});
test('reversed chainage supported; discontinuity rejected',()=>{assert.equal(auditReferences(points.map(p=>({...p,pk:3000-p.pk}))).status,'cross-checked');assert.equal(auditReferences([points[0],points[2],{pk:900,chainage:300}]).status,'incoherent');});
