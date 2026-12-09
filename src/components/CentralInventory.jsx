import bundledEDF from '../data/edf-oeste.json';
import React,{useState,useEffect,useRef} from 'react';
import L from 'leaflet';
import {parsePK,validGPS,interpolatePK} from '../lib/rail.js';
const EDF_KEY='rjp-private-edf-v1';
function readEDF(){try{return JSON.parse(localStorage.getItem(EDF_KEY)||'[]')}catch{return []}}
function parseEDF(raw){
 const lines=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 const sep=lines[0].includes(';')?';':',';
 const split=line=>{let cells=[],v='',quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){v+='"';i++}else quoted=!quoted}else if(c===sep&&!quoted){cells.push(v);v=''}else v+=c}if(quoted)throw Error('CSV inválido');cells.push(v);return cells};
 const h=split(lines.shift()).map(x=>x.trim().toLowerCase());
 const ix=['id','pk','localização','utilização principal'].map(x=>h.indexOf(x));
 if(ix.some(x=>x<0))throw Error('Selecionar o CSV do separador Edificios.');
 const ids=new Set();
 const result=lines.filter(x=>x.trim()).map(line=>{const c=split(line),[id,pk,loc,use]=ix.map(i=>(c[i]||'').trim());if(!id||ids.has(id)||!/^\d{1,6}$/.test(pk))throw Error('ID ou PK inválido: '+id);ids.add(id);return {id:'EDF-'+id,tipo:'EDF',linha:'Linha do Oeste',pk:(Number(pk)/1000).toFixed(3).replace('.',','),nome:[loc,use].filter(Boolean).join(' · ')||'EDF',lat:null,lng:null}});
 if(!result.length)throw Error('Sem edifícios');return result;
}
const valid=p=>p&&validGPS(p.lat,p.lng);
function AssetMap({point,route}){
 const el=useRef(null);
 useEffect(()=>{const map=L.map(el.current).setView([point.lat,point.lng],16);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);
 if(route?.coords?.length>1)L.polyline(route.coords,{color:'#006344',weight:3}).addTo(map);
 L.circleMarker([point.lat,point.lng],{radius:9,color:'#d97706',fillOpacity:0.9}).addTo(map);
 return()=>map.remove();},[point.lat,point.lng,route]);
 return <div ref={el} style={{height:300,borderRadius:8}} aria-label="Localização do ativo no mapa"/>;
}
export default function CentralInventory({rows=[],route,anchors=[],accessos={}}){
 const [type,setType]=useState('PN'),[selected,setSelected]=useState(null);
 const [edf,setEDF]=useState(readEDF),[message,setMessage]=useState('');
 async function importEDF(e){try{const file=e.target.files?.[0];if(!file)return;const next=parseEDF(await file.text());localStorage.setItem(EDF_KEY,JSON.stringify(next));setEDF(next);setMessage(next.length+' edifícios importados neste dispositivo.')}catch(err){setMessage(err.message)}finally{e.target.value=''}}
 const merged=new Map(bundledEDF.map(a=>[a.id,a]));for(const a of edf)merged.set(a.id,a);for(const a of rows)merged.set(a.id,a);
 const list=[...merged.values()].filter(a=>a.tipo===type).sort((a,b)=>String(a.linha).localeCompare(String(b.linha),'pt')||(parsePK(a.pk)??Infinity)-(parsePK(b.pk)??Infinity));
 return <main className="card"><h2>Ativos ferroviários</h2><div className="actions">{[['EDF','Edifícios'],['PN','Passagens de nível']].map(([code,label])=><button key={code} type="button" aria-pressed={type===code} onClick={()=>{setType(code);setSelected(null)}} style={{opacity:type===code?1:0.65}}>{code} — {label}</button>)}</div>{type==='EDF'&&<details><summary>Importar edifícios (CSV privado)</summary><input type="file" accept=".csv,text/csv" onChange={importEDF}/><p>{message||'Exportar o separador Edificios da folha EDF_Oeste_DB em CSV. Os dados ficam neste dispositivo.'}</p></details>}<p>{list.length} ativos</p>{!list.length&&<p>Sem registos disponíveis nesta categoria.</p>}<div className="items">{list.map(a=>{
 const pk=parsePK(a.pk),oeste=a.linha==='Linha do Oeste';
 const point=valid(a)?{lat:Number(a.lat),lng:Number(a.lng)}:oeste&&pk!=null?interpolatePK(pk,route,anchors):null;
 const access=oeste&&pk!=null?accessos['pk-'+pk]:null;
 const confirmed=valid(access)&&!!access.confirmadoEm;
 const dest=confirmed?access:point;
 const name=a.nome&&a.nome!==a.id&&!/^LO-PN-\d+$/i.test(a.nome)?a.nome:type;
 return <div key={a.id} className="item"><button type="button" aria-expanded={selected===a.id} onClick={()=>setSelected(selected===a.id?null:a.id)} style={{display:'flex',width:'100%',alignItems:'center',justifyContent:'space-between',gap:12,textAlign:'left',background:'transparent',color:'inherit',padding:0,border:0}}><span style={{minWidth:0}}><b style={{display:'block'}}>{name}</b><small style={{display:'block'}}>{a.linha} · {valid(a)?'GPS de origem':valid(point)?'GPS estimado':'GPS a verificar'}</small></span><b style={{whiteSpace:'nowrap',textAlign:'right',fontVariantNumeric:'tabular-nums'}}>{pk==null?'Sem PK':(pk/1000).toFixed(3).replace('.',',')}</b></button>
 {selected===a.id&&<div style={{marginTop:10}}>{valid(point)?<AssetMap point={point} route={oeste?route:null}/>:<p>Localização indisponível: sem coordenadas ou calibração compatível.</p>}
 {valid(dest)&&<><p>{confirmed?'Destino: acesso rodoviário confirmado.':'Destino: ponto do ativo, não é um acesso rodoviário validado.'}</p><div className="actions"><a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/dir/?api=1&destination='+dest.lat+','+dest.lng}>Google Maps</a><a target="_blank" rel="noreferrer" href={'https://waze.com/ul?ll='+dest.lat+','+dest.lng+'&navigate=yes'}>Waze</a></div></>}</div>}</div>})}</div></main>;
}
