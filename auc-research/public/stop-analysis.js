// ICU cohort, draft v0.1. All risk differences are in percentage points.
import {normalCdf} from './statistics-exact.js';
import {prng,quantile} from './engine.js';
export const adjust=['delta','sofa','pressor','ventilation','cr','pip','lung'];
const finite=Number.isFinite,arms=[1,0],seed=20271201;
const sum=a=>a.reduce((s,x)=>s+x,0);
const bounds=a=>a.length?[Math.min(...a),Math.max(...a)]:null;
const complete=r=>adjust.every(k=>finite(r[k]));
const medians=x=>({n:x.length,q:[.25,.5,.75].map(p=>quantile(x,p))});

// Invert the large-sample rank test using order statistics of all pairwise shifts.
// Tie correction is used for U. The shift interval uses the uncorrected rank
// variance (conservative with ties), with outward rounding at the endpoints.
export function durationTest(early,continued){
 const n=early.length,m=continued.length,N=n+m,pairs=n*m;
 const result={groups:[medians(early),medians(continued)],shift:null,ci:null,p:null};
 if(!pairs)return result;
 const d=new Float64Array(pairs);
 let u=0,i=0;
 for(const x of early)for(const y of continued){d[i++]=x-y;u+=x>y?1:x===y?.5:0;}
 d.sort();result.shift=(d[Math.floor((pairs-1)/2)]+d[Math.floor(pairs/2)])/2;
 const counts=new Map();
 for(const x of [...early,...continued])counts.set(x,(counts.get(x)||0)+1);
 const ties=sum([...counts.values()].map(t=>t*t*t-t));
 const variance=pairs/12*(N+1-ties/(N*(N-1)));
 const rank=Math.floor(pairs/2-1.95996398454*Math.sqrt(pairs*(N+1)/12)-.5);
 if(Math.min(n,m)>=10&&rank>=0&&variance>0){
   result.ci=[d[rank],d[pairs-1-rank]];
   const z=Math.max(0,Math.abs(u-pairs/2)-.5)/Math.sqrt(variance);
   result.p=z===0?1:2*normalCdf(-z);
 }
 return result;
}

