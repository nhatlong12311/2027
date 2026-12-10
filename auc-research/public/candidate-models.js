// Research reconstructions: see docs/BAYESIAN-MULTI-PRIOR.md.
export const BAE="bae2019_table2_nonrrt_reconstruction_v0.1";
export const GOTI="tong2026_modified_goti_nonrrt_v0.1";
export const THOMSON="tong2026_capped_thomson_nonrrt_v0.1";
export const MODEL_IDS=Object.freeze([BAE,GOTI,THOMSON]);
export const MODEL_NAMES=Object.freeze({[BAE]:"Bae 2019",[GOTI]:"Goti sửa đổi (Tong 2026)",[THOMSON]:"Thomson giới hạn CrCl (Tong 2026)"});
const specs={
 [GOTI]:{keys:["cl","vc","vp"],omega:[[.1584,0,0],[0,.6659,0],[0,0,.326]],add:1.42,prop:.197},
 [THOMSON]:{keys:["cl","vc","q","vp"],omega:[[.0729,.01,0,0],[.01,.0225,0,0],[0,0,.2401,0],[0,0,0,1.69]],add:1.6,prop:.15}
};
export function candidateTypical(id,wt,cg){
 if(!(Number.isFinite(wt)&&wt>0&&Number.isFinite(cg)&&cg>0))throw Error("Invalid covariates");
 const c=Math.min(cg,150);let p;
 if(id===GOTI)p={cl:4.5*(c/120)**.8,vc:58.4*wt/70,q:6.5,vp:38.4};
 else if(id===THOMSON)p={cl:2.99*(1+.0154*(c-66)),vc:.675*wt,q:2.28,vp:.732*wt};
 else throw Error("Unknown candidate");
 if(Object.values(p).some(v=>!(v>0&&Number.isFinite(v))))throw Error("Nonpositive population PK parameter");return p;
}
function cholesky(a){
 const l=a.map(r=>r.map(()=>0));for(let i=0;i<a.length;i++)for(let j=0;j<=i;j++){
  let v=a[i][j];for(let k=0;k<j;k++)v-=l[i][k]*l[j][k];
  if(i===j){if(!(v>0))throw Error("Prior covariance not positive definite");l[i][j]=Math.sqrt(v);}else l[i][j]=v/l[j][j];
 }return l;
}
export function candidateFit(id,typical,doses,samples,concentration){
 const s=specs[id];if(!s)throw Error("Unknown candidate");
 const n=s.keys.length,l=cholesky(s.omega),zero=Array(n).fill(0);
 const eta=z=>l.map((r,i)=>r.slice(0,i+1).reduce((a,v,j)=>a+v*z[j],0));
 const parameters=z=>{const p={...typical},e=eta(z);s.keys.forEach((k,i)=>p[k]*=Math.exp(e[i]));return p;};
 if(!samples.length)return {parameters:{...typical},eta:zero,converged:true,objective:null};
 const loss=z=>{
  if(z.some(v=>!Number.isFinite(v)||Math.abs(v)>=8))return Infinity;
  let f=z.reduce((a,v)=>a+v*v/2,0);const p=parameters(z);
  try{for(const o of samples){
   if(o.quantifier!=="equal"||!(o.value>0))return Infinity;
   const mu=concentration(p,doses,o.time),sd=Math.hypot(s.add,s.prop*mu);
   if(!(Number.isFinite(mu)&&mu>=0&&Number.isFinite(sd)&&sd>0))return Infinity;
   f+=Math.log(sd)+.5*((o.value-mu)/sd)**2;
  }}catch{return Infinity;}return f;
 };
 const at=x=>({x,f:loss(x)}),solutions=[];
 for(const center of [zero,zero.map((_,i)=>i%2?.6:-.6),zero.map((_,i)=>i%2?-.6:.6)]){
  let points=[at(center.slice()),...zero.map((_,j)=>at(center.map((v,i)=>v+(i===j?.25:0))))],converged=false;
  for(let iter=0;iter<1400;iter++){
   points.sort((a,b)=>a.f-b.f);const best=points[0],worst=points[n];
   if(Number.isFinite(best.f)&&worst.f-best.f<1e-9&&Math.max(...points.map(p=>Math.hypot(...p.x.map((v,j)=>v-best.x[j]))))<1e-6){converged=true;break;}
   const mean=zero.map((_,j)=>points.slice(0,n).reduce((a,p)=>a+p.x[j],0)/n),p=k=>at(mean.map((v,j)=>v+k*(v-worst.x[j]))),r=p(1);
   if(r.f<best.f){const e=p(2);points[n]=e.f<r.f?e:r;}
   else if(r.f<points[n-1].f)points[n]=r;
   else{const c=p(r.f<worst.f?.5:-.5);if(c.f<Math.min(r.f,worst.f))points[n]=c;else points=[best,...points.slice(1).map(q=>at(q.x.map((v,j)=>(v+best.x[j])/2)))];}
  }
  points.sort((a,b)=>a.f-b.f);
  if(converged&&Number.isFinite(points[0].f)&&points[0].x.every(v=>Math.abs(v)<7.99))solutions.push(points[0]);
 }
 if(!solutions.length)throw Error("MAP did not converge away from prior guard");
 solutions.sort((a,b)=>a.f-b.f);const best=solutions[0],grad=best.x.map((v,i)=>{const hi=best.x.slice(),lo=best.x.slice();hi[i]+=1e-5;lo[i]-=1e-5;return (loss(hi)-loss(lo))/2e-5;});
 if(!grad.every(Number.isFinite)||Math.hypot(...grad)>1e-3)throw Error("MAP stationarity check failed");
 return {parameters:parameters(best.x),eta:eta(best.x),converged:true,objective:best.f};
}
