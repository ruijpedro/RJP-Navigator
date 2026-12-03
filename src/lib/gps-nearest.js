/**
 * RJP Navigator V4.2 — identificação automática da ferrovia mais próxima.
 * Todos os cálculos são locais e nunca confundem distância geométrica com PK oficial.
 * A rede contém eixos [latitude, longitude] por linha/segmento.
 */
import {formatPK,parsePK,metersBetween,validGPS} from './rail.js';

const DEFAULT_MAX_GPS_ERROR=120;
const MAX_SNAP_ANCHOR=150;
const rad=Math.PI/180;

export function projectToRail(point,coords){
 if(!validGPS(point?.lat,point?.lng)||!Array.isArray(coords)||coords.length<2)return null;
 const lat=Number(point.lat),lng=Number(point.lng),sx=111195*Math.cos(lat*rad),sy=111195;
 let d=0,best=null;
 for(let i=1;i<coords.length;i++){
  const a=coords[i-1],b=coords[i];
  if(!Array.isArray(a)||!Array.isArray(b)||!validGPS(a[0],a[1])||!validGPS(b[0],b[1]))return null;
  const dx=(b[1]-a[1])*sx,dy=(b[0]-a[0])*sy,px=(lng-a[1])*sx,py=(lat-a[0])*sy;
  const len2=dx*dx+dy*dy,t=len2?Math.max(0,Math.min(1,(dx*px+dy*py)/len2)):0;
  const p={lat:a[0]+(b[0]-a[0])*t,lng:a[1]+(b[1]-a[1])*t};
  const distance=metersBetween([lat,lng],[p.lat,p.lng]),seg=metersBetween(a,b);
  if(!best||distance<best.distance)best={...p,along:d+seg*t,distance};
  d+=seg;
 }
 return best?{...best,routeLength:d}:null;
}

export function anchorPositions(coords,anchors){
 if(!Array.isArray(anchors)||anchors.length<2)return [];
 let length=0;
 for(let i=1;i<coords.length;i++)length+=metersBetween(coords[i-1],coords[i]);
 const refs=[];
 for(const a of anchors){
  const pk=parsePK(a?.pk);
  if(pk==null)continue;
  let along;
  if(a.position==='start')along=0;
  else if(a.position==='end')along=length;
  else{
   if(!validGPS(a.lat,a.lng))continue;
   const projected=projectToRail(a,coords);
   if(!projected||projected.distance>MAX_SNAP_ANCHOR)continue;
   along=projected.along;
  }
  refs.push({pk,along,verified:a.verified===true,source:a.source||''});
 }
 refs.sort((a,b)=>a.along-b.along);
 if(refs.length<2)return [];
 const asc=refs[1].pk>refs[0].pk;
 for(let i=1;i<refs.length;i++){
  const prev=refs[i-1],now=refs[i];
  if(now.along-prev.along<3||(asc?now.pk<=prev.pk:now.pk>=prev.pk))return [];
  const ratio=(now.along-prev.along)/Math.abs(now.pk-prev.pk);
  // References with physically implausible ratio are not suitable for PK interpolation.
  if(ratio<0.55||ratio>1.6)return [];
 }
 return refs;
}

export function pkFromPosition(along,references){
 if(!Array.isArray(references)||references.length<2||!Number.isFinite(along))return null;
 if(along<references[0].along||along>references.at(-1).along)return null;
 for(let i=1;i<references.length;i++){
  const a=references[i-1],b=references[i];
  if(along<=b.along){
   const t=(along-a.along)/(b.along-a.along);
   const pk=Math.round(a.pk+(b.pk-a.pk)*t);
   return {pk,pkLabel:formatPK(pk),calibrationStatus:(a.verified&&b.verified)?'Entre referências verificadas':'Estimado entre referências',referenceGapMeters:Math.abs(b.pk-a.pk),referenceSources:[a.source,b.source]};
  }
 }
 return null;
}