// Unpenalized logistic score on complete baseline variables. A singular design,
// a separated fit or lack of common support is reported, never replaced by 0.5.
function design(rows){
 const data=rows.filter(complete);
 if(!data.length)return null;
 const centers=adjust.map(k=>sum(data.map(r=>r[k]))/data.length);
 const scales=adjust.map((k,j)=>Math.sqrt(sum(data.map(r=>(r[k]-centers[j])**2))/data.length));
 if(scales.some(x=>x<1e-10))return null;
 return rows.map(r=>complete(r)?[1,...adjust.map((k,j)=>(r[k]-centers[j])/scales[j])]:null);
}
function solve(H,b,p){
 // Cholesky, H stored as a lower triangle in a flat buffer.
 for(let j=0;j<p;j++){
   for(let k=0;k<=j;k++){
     let v=H[j*p+k];
     for(let l=0;l<k;l++)v-=H[j*p+l]*H[k*p+l];
     if(j===k&&!(v>1e-10))return false;
     H[j*p+k]=j===k?Math.sqrt(v):v/H[k*p+k];
   }
   for(let k=0;k<j;k++)b[j]-=H[j*p+k]*b[k];
   b[j]/=H[j*p+j];
 }
 for(let j=p-1;j>=0;j--){
   for(let k=j+1;k<p;k++)b[j]-=H[k*p+j]*b[k];
   b[j]/=H[j*p+j];
 }
 return true;
}
function fit(rows,X,f){
 if(!X)return null;
 const p=adjust.length+1,b=new Float64Array(p),H=new Float64Array(p*p),score=new Float64Array(p);
 const ps=new Float64Array(rows.length),w=new Float64Array(rows.length);
 for(let iteration=0;iteration<40;iteration++){
   H.fill(0);score.fill(0);
   const min=[1,1],max=[0,0];
   for(let i=0;i<X.length;i++){
     const x=X[i],count=f[i];if(!x||!count)continue;
     let logit=0;
     for(let j=0;j<p;j++)logit+=x[j]*b[j];
     const e=1/(1+Math.exp(-logit)),a=rows[i].a;
     ps[i]=e;w[i]=count*(a?1-e:e);
     min[a]=Math.min(min[a],e);max[a]=Math.max(max[a],e);
     const z=count*e*(1-e);
     for(let j=0;j<p;j++){
       score[j]+=count*(a-e)*x[j];
       for(let k=0;k<=j;k++)H[j*p+k]+=z*x[j]*x[k];
     }
   }
   if(!solve(H,score,p))return null;
   const step=Math.max(...score.map(Math.abs));
   if(step<1e-8){
     if(Math.max(...min)>Math.min(...max)+1e-10)return null;
     return {ps,w,ranges:arms.map(a=>[min[a],max[a]])};
   }
   for(let j=0;j<p;j++)b[j]+=score[j];
 }
 return null;
}
function balance(rows,ids,weights){
 const measures=['age','ckd','lactate','toT0',...adjust];
 function summary(key,list,w){
   let n=0,s=0,q=0,den=0;
   for(const i of list){
     const x=rows[i][key],v=w?w[i]:1;if(!finite(x)||!v)continue;
     n++;s+=x*v;q+=x*x*v;den+=v;
   }
   return {n,mean:den?s/den:null,sd:den?Math.sqrt(Math.max(0,q/den-(s/den)**2)):null};
 }
 return measures.map(key=>{
   const raw=ids.map(list=>summary(key,list));
   const before=ids.map(list=>summary(key,list.filter(i=>complete(rows[i]))));
   const after=weights?ids.map(list=>summary(key,list,weights)):null;
   const sd=before.every(x=>x.n)?Math.hypot(before[0].sd,before[1].sd)/Math.SQRT2:0;
   const smd=pair=>pair?.every(x=>x.n)&&sd?(pair[0].mean-pair[1].mean)/sd:null;
   return {key,raw,before:smd(before),after:smd(after)};
 });
}
function effective(ids,w){
 const x=ids.map(i=>w[i]),sq=sum(x.map(v=>v*v));return sq?sum(x)**2/sq:null;
}

// Time in hours since T24. Event before tied censoring. 1=event of interest,
// 2/3=competing events, 4=early censoring, 0=observed to the horizon.
export function incidence(sorted,w,end){
 let atRisk=0;
 for(const r of sorted)atRisk+=w[r.i];
 if(!atRisk)return null;
 let s=1,risk=0,last=0;
 for(let j=0;j<sorted.length;){
   const t=sorted[j].t;
   if(t>end)break;
   let leave=0,events=0,other=0;
   do{
     const {i,c}=sorted[j++],v=w[i];
     leave+=v;
     if(c===1)events+=v;
     if(c===2||c===3)other+=v;
   }while(j<sorted.length&&sorted[j].t===t);
   if(!leave)continue;
   last=t;risk+=s*events/atRisk;
   s*=Math.max(0,1-(events+other)/atRisk);atRisk-=leave;
 }
 if(last<end&&s>1e-9)return null;
 return Math.min(1,Math.max(0,risk));
}
const endpoints=['h2','h2Received','h3','h3Received','severe','mrsa','h4','missingDeath','transfer','strict','missingInfection'];
function event(r,key,i){
 if(key==='h4')return r.risk===1&&finite(r.cause)&&finite(r.akiTime)?{i,c:r.cause,t:r.akiTime}:null;
 if(key.endsWith('Received')){
   const name=key.slice(0,2),t=r[name+'time'];
   if(!finite(r[name])||!finite(t)||!finite(r.deviation))return null;
   if(r.deviation>0&&r.deviation<t)return {i,c:4,t:r.deviation};
   return {i,c:r[name],t};
 }
 const y=key==='missingDeath'?r.h2??r.a:key==='missingInfection'?r.h3??r.a:r[key];
 return y===0||y===1?{i,c:y}:null;
}
function prepare(rows,ids,key){
 const end=({h4:336,h2Received:672,h3Received:720})[key];
 const lists=ids.map(list=>list.map(i=>event(rows[i],key,i)).filter(Boolean).sort((a,b)=>end?a.t-b.t:0));
 const describe=list=>({n:list.length,events:list.filter(x=>x.c===1).length,censored:list.filter(x=>x.c===4).length,
   deaths:list.filter(x=>x.c===2).length,discharges:list.filter(x=>x.c===3).length});
 const eligible=lists.map(list=>list.filter(x=>complete(rows[x.i])));
 const usable=eligible.every(list=>list.length>=30);
 const rates=w=>lists.map(list=>{
   if(end)return incidence(list,w,end);
   let d=0,n=0;
   for(const {i,c} of list){n+=w[i];d+=c*w[i];}
   return n?d/n:null;
 });
 return {key,usable,rates,counts:lists.map(describe),eligible:eligible.map(describe),indices:eligible.map(list=>list.map(x=>x.i))};
}
const difference=x=>x?.every(finite)?100*(x[0]-x[1]):null;
function evaluate(def,w){
 if(!w)return null;
 const rates=def.rates(w);
 return {rates,rd:difference(rates),ess:def.indices.map(idx=>effective(idx,w)),ci:null,valid:0};
}

