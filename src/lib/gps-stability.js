// Confirm corridor changes with distinct fixes; never reuse an old PK.
export function stabilizeRailFix(state,result,fixId){
 const previous=state||{};
 if(!result?.nearest||result.farFromRail||result.ambiguous||result.gpsQuality==='GPS com precisão reduzida')return {state:{},result};
 const line=result.nearest.line;
 if(!previous.line||previous.line===line)return {state:{line,fixId},result};
 const count=previous.pending===line?(previous.fixId===fixId?previous.count:previous.count+1):1;
 if(count>=3)return {state:{line,fixId},result};
 return {state:{line:previous.line,pending:line,count,fixId},result:{...result,transitionPending:true,nearest:{...result.nearest,pk:null,pkLabel:null,calibrationStatus:'Mudança de linha por confirmar — '+count+'/3 leituras'}}};
}