const normalize=(v)=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const lineId=name=>{
 const n=normalize(name);
 const overrides={linhadoeste:'oeste',linhadooeste:'oeste',linhadonorte:'norte',linhadominho:'minho',linhadodouro:'douro',linhadecascais:'cascais',linhadecintura:'cintura',linhadosul:'sul',linhadoalgarve:'algarve',linhadabeiraalta:'beira-alta',linhadabeirabaixa:'beira-baixa'};
 return overrides[n]||null;
};

// Immutable bundled geometry: cache bounds by coordinate array identity.
const boundsCache=new WeakMap();
function lowerBound(point,coords){
 let b=boundsCache.get(coords);
 if(!b){
  b=[Infinity,Infinity,-Infinity,-Infinity];
  for(const p of coords){
   if(!Array.isArray(p)||!validGPS(p[0],p[1]))return 0;
   b[0]=Math.min(b[0],p[0]);b[1]=Math.min(b[1],p[1]);
   b[2]=Math.max(b[2],p[0]);b[3]=Math.max(b[3],p[1]);
  }
  boundsCache.set(coords,b);
 }
 // Latitude-only lower bound is conservative even for longitudes far away.
 return Math.max(0,b[0]-point.lat,point.lat-b[2])*110000;
}
/** Find nearest line independent from PK, then interpolate only where anchors permit it. */
export function closestRailwayGPS(point,network,{presets={},customAnchors={},referenceSets={},extraRoutes=[]}={}){
 if(!validGPS(point?.lat,point?.lng))return {error:'Localização GPS inválida.'};
 const accuracy=point.acc==null||point.acc===''?NaN:Number(point.acc);
 const hits=[];
 const data=(network?.linhas||[]).flatMap(line=>(line.segmentos||[]).map((seg,i)=>({name:line.nome,index:i,coords:seg.coords,source:'Rede Ferroviária Nacional'})));
 const lines=[...data,...extraRoutes].filter(x=>Array.isArray(x.coords)&&x.coords.length>=2)
  .map(item=>({item,bound:lowerBound(point,item.coords)})).sort((a,b)=>a.bound-b.bound);
 let bestDistance=Infinity;
 for(const {item,bound} of lines){
  // Maximum ambiguity window is 150 m; keep every possible alternative.
  if(bound>bestDistance+150)break;
  if(!item.coords?.length||item.coords.length<2)continue;
  const projected=projectToRail(point,item.coords);
  if(!projected)continue;
  bestDistance=Math.min(bestDistance,projected.distance);
  hits.push({...projected,line:item.name,segmentIndex:item.index,source:item.source||'Traçado local',coords:item.coords,calibration:item.calibration});
 }
 if(!hits.length)return {error:'A cartografia nacional ainda não contém eixos para localizar uma linha.'};
 hits.sort((a,b)=>a.distance-b.distance);
 // Distinct line names only: overlapping segments of one line are not an ambiguity.
 const unique=[];const seen=new Set();
 for(const a of hits){const key=normalize(a.line);if(seen.has(key))continue;seen.add(key);unique.push(a);}
 const winner=unique[0];const akey=`${winner.line}|${winner.segmentIndex}`;
 const manual=customAnchors[lineId(winner.line)]||[];
 const anchors=winner.calibration|| (manual.length>=2?manual:(referenceSets[akey]?.length>=2?referenceSets[akey]:presets[akey]?.anchors||[]));
 const refs=anchorPositions(winner.coords,anchors);
 const candidatePK=winner.distance<=2000?pkFromPosition(winner.along,refs):null;
 const threshold=Math.max(40,Number.isFinite(accuracy)?Math.min(accuracy,100)*1.5:40);
 const alternatives=unique.slice(1).filter(c=>c.distance-winner.distance<=threshold).slice(0,3).map(c=>({line:c.line,distance:Math.round(c.distance)}));
 const poorGPS=Number.isFinite(accuracy)&&accuracy>DEFAULT_MAX_GPS_ERROR;
 const ambiguous=alternatives.length>0;
 const pkInfo=ambiguous||poorGPS?null:candidatePK;
 const reason=ambiguous?'PK suspenso: linhas próximas indistinguíveis':poorGPS?'PK suspenso: precisão GPS reduzida':winner.distance>2000?'PK indisponível: afastado da ferrovia':'PK indisponível: faltam referências quilométricas';
 const near={line:winner.line,segmentIndex:winner.segmentIndex,lat:winner.lat,lng:winner.lng,offsetMeters:Math.round(winner.distance),source:winner.source,pk:pkInfo?.pk??null,pkLabel:pkInfo?.pkLabel??null,calibrationStatus:pkInfo?.calibrationStatus||reason,referenceGapMeters:pkInfo?.referenceGapMeters??null};
 return {nearest:near,alternatives,ambiguous:alternatives.length>0,accuracyMeters:Number.isFinite(accuracy)?Math.round(accuracy):null,gpsQuality:Number.isFinite(accuracy)&&accuracy>DEFAULT_MAX_GPS_ERROR?'GPS com precisão reduzida':'GPS disponível',farFromRail:winner.distance>2000};
}

