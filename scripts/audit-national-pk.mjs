import {readFile,writeFile} from 'node:fs/promises';
import {mergeControlPoints} from '../src/lib/control-points.js';
import {calibrateReferences,makeRoute,idForLine} from '../src/lib/national.js';
import {diagnoseIterations} from '../src/lib/pk-audit.mjs';
import {buildRoadAnchors} from '../src/lib/road-controls.mjs';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const network=await read('public/data/rede-ferroviaria-nacional.json');
const refs=await read('public/data/referencias-pk-rfn.json');
const roads=await read('public/data/ip/road.json');
const controls=mergeControlPoints();
const rail=[];
for(const line of network.linhas)for(const [i,seg] of (line.segmentos||[]).entries()){
 if(!seg.coords||seg.coords.length<2)continue;
 const anchors=[...(controls[idForLine(line.nome)]||[]),...(refs.lines?.[line.nome+'|'+i]||[])];
 let route;try{route=makeRoute(seg.coords,'IP');}catch(e){rail.push({line:line.nome,segment:i,ready:false,status:'geometry-rejected',reason:e.message});continue;}
 const cal=calibrateReferences(route,anchors);
 const report=diagnoseIterations((cal.anchors||[]).map(a=>({...a,chainage:a.along})));
 rail.push({line:line.nome,segment:i,ready:cal.ready,span:cal.span||null,reason:cal.reason||null,...report.baseline,suspectCount:report.trials.length});
}
const road=Object.entries(buildRoadAnchors(roads)).map(([key,anchors])=>({key,...diagnoseIterations(anchors).baseline}));
const report={schema:1,rail,road,summary:{railSegments:rail.length,railCalibrated:rail.filter(x=>x.ready).length,railCrossChecked:rail.filter(x=>x.ready&&x.status==='cross-checked').length,roadCalibrated:road.length,roadCrossChecked:road.filter(x=>x.status==='cross-checked').length}};
await writeFile('public/data/pk-audit.json',JSON.stringify(report));
console.log(JSON.stringify(report.summary));
