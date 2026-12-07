import React,{useState} from 'react';
import {parsePK,validGPS} from '../lib/rail.js';
export default function CentralInventory({rows=[]}){
 const [type,setType]=useState('PN');
 const list=rows.filter(a=>a.tipo===type).sort((a,b)=>String(a.linha).localeCompare(String(b.linha),'pt')||(parsePK(a.pk)??Infinity)-(parsePK(b.pk)??Infinity));
 return <main className="card"><h2>Ativos ferroviários</h2><div className="actions">{[['EDF','Edifícios'],['PN','Passagens de nível']].map(([code,label])=><button key={code} type="button" aria-pressed={type===code} onClick={()=>setType(code)} style={{opacity:type===code?1:0.65}}>{code} — {label}</button>)}</div><p>{list.length} ativos</p>{!list.length&&<p>Sem registos disponíveis nesta categoria.</p>}<div className="items">{list.map(a=>{const pk=parsePK(a.pk);return <div key={a.id} className="item" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}><div style={{minWidth:0}}><b style={{display:'block'}}>{a.nome&&a.nome!==a.id&&!/^LO-PN-\d+$/i.test(a.nome)?a.nome:type}</b><small style={{display:'block'}}>{a.linha} · {validGPS(a.lat,a.lng)?'GPS disponível':'GPS a verificar'}</small></div><b style={{whiteSpace:'nowrap',textAlign:'right',fontVariantNumeric:'tabular-nums'}}>{pk==null?'Sem PK':(pk/1000).toFixed(3).replace('.',',')}</b></div>})}</div></main>;
}