// Inverse linear referencing on a calibrated corridor. Never extrapolate.
export function pointFromPK(pkValue,coords,anchors){
 const pk=parsePK(pkValue),refs=anchorPositions(coords,anchors);
 if(pk==null||refs.length<2)return null;
 for(let i=1;i<refs.length;i++){
  const a=refs[i-1],b=refs[i];
  if(pk<Math.min(a.pk,b.pk)||pk>Math.max(a.pk,b.pk))continue;
  const along=a.along+(b.along-a.along)*(pk-a.pk)/(b.pk-a.pk);
  let d=0;
  for(let j=1;j<coords.length;j++){
   const x=coords[j-1],y=coords[j],len=metersBetween(x,y);
   if(len>0&&along<=d+len+1e-6){
    const t=Math.max(0,Math.min(1,(along-d)/len));
    return {pk,lat:x[0]+t*(y[0]-x[0]),lng:x[1]+t*(y[1]-x[1]),status:'estimated',referenceGapMeters:Math.abs(b.pk-a.pk),source:'corridor-interpolation'};
   }
   d+=len;
  }
 }
 return null;
}
export function locateAssetsByPK(assets,coords,anchors){
 return assets.map(asset=>{
  if(asset.lat!==''&&asset.lng!==''&&asset.lat!=null&&asset.lng!=null&&validGPS(asset.lat,asset.lng))return {...asset,locationStatus:'existing'};
  const p=pointFromPK(asset.pk??asset.km,coords,anchors);
  return p?{...asset,lat:p.lat,lng:p.lng,locationStatus:'estimated',referenceGapMeters:p.referenceGapMeters}: {...asset,locationStatus:'unavailable'};
 });
}

// Audit imported control points without publishing their coordinates.
export function auditCorridorCalibration(coords,anchors){
 const points=(anchors||[]).map(a=>{
  const pk=parsePK(a.pk);
  const p=projectToRail(a,coords);
  return {pk,along:p?.along??null,offsetMeters:p?.distance??null,accepted:pk!=null&&!!p&&p.distance<=MAX_SNAP_ANCHOR};
 });
 const accepted=points.filter(p=>p.accepted).sort((a,b)=>a.along-b.along);
 const intervals=accepted.slice(1).map((b,i)=>{
  const a=accepted[i],gap=Math.abs(b.pk-a.pk),length=b.along-a.along;
  return {fromPK:a.pk,toPK:b.pk,gapMeters:gap,geometryMeters:length,ratio:gap?length/gap:null,valid:gap>0&&length>=3&&length/gap>=0.55&&length/gap<=1.6};
 });
 const refs=anchorPositions(coords,anchors);
 return {points,intervals,calibrated:refs.length>=2,referenceCount:refs.length,coveredPKMeters:refs.length>=2?Math.abs(refs.at(-1).pk-refs[0].pk):0};
}
