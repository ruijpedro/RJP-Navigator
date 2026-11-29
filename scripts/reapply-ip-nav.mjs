/**
 * Preserves experimental IP navigator UI after the historic V4.0 compatibility
 * repair used by existing GitHub Actions workflows. Idempotent.
 */
import {readFile,writeFile} from 'node:fs/promises';
const mainPath='src/main.jsx',swPath='public/sw.js';
let s=await readFile(mainPath,'utf8');
const must=(before,after,label)=>{
 if(!s.includes(before))throw Error('IP reapply: anchor not found: '+label);
 s=s.replace(before,after);
};
// Keep the IP datasets bundled, but hide the experimental standalone screen.
s=s.replace("import IPNavigator from './components/IPNavigator.jsx';\n","");
s=s.replace("['ip','Cartografia IP'],","");
s=s.replace("  {tab==='ip'&&<IPNavigator gps={gps} onGPS={obterGPS}/>}\n","");
s=s.replace("{!['nacional','ip'].includes(tab)&&","{tab!=='nacional'&&");

// Collapse legal sources without removing disclosures or links.
s=s.replace(/<section className="card" aria-label="Fontes de informação e independência"[^>]*>\s*<h2>Fontes de informação e independência<\/h2>/, '<details className="card" aria-label="Fontes de informação e independência" style={{margin:"12px auto",maxWidth:1100}}><summary style={{cursor:"pointer",fontWeight:600}}>ⓘ Sobre a aplicação</summary>');
const aboutStart=s.indexOf('<details className="card" aria-label="Fontes de informação e independência"');
if(aboutStart>=0){
 const end=s.indexOf('</section>',aboutStart);
 if(end>=0 && end<s.indexOf('<footer',aboutStart)){
  const block=s.slice(aboutStart,end).replace(/<a href=/g,'<a style={{display:"inline",background:"transparent",color:"#086348",padding:0,border:0,borderRadius:0,textDecoration:"underline",fontWeight:500,boxShadow:"none"}} href=');
  s=s.slice(0,aboutStart)+block+'</details>'+s.slice(end+10);
 }
}

