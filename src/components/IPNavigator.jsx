import {diagnoseIterations} from '../lib/pk-audit.mjs';
import {buildRoadAnchors} from '../lib/road-controls.mjs';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import L from 'leaflet';
import {nearest,normalize,projectCorridor,pkStatus} from '../lib/ipSpatial.mjs';

const base=import.meta.env.BASE_URL;
async function load(path){
 const response=await fetch(base+path,{cache:'force-cache'});
 if(!response.ok)throw new Error('HTTP '+response.status+': '+path);
 return response.json();
}
function railFallback(data){
 return (data.linhas||[]).flatMap(line=>(line.segmentos||[]).map(s=>({name:line.nome,detail:s.segmento,points:s.coords}))).filter(x=>x.points?.length>1);
}
function roadLabel(x){const a=x.sourceAttributes||{};const names=[a.roadnumber,a.road1,a.road2,a.road3,a.road4,x.name].map(v=>String(v||'').trim()).filter(v=>/^(?:A|AE|IP|IC|EN|ER|N|R)\s*\d/i.test(v));return [...new Set(names)].join(' / ')||x.name||'Estrada sem identificação';}
function roadColor(x){const n=roadLabel(x);return /^A\s*\d/i.test(n)?'#2563eb':/^IP/i.test(n)?'#7c3aed':/^IC/i.test(n)?'#d97706':'#168369';}
const keys={rail:'Linha ferroviária',road:'Estrada',stations:'Estação/apeadeiro'};
export default function IPNavigator({gps,onGPS}){
 const [data,setData]=useState({rail:[],road:[],stations:[]});
 const [status,setStatus]=useState('A carregar cartografia offline…');
 const [management,setManagement]=useState('IP');
 const [kind,setKind]=useState('road'),[query,setQuery]=useState(''),[selected,setSelected]=useState(null);
 const [anchors,setAnchors]=useState(()=>{try{return JSON.parse(localStorage.getItem('rjp-ip-road-pk-v1')||'{}')||{}}catch{return {}}});
 const [targetPK,setTargetPK]=useState(''),[target,setTarget]=useState(null),[targetMessage,setTargetMessage]=useState('');
 const [pkInput,setPkInput]=useState(''),[calMessage,setCalMessage]=useState('');
 const mapEl=useRef(null),mapRef=useRef(null),layersRef=useRef(null),overlayRef=useRef(null);
 useEffect(()=>{
  let active=true;
  Promise.allSettled([
   load('data/ip/rail.json').catch(async()=>railFallback(await load('data/rede-ferroviaria-nacional.json'))),
   load('data/ip/road.json'),
   load('data/ip/stations.json')
  ]).then(([rail,road,stations])=>{
   if(!active)return;
   const next={rail:rail.status==='fulfilled'?rail.value:[],road:road.status==='fulfilled'?road.value:[],stations:stations.status==='fulfilled'?stations.value:[]};
   setData(next);
   setStatus(next.rail.length&&next.road.length&&next.stations.length?'Cartografia nacional disponível offline':'Atenção: uma ou mais camadas não estão disponíveis neste pacote');
  });
  return()=>{active=false};
 },[]);
 useEffect(()=>{
  if(!mapEl.current)return;
  const map=L.map(mapEl.current,{preferCanvas:true,scrollWheelZoom:false}).setView([39.6,-8.2],7);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
  const layers=L.layerGroup().addTo(map);
  mapRef.current=map;layersRef.current=layers;overlayRef.current=L.layerGroup().addTo(map);
  L.control.scale({imperial:false}).addTo(map);
  return()=>{map.remove();mapRef.current=null;layersRef.current=null};
 },[]);
 const managementOptions=useMemo(()=>[...new Set(data.road.map(x=>String(x.sourceAttributes?.gestao||'Não identificada').trim()||'Não identificada'))].sort(),[data.road]);
 const items=useMemo(()=> (data[kind]||[]).filter(x=>!management||(String(x.sourceAttributes?.gestao||'Não identificada').trim()||'Não identificada')===management),[data,kind,management]);
 const hits=useMemo(()=>{if(!query.trim())return [];const groups=new Map();for(const x of items){if(!normalize([roadLabel(x),x.detail].join(' ')).includes(normalize(query)))continue;const key=roadLabel(x);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(x);}return [...groups.entries()].slice(0,20);},[items,query]);
 const near=useMemo(()=>gps?Object.fromEntries(Object.entries(data).map(([k,list])=>[k,nearest(gps,k==='road'?items:list)])):null,[gps,data,items]);
 const rail=near?.road?.item;
 const centered=useRef(false);useEffect(()=>{if(gps&&!centered.current&&mapRef.current&&Number.isFinite(+gps.lat)&&Number.isFinite(+gps.lng)){centered.current=true;mapRef.current.setView([+gps.lat,+gps.lng],13);}},[gps]);
 const railKey=rail?JSON.stringify([rail.name,rail.detail,rail.points[0],rail.points.at(-1),rail.points.length]):null;
 const projection=useMemo(()=>{
  if(!rail||!gps)return null;
  const sy=111195,sx=sy*Math.cos(39.5*Math.PI/180);
  const xy=([lat,lng])=>[lng*sx,lat*sy];
  return projectCorridor(xy([+gps.lat,+gps.lng]),rail.points.map(xy));
 },[rail,gps]);
 const bundledAnchors=useMemo(()=>buildRoadAnchors(data.road),[data.road]);
 const effectiveAnchors=useMemo(()=>({...bundledAnchors,...anchors}),[bundledAnchors,anchors]);
 const localAnchors=railKey?(effectiveAnchors[railKey]||[]):[];
 const pkAudit=diagnoseIterations(localAnchors);
 const roadAudit=useMemo(()=>diagnoseIterations(localAnchors),[localAnchors]);
 const pk=pkStatus(near?.road?.distance<=30?projection?.chainage:NaN,localAnchors);
 function saveAnchors(list){
  const next={...anchors,[railKey]:list};
  try{localStorage.setItem('rjp-ip-road-pk-v1',JSON.stringify(next));setAnchors(next);setCalMessage('Calibração guardada neste dispositivo.')}catch{setCalMessage('Não foi possível guardar a calibração.')}
 }
 function exportCalibration(){
  const blob=new Blob([JSON.stringify({schema:1,anchors},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='rjp-pk-calibracao.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function importCalibration(event){
  const file=event.target.files?.[0];event.target.value='';if(!file)return;
  try{
   if(file.size>2000000)throw Error('Ficheiro demasiado grande');
   const payload=JSON.parse(await file.text());
   if(payload.schema!==1||!payload.anchors||typeof payload.anchors!=='object'||Array.isArray(payload.anchors))throw Error('Formato inválido');
   const validKeys=new Set(data.road.map(r=>JSON.stringify([r.name,r.detail,r.points[0],r.points.at(-1),r.points.length])));
   const next={...anchors};let count=0;
   for(const [key,list] of Object.entries(payload.anchors)){
    if(!validKeys.has(key)||!Array.isArray(list)||list.length>10000)throw Error('Corredor incompatível ou lista inválida');
    const sorted=[...list].sort((a,b)=>a.chainage-b.chainage);
    if(sorted.some(a=>!a||!Number.isFinite(a.chainage)||a.chainage<0||!Number.isFinite(a.pk)||a.pk<0))throw Error('Referência inválida');
    const ds=sorted.slice(1).map((a,i)=>a.pk-sorted[i].pk);
    if(sorted.some((a,i)=>i>0&&a.chainage-sorted[i-1].chainage<5)||(ds.length&&!(ds.every(d=>d>0)||ds.every(d=>d<0))))throw Error('Calibração incoerente');
    if(Object.hasOwn(next,key)&&JSON.stringify(next[key])!==JSON.stringify(sorted))throw Error('Conflito com calibração local; exporte e resolva antes de importar');
    next[key]=sorted;count+=sorted.length;
   }
   localStorage.setItem('rjp-ip-road-pk-v1',JSON.stringify(next));setAnchors(next);setCalMessage(count+' pontos importados, sem substituir calibrações existentes.');
  }catch(e){setCalMessage('Importação rejeitada: '+e.message);}
 }
 function addAnchor(){
  const value=Number(pkInput.replace(',','.'))*1000;
  if(!railKey||!projection||near.road.distance>30||!pkInput.trim()||!Number.isFinite(value)||value<0){setCalMessage('Introduza um PK válido em km e aproxime-se a menos de 30 m do corredor.');return;}
  if(localAnchors.some(a=>Math.abs(a.chainage-projection.chainage)<5)){setCalMessage('Já existe um ponto de calibração a menos de 5 m.');return;}
  const next=[...localAnchors,{chainage:projection.chainage,pk:value}].sort((a,b)=>a.chainage-b.chainage);
  const deltas=next.slice(1).map((a,i)=>a.pk-next[i].pk);
  if(deltas.length&&!(deltas.every(d=>d>0)||deltas.every(d=>d<0))){setCalMessage('PK incoerentes: os valores devem crescer ou decrescer ao longo do corredor. Verifique os pontos.');return;}
  saveAnchors(next);setPkInput('');
 }
 function locatePK(){
 setTarget(null);setTargetMessage('');
 const raw=targetPK.trim().replace('+',',').replace(',','.');
 if(!/^\d+(?:\.\d{1,3})?$/.test(raw)||!selected){setTargetMessage('Selecione um troço e introduza um PK válido.');return;}
 const key=JSON.stringify([selected.name,selected.detail,selected.points[0],selected.points.at(-1),selected.points.length]);
 const value=Number(raw)*1000, list=effectiveAnchors[key]||[];
 const pair=list.slice(1).map((b,i)=>[list[i],b]).find(([a,b])=>a.pk!==b.pk&&value>=Math.min(a.pk,b.pk)&&value<=Math.max(a.pk,b.pk));
 if(!pair){setTargetMessage('PK sem referências suficientes neste troço. Não é possível localizar com segurança.');return;}
 const [a,b]=pair;let remaining=a.chainage+(b.chainage-a.chainage)*(value-a.pk)/(b.pk-a.pk);
 const sy=111195,sx=sy*Math.cos(39.5*Math.PI/180);
 for(let i=1;i<selected.points.length;i++){const p=selected.points[i-1],q=selected.points[i],d=Math.hypot((q[0]-p[0])*sy,(q[1]-p[1])*sx);if(d>0&&remaining>=0&&remaining<=d){const t=remaining/d;setTarget([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]);setTargetMessage('PK interpolado entre referências locais.');return;}remaining-=d;}
 setTargetMessage('Referências incompatíveis com a geometria.');
 }
 const access=useMemo(()=>{
  if(!selected||!data.road.length)return null;
  const point=selected.point||selected.points?.[0];
  return point?nearest({lat:point[0],lng:point[1]},data.road):null;
 },[selected,data.road]);
 useEffect(()=>{
  const group=layersRef.current,map=mapRef.current;
  if(!group||!map)return;
  const draw=()=>{group.clearLayers();const bounds=map.getBounds().pad(0.15),zoom=map.getZoom();for(const segment of items){if(segment.points?.length<2)continue;const b=segment.bbox; if(b&&Array.isArray(b)&&b.length===4){/* bounds checked from actual geometry below */}if(!bounds.intersects(L.latLngBounds(segment.points)))continue;L.polyline(segment.points,{color:roadColor(segment),weight:zoom<9?1:zoom<13?2:3,opacity:0.8,interactive:false}).addTo(group);}};draw();map.on('moveend',draw);return()=>map.off('moveend',draw);
 },[items]);
 useEffect(()=>{
  const group=overlayRef.current,map=mapRef.current;if(!group||!map)return;group.clearLayers();
  if(gps&&Number.isFinite(+gps.lat)&&Number.isFinite(+gps.lng))
   L.circleMarker([+gps.lat,+gps.lng],{color:'#2563eb',radius:7,fillOpacity:1}).addTo(group);
  if(selected){
   const p=selected.points;
   const marker=p?.length>1?L.polyline(p,{color:'#e78a18',weight:5}).addTo(group):
    selected.point?L.circleMarker(selected.point,{color:'#e78a18',radius:9}).addTo(group):null;
   if(marker){
    // Selection zoom is handled separately, not on GPS refresh.
   }
  }
 },[gps,selected]);
 useEffect(()=>{const map=mapRef.current;if(!map||!selected)return;if(selected.points?.length>1)map.fitBounds(L.latLngBounds(selected.points),{padding:[18,18]});else if(selected.point)map.setView(selected.point,14);},[selected]);
 useEffect(()=>{if(!target||!mapRef.current)return;const map=mapRef.current;const marker=L.circleMarker(target,{radius:9,color:'#e78a18'}).addTo(map);map.setView(target,16);return()=>{marker.remove()};},[target]);
 const changeKind=k=>{setKind(k);setSelected(null)};
 return <section className="card rjp-road" aria-label="Rodovia"><style>{`.rjp-road .leaflet-control-zoom a{display:block!important;width:32px!important;height:32px!important;line-height:32px!important;padding:0!important;border-radius:0!important;color:#222!important;background:#fff!important;text-align:center!important}.rjp-road .leaflet-container{z-index:0}.rjp-road .road-results button{background:transparent;color:inherit;border:1px solid #ccd8d2;border-radius:6px;margin:2px 0;min-height:36px}`}</style>
  <h2>Rodovia</h2>
  <small>{status}</small>
  <button type="button" onClick={()=>{onGPS?.();if(gps&&mapRef.current)mapRef.current.setView([+gps.lat,+gps.lng],14);}}>Centrar GPS</button>
  <details className="card"><summary>Calibração de PK</summary><p>Auditoria: {roadAudit.baseline.checks.length} controlos cruzados · erro máximo {roadAudit.baseline.maxError==null?'não validado':Math.round(roadAudit.baseline.maxError)+' m'}</p><small>{Object.keys(bundledAnchors).length} troços com referências integradas compatíveis.</small>
   <p>Corredor GPS: {rail?.name||'Indisponível'} {rail?.detail||''}</p>
   <p><b>{pk.status==='calibrated'?'PK estimado entre referências: '+(pk.pk/1000).toFixed(3):'PK indisponível'}</b></p>
   <label>PK conhecido (km) <input inputMode="decimal" value={pkInput} onChange={e=>setPkInput(e.target.value)} placeholder="Ex.: 123,456"/></label>
   <button type="button" disabled={!railKey} onClick={addAnchor}>Guardar ponto GPS + PK</button>
   <button type="button" onClick={exportCalibration}>Exportar calibrações JSON</button>
   <label>Importar calibrações <input type="file" accept=".json,application/json" disabled={!data.road.length} onChange={importCalibration}/></label>
   <p>{calMessage}</p><small>Controlo cruzado: {pkAudit.baseline.checks.length} pontos; erro máximo {pkAudit.baseline.maxError===null?"não validado":Math.round(pkAudit.baseline.maxError)+" m"}.</small>
   {localAnchors.map((a,i)=><p key={a.chainage}>PK {(a.pk/1000).toFixed(3)} <button type="button" onClick={()=>saveAnchors(localAnchors.filter((_,j)=>i!==j))}>Remover</button></p>)}
   <small>São necessários dois pontos no mesmo corredor. Confirme a linha e o PK no terreno. Calibração local, não certificada; não utilizar como referência de segurança operacional.</small>
  </details>
  <details><summary>Informação e precisão</summary><p className="footnote">Distâncias aproximadas. A presença de uma estrada próxima não confirma acesso autorizado. A cartografia não contém PK oficiais associados a cada vértice. Mapa de fundo © OpenStreetMap; corredores disponíveis offline.</p></details>
  
  <label>Gestão rodoviária <select value={management} onChange={e=>{setManagement(e.target.value);setSelected(null);setTarget(null);setTargetMessage('')}}><option value="">Todas — jurisdição a confirmar</option>{managementOptions.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
  <input value={query} onChange={e=>setQuery(e.target.value)} aria-label="Pesquisar cartografia IP" placeholder="Pesquisar estrada (EN109, A1, IC2…)"/>
  {hits.length>0&&<div className="road-results" style={{maxHeight:130,overflowY:'auto'}}>{hits.map(([name,segments])=><button type="button" key={name} style={{display:'block',width:'100%',textAlign:'left',padding:6}} onClick={()=>{const x=segments.find(v=>effectiveAnchors[JSON.stringify([v.name,v.detail,v.points[0],v.points.at(-1),v.points.length])]?.length>=2)|| (gps?nearest(gps,segments)?.item:null)||segments[0];setSelected(x);setTarget(null);setTargetMessage('');setQuery('');}}>{name} · {segments.length} troços</button>)}</div>}
  <div ref={mapEl} style={{height:'min(62vh,560px)',minHeight:320,background:'#e5e7eb',borderRadius:8}} role="img" aria-label="Mapa rodoviário com corredores offline e fundo OpenStreetMap"/>
  {selected?.points?.length>1&&<div><label>PK a localizar <input value={targetPK} onChange={e=>{setTargetPK(e.target.value);setTarget(null)}} placeholder="123,456"/></label><button onClick={locatePK}>Localizar PK</button><p>{targetMessage}</p></div>}
  {target&&<div><p>{target.map(x=>x.toFixed(6)).join(', ')}</p><a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/dir/?api=1&destination='+target.join(',')}>Google Maps — PK</a> · <a target="_blank" rel="noreferrer" href={'https://waze.com/ul?ll='+target.join(',')+'&navigate=yes'}>Waze — PK</a></div>}
  {selected?.points?.length>1&&<div className="actions"><a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/dir/?api=1&destination='+selected.points[0].join(',')}>Google Maps — início do troço</a><a target="_blank" rel="noreferrer" href={'https://waze.com/ul?ll='+selected.points[0].join(',')+'&navigate=yes'}>Waze — início do troço</a></div>}
  {access&&<p>Estrada próxima do ponto selecionado: <b>{access.item.name}</b> ({Math.round(access.distance)} m). Acesso rodoviário não validado.</p>}
 </section>;
}
