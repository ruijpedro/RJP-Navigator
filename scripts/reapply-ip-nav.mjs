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
// Retain the dedicated road navigator import.
s=s.replace("['ip','Cartografia IP'],","['ip','Rodovia'],");
// Retain road navigator route.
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
// Compact GPS-first home; preserve all existing actions.
s=s.replace(/<section className="card hero">[\s\S]*?<\/section>/,'');
s=s.replace(/<section className="card"><h3>GPS atual<\/h3>[\s\S]*?<\/section>/,'');
s=s.replace('Ações rápidas','Ações');
s=s.replace('Ver 59 PN','Passagens de nível');
s=s.replace('À espera de localização GPS. Se já deste autorização à app, a identificação aparece automaticamente; caso contrário, carrega em «Ativar GPS».','Ativa o GPS para localizar a linha e o PK.');
s=s.replace('A carregar a rede ferroviária nacional integrada…','A carregar rede…');
s=s.replace('Abrir linha no mapa nacional','Ver linha no mapa');
s=s.replace('PK ainda sem calibração suficiente','PK indisponível');
s=s.replace('Localizar um quilómetro','Pesquisar PK');
s=s.replace(/<small>Introduz um PK ou toca no eixo ferroviário[^<]*<\/small>/g,'');
s=s.replace(/<p>PK 21\+191 — 191\+191 · carregamento automático, sem importar ficheiros<\/p>/g,'');
s=s.replace('RJP Navigator V4.5.0','RJP Navigator V4.9.0');
if(!s.includes("import './navigator-v49.css';"))s=s.replace("import './style.css';","import './style.css';\nimport './navigator-v49.css';");

 // V4.9.1: compact panels after compatibility repair.
 s=s.replace('Inventário ferroviário · atualização automática','Inventário ferroviário');
 s=s.replace(/<p className="footnote">Uma única tabela Google Sheets[^<]*<\/p>/g,'');
 s=s.replace(/(<p className="pn-sync-info"><strong>Ligação central:[\s\S]*?<\/p>)/g,'<details><summary>Configuração</summary>$1</details>');
 s=s.replace(/setNotice\(`GPS atualizado, precisão aproximada ±\$\{g.acc\} m\.\`\);/g,'');
 const gpsStart=s.indexOf('   {gps&&<p className="rjp-gps-admin"');
 const gpsEnd=s.indexOf('  </section>',gpsStart);
 if(gpsStart>=0&&gpsEnd>gpsStart&&!s.includes("Informação ferroviária e segurança")){
  const old=s.slice(gpsStart,gpsEnd);
  const diagnosticStart=old.indexOf('   {nationalLoading');
  if(diagnosticStart<0)throw Error('GPS diagnostic anchor missing');
  const diagnostic=old.slice(diagnosticStart).replace(/<button type="button" onClick=\{goToDetectedLine\}>[^<]*<\/button>/g,'');
  s=s.slice(0,gpsStart)+'   {gps&&<p className="rjp-gps-admin">Prec.: ±{gps.acc} m</p>}\n'+s.slice(gpsEnd);
  const marker="  {tab==='nacional'&&<NationalNavigator";
  if(!s.includes(marker))throw Error('National navigator anchor missing');
  s=s.replace(marker,"  {tab==='nacional'&&<details className=\"card\"><summary>Informação ferroviária e segurança</summary>\n"+diagnostic+"  </details>}\n"+marker);
 }
 s=s.replace('<h1>RJP Navigator</h1>','<h1>RJP Navigator <span>v'+version+'</span></h1>');
 s=s.replace(/<footer>[^<]*<\/footer>/,'<footer>RJP Navigator V'+version+' · Não oficial</footer>');


 // V4.9.2: preserve internal PK keys, normalize visible PKs and tolerate missing GPS.
 s=s.replace(/(\d{1,3})\+(\d{3})/g,'$1,$2');
 s=s.replace(/setPkBusca\(current\.pk\)/g,"setPkBusca(String(current.pk).replace('+',','))");
 s=s.replace(/<input([^>]*value=\{pkBusca\}[^>]*)>/g,(all)=>all.replace('value={pkBusca}',"value={String(pkBusca).replace('+',',')}"));
 const syncPath='src/lib/assets-sync.js';
 let sync=await readFile(syncPath,'utf8');
 sync=sync.replace("if(!latRaw||!lngRaw||!validGPS(lat,lng))throw Error('GPS inválido em '+id);","if(!latRaw||!lngRaw||!validGPS(lat,lng)){lat='';lng='';}");
 await writeFile(syncPath,sync,'utf8');


 // V5.0.1: compact Oeste map and retain technical notes on demand.
 s=s.replace(/<p className="footnote"><b>Toque na linha azul\/turquesa<\/b>[\s\S]*?<\/p>/,'<p className="footnote">🟡 Estimado · 🔵 OSM · 🟢 GPS confirmado. Toque na via para consultar o PK.</p>');
 s=s.replace(/<p className="footnote">Para ver <b>a linha e os pontos no Google Maps<\/b>[\s\S]*?<\/p>/g,'');
 s=s.replace(/<p className="footnote">Para confirmação topográfica,[\s\S]*?<\/p>/g,'');
 if(!s.includes('<summary>Ferramentas do mapa</summary>'))s=s.replace(/(<div className="map-tools">[\s\S]*?<\/div>)/,'<details><summary>Ferramentas do mapa</summary>$1<p className="footnote">KML: importar no Google My Maps. GeoJSON: WGS84, eixo contínuo.</p></details>');
 s=s.replace('<p className="footnote">{current.observacoes}</p>','{current.observacoes&&<details><summary>Observações</summary><p className="footnote">{current.observacoes}</p></details>}');
 s=s.replace('<dt>Fiabilidade</dt><dd>{current.gpsStatus}{current.gpsNote?', '<dt>Fiabilidade</dt><dd>{current.gpsStatus}{current.gpsNote?');


 // V5.0.2: Agenda RJP replaces travel logging; retain backup and historical data.
 s=s.replace(",['desloc','Deslocações']",'');
 s=s.replace(/<button onClick=\{\(\)=>registarDeslocacao\(current\)\}>Registar deslocação<\/button>/g,'');
 s=s.replace("{tab==='desloc'&&<main className=\"card records\"><h2>Deslocações e cópia de dados</h2>","{tab==='inicio'&&<details className=\"card records\"><summary>Cópia de segurança</summary>");
 s=s.replace(/\{desloc\.length===0\?<p>Sem deslocações registadas\.<\/p>:[\s\S]*?<\/table><\/div>\}/g,'');
 s=s.replace(/(Exporta um JSON antes de desinstalar ou limpar os dados da app\.[\s\S]*?<\/p>)<\/main>\}/,'$1</details>}');

// Match the backup panel closing tag even if earlier compatibility patches changed its note.
const backupStart=s.indexOf('<details className="card records"><summary>Cópia de segurança</summary>');
if(backupStart>=0){const tail=s.slice(backupStart);const end=tail.indexOf('</main>}');const closed=tail.indexOf('</details>}');if(end>=0&&(closed<0||end<closed))s=s.slice(0,backupStart)+tail.replace('</main>}','</details>}');}

// Keep the Oeste PN inventory inside its own line section, not global navigation.
s=s.replace(/,\['pn','(?:PN|Passagens de nível)'\]/g,'');
s=s.replace(/<button onClick=\{\(\)=>changeTab\('pn'\)\}>(?!Passagens de nível da Linha do Oeste)[^<]*<\/button>/g,'');
if(!s.includes("Passagens de nível da Linha do Oeste (103)"))s=s.replace("{tab==='mapa'&&<section className=\"card map-card\">","{tab==='mapa'&&<section className=\"card map-card\"><div className=\"actions\"><button onClick={()=>changeTab('pn')}>Passagens de nível da Linha do Oeste (103)</button></div>");
if(!s.includes("Voltar à Linha do Oeste"))s=s.replace("{['locais','pn','km','mapa'].includes(tab)&&","{tab==='pn'&&<section className=\"card\"><div className=\"actions\"><button onClick={()=>changeTab('mapa')}>Voltar à Linha do Oeste</button></div><h2>Passagens de nível da Linha do Oeste</h2></section>}{['locais','pn','km','mapa'].includes(tab)&&");


 // National quick search: hand off the selected line and PK to the calibrated national engine.
 if(!s.includes('const [quickLine,setQuickLine]')){
 s=s.replace("const [pkBusca,setPkBusca]", "const [quickLine,setQuickLine]=useState(''),[quickRequest,setQuickRequest]=useState(null); const [pkBusca,setPkBusca]");
 s=s.replace('function procurarPK(){','function procurarPK(){if(!quickLine){setNotice("Seleciona a linha ferroviária.");return;}const nationalPk=parsePK(pkBusca);if(nationalPk==null){setNotice("Introduz um PK válido.");return;}setQuickRequest({line:quickLine,pk:pkBusca});changeTab("nacional");return;');
 s=s.replace(/<input([^>]*aria-label="PK a localizar"[^>]*)>/,'<select aria-label="Linha ferroviária a localizar" value={quickLine} onChange={e=>setQuickLine(e.target.value)}><option value="">Selecionar linha ferroviária</option>{(nationalNetwork?.linhas||[]).map(x=><option key={x.nome} value={x.nome}>{x.nome}</option>)}</select><input$1>');
 s=s.replace('<NationalNavigator oesteRoute=', '<NationalNavigator quickRequest={quickRequest} oesteRoute=');
 }

// Release candidate: clear stale national search on explicit navigation, preserve direct handoff.
s=s.replace("function changeTab(next){setTab(next);","function changeTab(next){if(next!=='nacional')setQuickRequest(null);setTab(next);");
s=s.replace("if(nearestGPS?.nearest){setNationalFocus","if(nearestGPS?.nearest){setQuickRequest(null);setNationalFocus");
s=s.replace("{tab!=='nacional'&&<section className=\"quicksearch\">","{tab==='inicio'&&<section className=\"quicksearch\">");
s=s.replace(/<button onClick=\{exportarJSON\}>Guardar cópia JSON<\/button>/g,'');
s=s.replace("ⓘ Sobre a aplicação","ⓘ Fontes oficiais e informação legal");
// Keep the inventory intact; expose only EDF and PN in the central inventory tab.
if(!s.includes('RJP_EDF_PN_FILTER')){
 const marker="{tab==='ativos'&&<main className=\"card\"><h2>Ativos ferroviários da base central</h2>";
 if(s.includes(marker)){
  s=s.replace(marker,"{tab==='ativos'&&<main className=\"card\"><h2>EDF · PN</h2>{/* RJP_EDF_PN_FILTER */}<div className=\"actions\"><button onClick={()=>setInventoryType('EDF')}>EDF — Edifícios</button><button onClick={()=>setInventoryType('PN')}>PN — Passagens de nível</button></div>");
  s=s.replace('const [assetsConfig,setAssetsConfig]',"const [inventoryType,setInventoryType]=useState('EDF'); const [assetsConfig,setAssetsConfig]");
  s=s.replace('{ativosCentrais.length} ativos;',"{ativosCentrais.filter(a=>a.tipo===inventoryType).length} ativos;");
  s=s.replace('ativosCentrais.slice(0,250).map(a=>','ativosCentrais.filter(a=>a.tipo===inventoryType).map(a=>');
 }
}
await writeFile(mainPath,s,'utf8');
await writeFile('src/navigator-v49.css',`
.leaflet-control-attribution{font-size:10px!important;line-height:1.3!important}.leaflet-control-attribution a{display:inline!important;padding:0!important;min-height:0!important;background:none!important;color:inherit!important;border:0!important;border-radius:0!important;font-size:inherit!important;font-weight:normal!important}
header{padding:10px 14px!important;gap:10px!important}
header h1{font-size:1.25rem!important;margin:0!important}
nav{display:flex!important;overflow-x:auto;gap:6px!important;padding:8px!important;scrollbar-width:thin}
nav button{flex:0 0 auto;white-space:nowrap;min-height:44px;padding:8px 12px!important;border-radius:12px!important}
.rjp-gps-nearest{border-radius:16px!important;padding:14px!important}
.rjp-gps-nearest-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
.rjp-gps-nearest p{margin:6px 0!important}
.quicksearch{gap:8px!important}
.quicksearch input{min-width:0}
.dashboard .stack{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px}
@media(max-width:600px){.quicksearch{flex-wrap:wrap}.quicksearch input{flex:1}.rjp-gps-nearest-top button{min-height:44px}.dashboard{display:block!important}}
`,'utf8');
const nationalPath='src/components/NationalNavigator.jsx';
let n=await readFile(nationalPath,'utf8');
n=n.replace(/Rede Ferroviária Nacional · V[\d.]+/g,'Rede Nacional');
n=n.replace(/<p>Geometria de toda a rede incorporada[^<]*<\/p>/g,'');
n=n.replace(/<p className="footnote">(?:O eixo nacional vem|Hectómetros estimados:|Toca no eixo realçado|Fontes: Infraestruturas de Portugal|Nunca se extrapola)[\s\S]*?<\/p>/g,'');
n=n.replace(/<p className="footnote">PK nacionais desenhados:[\s\S]*?<\/p>/g,'<p className="footnote">PK estimados, não certificados.</p>');
n=n.replace(/<p className="footnote">\{network\?\.linhas[\s\S]*?<\/p>/g,'');
n=n.replace('<p className="footnote">{NATIONAL_CATALOGUE_NOTE}</p>','');
n=n.replace(/\{calibration\.ready&&<p className="footnote">Calibração:[\s\S]*?<\/p>\}/g,'');

 if(!n.includes('quickRequest=null')){
 n=n.replace('initialLine=', 'quickRequest=null,initialLine=');
 n=n.replace("useState(initialLine)", "useState(quickRequest?.line?idForLine(quickRequest.line)||String(quickRequest.line).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''):initialLine)");
 n=n.replace("useState('115+350')","useState(quickRequest?.pk||'115+350')");
 n=n.replace("if(!focusLine)return;","if(quickRequest||!focusLine)return;");
 n=n.replace(' async function findRoad(', ' const quickDone=useRef(false); useEffect(()=>{if(quickRequest&&!quickDone.current&&!networkLoading){quickDone.current=true;findPK();}},[quickRequest,networkLoading,calibration]);\n async function findRoad(');

}
await writeFile(nationalPath,n,'utf8');

let sw=await readFile(swPath,'utf8');
sw=sw.replace(/const CACHE = 'rjp-navigator-webapp-[^']+';/,`const CACHE = 'rjp-navigator-webapp-v${version}';`);
if(!sw.includes("'data/ip/rail.json'")){
 const old="'data/linha-oeste-preload.json', 'data/rede-ferroviaria-nacional.json'";
 if(!sw.includes(old))throw Error('IP reapply: service worker cache list not found');
 sw=sw.replace(old,old+",\n  'data/ip/rail.json', 'data/ip/road.json', 'data/ip/stations.json'");
}
sw=sw.replace('Promise.allSettled(required.map(url => cache.add(url)))','cache.addAll(required)');
// Offline navigation must fall back on HTTP errors as well as network failures.
sw=sw.replace("if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(request, copy)); }\n      return response;", "if (!response.ok) throw new Error('Navigation unavailable');\n      const copy = response.clone(); event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)));\n      return response;");
sw=sw.replace("caches.match(request).then(cached => cached || fetch(request)", "caches.open(CACHE).then(cache => cache.match(request)).then(cached => cached || fetch(request)");
sw=sw.replace("if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(request, copy)); }", "if (response.ok) { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy))); }");
await writeFile(swPath,sw,'utf8');
console.log('IP Navigator interface + offline cache preserved');

// Trigger OTA after updating inventory regression expectations.
