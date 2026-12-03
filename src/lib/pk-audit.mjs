// Cross-validation of projected references. Never extrapolate or silently delete controls.
export function auditReferences(input,{maxError=25,minGap=5}={}){
 const points=input.filter(p=>Number.isFinite(p.pk)&&Number.isFinite(p.chainage)).sort((a,b)=>a.chainage-b.chainage);
 const rejected=input.length-points.length;
 const direction=Math.sign((points.at(-1)?.pk??0)-(points[0]?.pk??0));
 const coherent=points.length>=2&&direction!==0&&points.slice(1).every((p,i)=>p.chainage-points[i].chainage>=minGap&&Math.sign(p.pk-points[i].pk)===direction);
 const checks=[];
 if(coherent)for(let i=1;i<points.length-1;i++){
 const a=points[i-1],b=points[i],c=points[i+1];
 const predicted=a.pk+(c.pk-a.pk)*(b.chainage-a.chainage)/(c.chainage-a.chainage);
 checks.push({pk:b.pk,predicted,error:predicted-b.pk,span:c.chainage-a.chainage});
 }
 const max=checks.length?Math.max(...checks.map(x=>Math.abs(x.error))):null;
 return {count:points.length,rejected,coherent,checks,maxError:max,mae:checks.length?checks.reduce((s,x)=>s+Math.abs(x.error),0)/checks.length:null,status:!coherent?'incoherent':max===null?'unvalidated':max<=maxError?'cross-checked':'review'};
}
// Iterative diagnosis only: suspect controls remain intact until independently corroborated.
export function diagnoseIterations(input,options={}){
 const baseline=auditReferences(input,options), trials=[];
 if(baseline.status==='review'&&input.length>=5){
 for(let i=1;i<input.length-1;i++){
 const candidate=input.filter((_,j)=>j!==i),audit=auditReferences(candidate,options);
 if(audit.status==='cross-checked'&&audit.checks.length>=2)trials.push({suspect:input[i],audit});
 }
 }
 return {baseline,trials,accepted:input,requiresIndependentControl:trials.length>0};
}
