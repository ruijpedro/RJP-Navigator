import {nearest,normalize,projectCorridor} from './ipSpatial.mjs';
export const roadKey=r=>JSON.stringify([r.name,r.detail,r.points[0],r.points.at(-1),r.points.length]);
const sy=111195,sx=sy*Math.cos(39.5*Math.PI/180),xy=([lat,lng])=>[lng*sx,lat*sy];
export const roadControls=[{road:'EN109',section:'E931',pk:140226,lat:39.976051,lng:-8.797873},{road:'EN109',section:'E931',pk:140287,lat:39.975520,lng:-8.797690}];
export function buildRoadAnchors(roads,controls=roadControls){
 const groups={};
 for(const c of controls){
 const candidates=roads.filter(r=>r.points?.length>1&&normalize([r.name,r.sourceAttributes?.roadnumber,r.sourceAttributes?.road1,r.sourceAttributes?.road2].join(' ')).replace(/\s/g,'').includes(normalize(c.road).replace(/\s/g,'')));
 const hit=nearest(c,candidates);if(!hit||hit.distance>15)continue;
 const p=projectCorridor(xy([c.lat,c.lng]),hit.item.points.map(xy));if(!p||p.distance>15)continue;
 const key=roadKey(hit.item);(groups[key]??=[]).push({pk:c.pk,chainage:p.chainage,section:c.section,source:'Referência cadastral IP — por validar'});
 }
 const result={};
 for(const [key,list] of Object.entries(groups)){
 list.sort((a,b)=>a.chainage-b.chainage);
 if(list.length<2||new Set(list.map(a=>a.section)).size!==1)continue;
 const delta=list.slice(1).map((b,i)=>b.pk-list[i].pk);
 if(!(delta.every(d=>d>0)||delta.every(d=>d<0)))continue;
 if(list.slice(1).some((b,i)=>{const d=b.chainage-list[i].chainage;const ratio=d/Math.abs(delta[i]);return d<5||ratio<0.8||ratio>1.2;}))continue;
 result[key]=list;
 }
 return result;
}
