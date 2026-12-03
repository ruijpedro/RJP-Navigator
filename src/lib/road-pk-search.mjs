import {roadKey} from './road-controls.mjs';
export function searchRoadPK(segments,anchors,input){
 const raw=String(input).trim();
 if(!/^\d+(?:[,.]\d{1,3}|\+\d{3})?$/.test(raw))return {status:'invalid'};
 const pk=Math.round(Number(raw.replace(/[,+]/,'.'))*1000),matches=[];
 if(!Number.isSafeInteger(pk))return {status:'invalid'};
 for(const segment of segments){
  const list=anchors[roadKey(segment)]||[];
  if(list.length<2||list.some(a=>!a||!Number.isFinite(a.pk)||a.pk<0||!Number.isFinite(a.chainage)))continue;
  const ds=list.slice(1).map((b,i)=>b.pk-list[i].pk);
  if(!(ds.every(d=>d>0)||ds.every(d=>d<0)))continue;
  if(list.some((a,i)=>a.chainage<0||(i&&a.chainage<=list[i-1].chainage)))continue;
  const pair=list.slice(1).map((b,i)=>[list[i],b]).find(([a,b])=>pk>=Math.min(a.pk,b.pk)&&pk<=Math.max(a.pk,b.pk));
  if(!pair)continue;
  const [a,b]=pair;let remaining=a.chainage+(b.chainage-a.chainage)*(pk-a.pk)/(b.pk-a.pk);
  const sy=111195,sx=sy*Math.cos(39.5*Math.PI/180);
  const length=segment.points.slice(1).reduce((sum,q,i)=>{const p=segment.points[i];return sum+Math.hypot((q[0]-p[0])*sy,(q[1]-p[1])*sx);},0);
  if(!Number.isFinite(length)||list.at(-1).chainage>length+0.01)continue;
  for(let i=1;i<segment.points.length;i++){
   const p=segment.points[i-1],q=segment.points[i],d=Math.hypot((q[0]-p[0])*sy,(q[1]-p[1])*sx);
   if(d>0&&remaining>=0&&remaining<=d){const t=remaining/d;matches.push({segment,point:[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]});break;}
   remaining-=d;
  }
 }
 return {status:matches.length===1?'found':matches.length?'ambiguous':'unavailable',matches};
}
