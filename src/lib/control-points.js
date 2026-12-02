// Referências cadastrais fornecidas pelo utilizador, identificadas como públicas.
// Coordenadas WGS84; sujeitas a validação geométrica antes da interpolação.
const rows={norte:[[0,38.713719,-9.123057],[175321,39.967598,-8.633196],[223998,40.278409,-8.431113],[226001,40.294990,-8.422465],[336079,41.148725,-8.584816]],oeste:[[21190,38.797577,-9.313211],[100000,39.367502,-9.155845],[191191,40.009973,-8.813143],[200000,40.066496,-8.762147],[215257,40.148551,-8.848368]]};
export function mergeControlPoints(existing={}){
 const result={...existing};
 for(const [id,points] of Object.entries(rows)){
 const map=new Map(points.map(([pk,lat,lng])=>[pk,{lineId:id,pk,lat,lng,verified:false,source:'Referência cadastral IP fornecida pelo utilizador — por validar'}]));
 for(const a of existing[id]||[])map.set(Number(a.pk),a);
 result[id]=[...map.values()].sort((a,b)=>a.pk-b.pk);
 }
 return result;
}