export function sequence(h1,results,{ref,margin},clean){
 const pair=(a,b,limit)=>[a,b].every(k=>results[k].weighted?.ci?.[1]<limit);
 const primary=h1.ci!=null&&h1.shift<0&&h1.p!=null&&h1.p<.05&&h1.ci[1]<0;
 const safety=pair('h2','h2Received',10),infection=margin!=null&&pair('h3','h3Received',margin);
 const open3=!!ref&&clean.primary&&primary&&safety;
 const open4=open3&&clean.secondary&&infection;
 return {primary,safety,open3,infection:open3&&margin!=null&&clean.secondary?infection:null,
   open4,renal:open4&&clean.renal&&results.h4.weighted?.ci?results.h4.weighted.ci[1]<0:null};
}
export function simulateRows(){
 const rand=prng(6241),coin=p=>+(rand()<p),integer=n=>Math.floor(rand()*n);
 return Array.from({length:300},(_,i)=>{
   const a=+(i%3===0),sofa=3+integer(10)-a,age=30+integer(54);
   const h2=coin(.11+.012*sofa),h2time=h2?30+integer(635):672;
   const severe=coin(.08),mrsa=coin(.053),h3=+(severe||mrsa);
   const h3time=h3?1+integer(Math.min(severe?168:720,h2time)):720;
   const risk=coin(.84),cause=!risk?null:coin(.16)?1:h2&&h2time<=336?2:coin(.35)?3:coin(.08)?4:0;
   const akiTime=!risk?null:cause===0?336:cause===2?h2time:1+integer(Math.min(336,h2time));
   const review=coin(.8),proposal=review?coin(.6):0;
   return {a,sofa,age,delta:integer(7)-4,pressor:coin(.35+.02*sofa),ventilation:coin(.63),cr:58+integer(130),
     pip:coin(.37),lung:coin(.69),ckd:coin(.16),lactate:1+rand()*4,toT0:48+integer(25),
     duration:a?48+integer(13):86+integer(72),h2,h2time,h3,h3time,severe,mrsa,risk,cause,akiTime,
     deviation:coin(.08)?1+integer(25):0,transfer:h2,strict:h2&&coin(.85),review,proposal,
     accepted:proposal?coin(.72):null,crCount:risk?1+integer(13):null,check:0};
 });
}
export function analyzeStop(input){
 const {source,plan}=input;
 if(!['locked','demo','simulation'].includes(source))throw Error('Chưa khóa dữ liệu.');
 const rows=source==='simulation'?simulateRows():input.rows;
 const ids=arms.map(a=>rows.map((r,i)=>r.a===a?i:-1).filter(i=>i>=0));
 const sizes=ids.map(g=>g.length);
 const flow=input.flow||{screened:rows.length,enrolled:rows.length,classified:rows.length,early:sizes[0],continued:sizes[1],flagged:0};
 if(sum(sizes)!==rows.length||flow.early!==sizes[0]||flow.continued!==sizes[1])throw Error('Sai mẫu số T24.');
 const ref=String(plan?.ref||'').trim(),margin=ref&&plan.margin>0&&plan.margin<=10?+plan.margin:null;
 const h1=durationTest(...ids.map(g=>g.map(i=>rows[i].duration).filter(finite)));
 const n=rows.length,F=new Float64Array(n).fill(1),ok=ids.map(g=>g.filter(i=>complete(rows[i])).length);
 const small=Math.min(...sizes)<30,canFit=Math.min(...ok)>=30;
 const X=canFit?design(rows):null,model=fit(rows,X,F);
 const baseline=balance(rows,ids,model?.w);
 const reason=small?'Có nhóm dưới 30 ca tại T24. Chỉ trình bày kết quả thô cho H2–H4.':
   !canFit?'Có nhóm dưới 30 ca đủ bảy hiệp biến. Chưa hiệu chỉnh.':
   !model?'Không ước lượng được trọng số. Kiểm tra biến hằng, đồng tuyến tính, phân tách hoặc thiếu vùng chồng lấp.':'';
 const diagnostics={reason,complete:ok,checked:rows.filter(x=>x.check).length,
   ranges:model?.ranges||null,ess:model?ids.map(g=>effective(g,model.w)):null,
   risk:ids.map(g=>g.filter(i=>rows[i].risk===1).length),riskUnknown:rows.filter(r=>r.risk==null).length,
   unknownTreatment:rows.filter(r=>r.deviation==null).length,
   crCount:ids.map(g=>medians(g.map(i=>rows[i].crCount).filter(finite))),
   service:['review','proposal','accepted'].map(k=>{
     const known=rows.filter(r=>finite(r[k])&&(k!=='accepted'||r.proposal===1));
     return {key:k,n:known.length,yes:known.filter(r=>r[k]===1).length};
   })};
 const defs=endpoints.map(k=>prepare(rows,ids,k)),results={};
 for(const d of defs){
   const raw=evaluate(d,F);delete raw.ess;
   const weighted=d.usable?evaluate(d,model?.w):null;
   results[d.key]={counts:d.counts,eligible:d.eligible,raw,weighted};
 }
 // Bootstrap by original T24 arm. Refit propensity on each resample, including
 // rows missing a particular outcome. Resample patient indices, not time points.
 const active=[];
 for(const d of defs)for(const kind of ['raw','weighted']){
   const value=results[d.key][kind],counts=kind==='raw'?d.counts:d.eligible;
   if(value?.rd!=null&&counts.every(x=>x.n>=30&&x.events>0&&x.events<x.n))active.push({d,kind,value,samples:[]});
 }
 const random=prng(seed),draws=active.length?2000:0,f=new Float64Array(n);
 const refit=active.some(x=>x.kind==='weighted');
 for(let b=0;b<draws;b++){
   f.fill(0);
   for(const g of ids)for(let j=0;j<g.length;j++)f[g[Math.floor(random()*g.length)]]++;
   const w=refit?fit(rows,X,f)?.w:null;
   for(const item of active){
     const weights=item.kind==='raw'?f:w;if(!weights)continue;
     const rd=difference(item.d.rates(weights));
     if(finite(rd))item.samples.push(rd);
   }
 }
 for(const {value,samples} of active){
   value.valid=samples.length;
   if(samples.length>=.95*draws)value.ci=[quantile(samples,.025),quantile(samples,.975)];
 }
 const all=key=>results[key].counts.every((x,i)=>x.n===sizes[i]);
 const shared=!!model&&!diagnostics.checked&&!flow.flagged&&sum(ok)===n;
 const clean={primary:shared&&h1.groups.every((g,i)=>g.n===sizes[i])&&all('h2')&&all('h2Received'),
   secondary:shared&&all('h3')&&all('h3Received')&&all('severe')&&all('mrsa'),
   renal:shared&&!diagnostics.riskUnknown&&results.h4.counts.every((x,i)=>x.n===diagnostics.risk[i])};
 return {version:'stop-1.0',source,flow,plan:{ref,margin},seed,draws,h1,baseline,diagnostics,results,clean,
   sequence:sequence(h1,results,{ref,margin},clean)};
}
