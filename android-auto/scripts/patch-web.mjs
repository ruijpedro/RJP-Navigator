import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const path='src/main.jsx';
let s=readFileSync(path,'utf8');
if(s.includes('RJP_CAR_AUTO_BRIDGE_V2'))process.exit(0);
const marker=' function guardarAcessoPK(){';
assert(s.includes(marker)&&s.includes('[accessos,setAccessos]'),'Estado de acessos não encontrado');
s="import {Capacitor,registerPlugin} from '@capacitor/core';\n"+s;
const effect=`
 // RJP_CAR_AUTO_BRIDGE_V2 — only explicitly confirmed PK accesses.
 useEffect(()=>{
  if(Capacitor.getPlatform()!=='android')return;
  const items=Object.entries(accessos||{}).flatMap(([key,a])=>{
   if(!/^pk-\\d+$/.test(key)||!a?.confirmadoEm||a.lat==null||a.lng==null||!validGPS(a.lat,a.lng))return [];
   return [{linha:'Linha do Oeste',pk:formatPK(Number(key.slice(3))),lat:Number(a.lat),lng:Number(a.lng),name:String(a.nota||'Acesso rodoviário'),confirmed:true}];
  });
  Promise.resolve(registerPlugin('RjpCarBridge').setAccesses({accesses:items})).catch(()=>{});
 },[accessos]);
`;
s=s.replace(marker,effect+marker);
writeFileSync(path,s);
console.log('Bridge integrado no ecrã ativo do Navigator');