if(!s.includes("import NavigatorUpdate from './components/NavigatorUpdate.jsx';"))s="import NavigatorUpdate from './components/NavigatorUpdate.jsx';\n"+s;
if(!s.includes('<NavigatorUpdate/>'))s=s.replace('<footer>','<NavigatorUpdate/>\n  <footer>');
const version=JSON.parse(await readFile('package.json','utf8')).version;
s=s.replace(/RJP Navigator V\d+\.\d+(?:\.\d+)? ·/g,'RJP Navigator V'+version+' ·');
s=s.replace(/<small>Introduz um PK ou toca no eixo ferroviário[^<]*<\/small>/g,'');
s=s.replace(/<p className="footnote">(?:O GPS guardado sobrepõe-se|Para confirmação topográfica|Exporta um JSON antes de desinstalar)[^<]*<\/p>/g,'');
s=s.replace(/<p className="footnote">Não se criam percursos automáticos[^<]*<\/p>/g,'<p className="footnote">Confirme o acesso legal e seguro.</p>');
s=s.replace(/<footer>RJP Navigator V[^<]*<\/footer>/g,'<footer>RJP Navigator V'+version+' · Não oficial</footer>');
s=s.replace(/<footer>[^<]*<\/footer>/,'<footer>RJP Navigator V4.4.0</footer>');
s=s.replace(/<p className="footnote">O GPS guardado sobrepõe-se[^<]*<\/p>/g,'');
s=s.replace(/<p className="footnote">Para confirmação topográfica,[^<]*<\/p>/g,'');
s=s.replace(/<small>Introduz um PK ou toca no eixo ferroviário[^<]*<\/small>/g,'');
s=s.replace(/<p className="footnote">Não se criam percursos automáticos[^<]*<\/p>/g,'<p className="footnote">Confirma o acesso legal e seguro no terreno.</p>');
// V5: apply after legacy compatibility restoration.
s=s.replace(/<h1>RJP Navigator <span>[^<]*<\/span><\/h1><p>[^<]*<\/p>/,'<h1>RJP Navigator</h1>');
s=s.replace(/<div className="header-pill">[^<]*<\/div>/,'');
s=s.replace("useState('mapa'),[q","useState('inicio'),[q");
s=s.replace("['inicio','Início'],['nacional','Rede Nacional'],['locais','Locais'],['pn','Passagens de nível'],['km','PK/Km'],['mapa','Linha do Oeste'],['novo','Novo local'],['desloc','Deslocações']","['inicio','⌖ GPS'],['nacional','▧ Rede'],['mapa','◇ Oeste'],['km','PK'],['locais','Locais'],['pn','PN'],['novo','+ Local'],['desloc','Deslocações']");
s=s.replaceAll('timeout:16000','timeout:45000').replaceAll('maximumAge:0','maximumAge:3000');
s=s.replace('Date.now()-lastSaved<7500','Date.now()-lastSaved<2000');
s=s.replace('timeout:20000,maximumAge:8000','timeout:30000,maximumAge:3000,minimumUpdateInterval:2000');
s=s.replace('if(p)onPosition(p);','if(p)onPosition(p);');
s=s.replace('(p)=>{if(p)onPosition(p);}','(p,e)=>{if(p)onPosition(p);else if(e&&active)setNotice("GPS indisponível: "+(e.message||"verifica a localização"));}');
s=s.replace('onPosition,()=>{}, {enableHighAccuracy:true,maximumAge:8000,timeout:25000}','onPosition,e=>{if(active)setNotice("GPS: "+e.message)}, {enableHighAccuracy:true,maximumAge:3000,timeout:45000}');
s=s.replace("const perm=await Geolocation.requestPermissions({permissions:['location']});","let perm=await Geolocation.checkPermissions();if(perm.location!=='granted')perm=await Geolocation.requestPermissions({permissions:['location']});");
s=s.replace('RJP Navigator V4.4.0','RJP Navigator V4.5.0');
await writeFile(mainPath,s,'utf8');
const nationalPath='src/components/NationalNavigator.jsx';
let n=await readFile(nationalPath,'utf8');
n=n.replace(/Rede Ferroviária Nacional · V[\d.]+/g,'Rede Nacional');
n=n.replace(/<p>Geometria de toda a rede incorporada[^<]*<\/p>/g,'');
n=n.replace(/<p className="footnote">(?:O eixo nacional vem|Hectómetros estimados:|Toca no eixo realçado|Fontes: Infraestruturas de Portugal|Nunca se extrapola)[\s\S]*?<\/p>/g,'');
n=n.replace(/<p className="footnote">PK nacionais desenhados:[\s\S]*?<\/p>/g,'<p className="footnote">PK estimados, não certificados.</p>');
n=n.replace(/<p className="footnote">\{network\?\.linhas[\s\S]*?<\/p>/g,'');
n=n.replace('<p className="footnote">{NATIONAL_CATALOGUE_NOTE}</p>','');
n=n.replace(/\{calibration\.ready&&<p className="footnote">Calibração:[\s\S]*?<\/p>\}/g,'');
await writeFile(nationalPath,n,'utf8');

let sw=await readFile(swPath,'utf8');
sw=sw.replace(/const CACHE = 'rjp-navigator-webapp-[^']+';/,`const CACHE = 'rjp-navigator-webapp-v4-5-ip-experimental';`);
if(!sw.includes("'data/ip/rail.json'")){
 const old="'data/linha-oeste-preload.json', 'data/rede-ferroviaria-nacional.json'";
 if(!sw.includes(old))throw Error('IP reapply: service worker cache list not found');
 sw=sw.replace(old,old+",\n  'data/ip/rail.json', 'data/ip/road.json', 'data/ip/stations.json'");
}
sw=sw.replace('Promise.allSettled(required.map(url => cache.add(url)))','cache.addAll(required)');
await writeFile(swPath,sw,'utf8');
console.log('IP Navigator interface + offline cache preserved');
