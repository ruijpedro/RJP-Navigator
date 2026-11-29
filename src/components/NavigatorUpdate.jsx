import React,{useEffect,useState} from 'react';
import {Capacitor,CapacitorHttp} from '@capacitor/core';
import {CapacitorUpdater} from '@capgo/capacitor-updater';
const root='https://github.com/ruijpedro/RJP-Navigator/releases/download/navigator-ota-experimental/';
const native=Capacitor.isNativePlatform();
const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]>y[i]}return false};
export default function NavigatorUpdate(){
 const [status,setStatus]=useState(''),[busy,setBusy]=useState(false),[pending,setPending]=useState(null);
 async function check(){
  setBusy(true);setPending(null);
  try{
   const current=await CapacitorUpdater.current();
   const version=/^\d+\.\d+\.\d+$/.test(current.bundle.version)?current.bundle.version:'4.3.0';
   const response=await CapacitorHttp.get({url:root+'manifest.json',headers:{'Cache-Control':'no-cache'},connectTimeout:15000,readTimeout:20000});
   if(response.status!==200)throw Error('Manifesto HTTP '+response.status);
   const m=typeof response.data==='string'?JSON.parse(response.data):response.data;
   if(m.schema!==1||m.channel!=='experimental'||m.nativeBase!=='4.3.0'||!/^\d+\.\d+\.\d+$/.test(m.version)||!/^https:\/\/github\.com\/ruijpedro\/RJP-Navigator\/releases\/download\/navigator-ota-experimental\/navigator-[\d.]+\.zip$/.test(m.url)||!/^[a-f0-9]{64}$/.test(m.checksum))throw Error('Manifesto incompatível');
   if(!newer(m.version,version)){setStatus('Aplicação atualizada ('+version+').');return;}
   setPending(m);setStatus('Atualização '+m.version+' disponível.');
  }catch(e){setStatus('Não foi possível verificar: '+e.message)}finally{setBusy(false)}
 }
 async function install(){
  if(!pending)return;setBusy(true);
  try{const bundle=await CapacitorUpdater.download({url:pending.url,version:pending.version,checksum:pending.checksum});await CapacitorUpdater.set({id:bundle.id});}
  catch(e){setStatus('Atualização não aplicada: '+e.message);setBusy(false)}
 }
 useEffect(()=>{if(native){CapacitorUpdater.notifyAppReady().then(check).catch(e=>setStatus(e.message));}},[]);
 if(!native)return null;
 return <section className="card"><button disabled={busy} onClick={check}>Verificar atualização</button>{pending&&<button disabled={busy} onClick={install}>Instalar atualização {pending.version}</button>}<small role="status">{status}</small></section>;
}
