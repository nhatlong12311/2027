import {MODEL_IDS,MODEL_NAMES,GOTI,THOMSON,candidateTypical,candidateFit} from './candidate-models.js';
// Research-only browser reconstruction from original starter v0.2, 04 Dec 2026.
const BAE_ID="bae2019_table2_nonrrt_reconstruction_v0.1",BAE_SOURCE="https://www.mdpi.com/1999-4923/11/5/224",OMEGA=[0.6851472664069169,0.2167745119743332],SIGMA=0.253,HOUR=3600000;
const SPLIT=Object.freeze({"start":"2024-12-01T00:00:00+07:00","cut":"2025-12-01T00:00:00+07:00","end":"2026-12-01T00:00:00+07:00"});
function nval(v){if(v===null||v===undefined||typeof v==="boolean"||String(v).trim()==="")return null;const n=Number(v);return Number.isFinite(n)?n:null;}

function clock(v){
 if(typeof v!=="string")return null;
 const m=v.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/);
 if(!m)return null;
 const [y,mo,d,h,mi,ss]=m.slice(1,7).map(Number);
 if(mo<1||mo>12||d<1||d>new Date(Date.UTC(y,mo,0)).getUTCDate()||h>23||mi>59||(Number.isFinite(ss)&&ss>59))return null;
 const off=m[7];if(off&&off!=="Z"){const [hh,mm]=off.slice(1).split(":").map(Number);if(hh>14||mm>59||(hh===14&&mm!==0))return null;}
 const t=Date.parse(v+(off?"":"+07:00"));return Number.isFinite(t)?t:null;
}

function iso(t){return Number.isFinite(t)?new Date(t).toISOString():null;}

function person(r){return String(r?.sharedResearch?.patientCode||"").trim().toUpperCase();}

function isDemo(r){return r?.isDemo===true||/^AUC-DEMO(?:-|$)/i.test(r?.id||"");}

function activeRecords(records,demo){return (Array.isArray(records)?records:[]).filter(r=>r&&r.status!=="archived"&&(demo?isDemo(r):!isDemo(r)));}

function baeTypical(wt,crcl){
 if(!(wt>0&&crcl>0&&Number.isFinite(wt)&&Number.isFinite(crcl)))throw Error("Invalid Bae covariates");
 return {cl:2.82*Math.pow(crcl/72,.836),vc:31.8,q:11.7,vp:75.4*wt/60};
}

function baeIndividual(p,e){return {cl:p.cl*Math.exp(e[0]),vc:p.vc,q:p.q,vp:p.vp*Math.exp(e[1])};}

function biexponential(p){
 const k10=p.cl/p.vc,k12=p.q/p.vc,k21=p.q/p.vp,s=k10+k12+k21;
 const alpha=(s+Math.sqrt(Math.max(0,s*s-4*k10*k21)))/2,beta=k10*k21/alpha;
 if(!(alpha>beta&&beta>0))throw Error("Invalid two-compartment rates");
 const a=(alpha-k21)/(alpha-beta),b=1-a;
 return [[alpha,a],[beta,b]];
}

function twoCompartmentConcentration(p,doses,t){
 if(!Number.isFinite(t)||t<0)throw Error("Invalid PK query time");
 let c=0;
 for(const [k,w] of biexponential(p))for(const d of doses){
  if(!(d.amount>0&&d.end>d.start&&d.start>=0))throw Error("Invalid infusion");
  if(t<=d.start)continue;
  const duration=Math.min(t,d.end)-d.start,elapsed=Math.max(t-d.end,0);
  c+=w*d.amount/(d.end-d.start)/p.vc*(-Math.expm1(-k*duration))/k*Math.exp(-k*elapsed);
 }
 return c;
}

function twoCompartmentAuc(p,doses,start,end){
 if(!(end>start&&start>=0))throw Error("Invalid AUC window");
 const integrated=(k,x)=>{if(x<=0)return 0;const z=k*x;return Math.abs(z)<1e-4?x*x*(.5-z/6+z*z/24-z*z*z/120):(z+Math.expm1(-z))/(k*k);};
 let result=0;
 for(const [k,w] of biexponential(p))for(const d of doses){
  if(!(d.amount>0&&d.end>d.start&&d.start>=0))throw Error("Invalid infusion");
  const part=t=>integrated(k,t-d.start)-integrated(k,t-d.end);
  result+=w*d.amount/(d.end-d.start)/p.vc*(part(end)-part(start));
 }
 return result;
}

function negLogPosterior(e,typical,doses,samples){
 if(e.some(x=>!Number.isFinite(x)||Math.abs(x)>=8))return Infinity;
 const p=baeIndividual(typical,e);
 let out=.5*(e[0]**2/OMEGA[0]+e[1]**2/OMEGA[1]);
 for(const s of samples){
  const mu=twoCompartmentConcentration(p,doses,s.time),sd=SIGMA*mu;
  if(!(sd>0&&Number.isFinite(sd)&&s.value>0&&s.quantifier==="equal"))return Infinity;
  out+=Math.log(sd)+.5*((s.value-mu)/sd)**2;
 }
 return out;
}

function fitBae(typical,doses,samples){
 if(!samples.length)return {parameters:typical,eta:[0,0],converged:true,objective:null};
 const fn=e=>negLogPosterior(e,typical,doses,samples);
 const best=[];
 for(const center of [[0,0],[.5,-.5],[-.5,.5]]){
  let points=[center,[center[0]+.15,center[1]],[center[0],center[1]+.15]].map(x=>({x,f:fn(x)})),converged=false;
  const at=x=>({x,f:fn(x)});
  for(let i=0;i<400;i++){
   points.sort((a,b)=>a.f-b.f);const [a,b,c]=points;
   if(Number.isFinite(a.f)&&Math.max(...points.map(y=>Math.hypot(y.x[0]-a.x[0],y.x[1]-a.x[1])))<1e-7&&Math.abs(c.f-a.f)<1e-8){converged=true;break;}
   const mean=a.x.map((v,j)=>(v+b.x[j])/2),point=k=>at(mean.map((v,j)=>v+k*(v-c.x[j]))),reflection=point(1);
   if(reflection.f<a.f){const exp=point(2);points[2]=exp.f<reflection.f?exp:reflection;}
   else if(reflection.f<b.f)points[2]=reflection;
   else{
    const contracted=point(reflection.f<c.f?.5:-.5);
    if(contracted.f<Math.min(c.f,reflection.f))points[2]=contracted;
    else points=[a,...[b,c].map(y=>at(y.x.map((v,j)=>(v+a.x[j])/2)))];
   }
  }
  points.sort((a,b)=>a.f-b.f);
  if(converged&&Number.isFinite(points[0].f)&&points[0].x.every(x=>Math.abs(x)<7.99))best.push(points[0]);
 }
 if(!best.length)throw Error("MAP did not converge away from guard boundary");
 best.sort((a,b)=>a.f-b.f);
 return {parameters:baeIndividual(typical,best[0].x),eta:best[0].x,converged:true,objective:best[0].f};
}

function sampleRows(r){
 const t=r.tdm||{},s=r.sharedResearch||{},raw=[];
 for(const type of ["peak","trough"]){
  if(!t[type+"Time"]&&(t[type+"MgL"]===null||t[type+"MgL"]===undefined||t[type+"MgL"]===""))continue;
  const meta=s[type+"Meta"]||{};
  raw.push({...meta,id:meta.sampleId||r.id+"-first-"+type,type,time:t[type+"Time"],valueMgL:t[type+"MgL"],assay:meta.assay||t.assay,lloq:meta.lloq??t.lloq,uloq:meta.uloq??t.uloq,firstPair:true});
 }
 for(const [i,x] of (s.concentrations||[]).entries())if(x&&(x.sampleId||x.time||x.valueMgL!==""&&x.valueMgL!==null&&x.valueMgL!==undefined))raw.push({...x,id:x.sampleId||r.id+"-extra-"+(i+1),firstPair:false});
 const rows=raw.map(x=>({
  id:String(x.id),type:x.type||"unknown",time:clock(x.time),available:clock(x.availableTime),value:nval(x.valueMgL),quantifier:x.qualifier==="quantified"?"equal":x.qualifier==="below_lloq"?"less_than":x.qualifier==="above_uloq"?"greater_than":"unknown",timingQuality:x.timingQuality||"unknown",drawSite:x.drawSite||"unknown",resultStatus:x.resultStatus||"unknown",firstPair:x.firstPair,doseEventId:x.doseEventId||"",rrtPhase:x.rrtPhase||"",supportSessionId:x.supportSessionId||"",assay:x.assay||"",lloq:nval(x.lloq),uloq:nval(x.uloq),source:x.sourceRecord||"",notes:x.notes||""
 }));
 const byId=new Map(),byTime=new Map();
 for(const x of rows){byId.set(x.id,(byId.get(x.id)||0)+1);if(x.time!==null)byTime.set(x.time,(byTime.get(x.time)||0)+1);}
 return rows.map(x=>({...x,duplicate:byId.get(x.id)>1||(x.time!==null&&byTime.get(x.time)>1),usable:x.time!==null&&x.available!==null&&x.available>=x.time&&x.value>0&&x.quantifier==="equal"&&x.timingQuality==="actual"&&x.resultStatus==="final"&&["peripheral","central_venous","systemic_arterial"].includes(x.drawSite)&&(x.lloq===null||x.value>=x.lloq)&&(x.uloq===null||x.value<=x.uloq)&&byId.get(x.id)===1&&byTime.get(x.time)===1})).sort((a,b)=>(a.time??Infinity)-(b.time??Infinity));
}

function therapyStart(r){
 const times=(r.doses||[]).filter(d=>d?.timeSource==="actual"&&nval(d.amountMg)>0&&clock(d.start)!==null).map(d=>clock(d.start));
 return times.length?Math.min(...times):null;
}

// Scope amendment 2026-12-11: RRT/ECMO deferred, never silently coded as absent.
function populationScope(r){
 const s=r.sharedResearch||{},e=r.eligibility||{},flags=[s.rrtDuringEpisode,s.ecmoDuringEpisode,s.rrtAtStart,s.ecmoAtStart];
 if(flags.includes("yes")||(s.rrtEvents||[]).length||(s.ecmoEvents||[]).length||["crrt","dialysis","ecmo"].some(k=>e[k]==="yes"))return "deferred_rrt_ecmo";
 const age=nval(r.patient?.age);
 if(age!==null&&age<18)return "outside_adult";
 if(flags.some(x=>x!=="no"))return "unknown_support";
 if(e.adultIcu==="yes")return "icu";
 if(e.adultIcu==="no"&&age>=18)return "non_icu";
 return "unknown_ward";
}
function feasibilityInventory(records,{includeDemo=false}={}){
 const all=activeRecords(records,includeDemo),plan=cohortPlan(records,{includeDemo}),byId=new Map(plan.rows.map(x=>[x.episodeId,x]));
 const totals=[],months=[];
 const count=(label,rs)=>{
  const ss=rs.map(r=>({r,s:sampleRows(r)})),scope=rs.map(populationScope),selected=rs.filter(r=>r.sharedResearch?.bayesianUse==="yes");
  return {label,episodes:rs.length,patients:new Set(rs.map(person).filter(Boolean)).size,missingPatientCode:rs.filter(r=>!person(r)).length,selectedEpisodes:selected.length,withTdm:ss.filter(x=>x.s.length>0).length,withoutRecordedTdm:ss.filter(x=>!x.s.length).length,samples:ss.reduce((a,x)=>a+x.s.length,0),quantified:ss.reduce((a,x)=>a+x.s.filter(y=>y.usable).length,0),censored:ss.reduce((a,x)=>a+x.s.filter(y=>["less_than","greater_than"].includes(y.quantifier)).length,0),missingResultTime:ss.reduce((a,x)=>a+x.s.filter(y=>y.available===null).length,0),peakTroughLater:ss.filter(({r,s})=>{const p=s.find(x=>x.firstPair&&x.type==="peak"&&x.usable),t=s.find(x=>x.firstPair&&x.type==="trough"&&x.usable);return p&&t&&p.time<t.time&&r.sharedResearch?.firstPairReviewed==="yes"&&s.some(x=>x.usable&&x.time>Math.max(p.time,t.time,p.available,t.available));}).length,completeHistory:rs.filter(r=>r.regimen?.historyComplete==="yes"&&clock(r.regimen?.historyCompleteThrough)!==null).length,icu:scope.filter(x=>x==="icu").length,nonIcu:scope.filter(x=>x==="non_icu").length,deferred:scope.filter(x=>x==="deferred_rrt_ecmo").length,unknownScope:scope.filter(x=>x.startsWith("unknown")).length};
 };
 totals.push(count("Tất cả hồ sơ lưu",all));
 totals.push(count("ICU",all.filter(r=>populationScope(r)==="icu")));
 totals.push(count("Ngoài ICU",all.filter(r=>populationScope(r)==="non_icu")));
 totals.push(count("Ngoài phạm vi: RRT/ECMO",all.filter(r=>populationScope(r)==="deferred_rrt_ecmo")));
 totals.push(count("Chưa xác nhận phạm vi",all.filter(r=>populationScope(r).startsWith("unknown"))));
 const buckets=new Map();
 for(const r of all){
  const p=byId.get(r.id),t=p?.start,verified=r.sharedResearch?.episodeStartReviewed==="yes"&&r.sharedResearch?.shiftedDates==="no"&&Number.isFinite(t)&&(!r.sharedResearch?.sourceTherapyStart||clock(r.sharedResearch.sourceTherapyStart)===t);
  const key=verified?new Date(t+7*HOUR).toISOString().slice(0,7):"Chưa xác minh tháng";
  if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(r);
 }
 for(const [k,rs] of [...buckets.entries()].sort((a,b)=>a[0].localeCompare(b[0])))months.push(count(k,rs));
 return {scope:"adult_non_rrt_non_ecmo",totals,months,cohortCounts:plan.counts,notes:["Số đếm trên hồ sơ đã nhập, không thay mẫu số HIS toàn viện.","Số người giữa tháng hoặc phân nhóm có thể giao nhau; không cộng để suy tổng số người.","Cặp có mẫu về sau chỉ là cờ khả thi; chưa xác nhận mô hình hoặc cỡ mẫu."]};
}

function cohortPlan(records,{includeDemo=false}={}){
 const start=clock(SPLIT.start),cut=clock(SPLIT.cut),end=clock(SPLIT.end),all=activeRecords(records,includeDemo);
 const rows=all.map(r=>{
  const s=r.sharedResearch||{},t=therapyStart(r),code=person(r),age=nval(r.patient?.age);
  const scope=populationScope(r);let status="unresolved";
  if(scope==="deferred_rrt_ecmo"||scope==="outside_adult")status="outside_scope";
  else if(s.bayesianUse==="no")status="not_selected";
  else if(s.collectionMode==="prospective")status="prospective_registry";
  else if(s.bayesianUse!=="yes"||!code||!(age>=18)||s.episodeStartReviewed!=="yes"||s.shiftedDates!=="no"||t===null||(s.sourceTherapyStart&&clock(s.sourceTherapyStart)!==t))status="unresolved";
  else if(t<start||t>=end)status="out_of_window";
  else status=t<cut?"development":"temporal_test";
  return {episodeId:r.id,patientCode:code,start:t,status,scope,tdmSamples:sampleRows(r).length,usableSamples:sampleRows(r).filter(x=>x.usable).length,firstWard:s.initialWard||"",rrtAtStart:s.rrtAtStart||"unknown",ecmoAtStart:s.ecmoAtStart||"unknown"};
 });
 // All observed early episodes, including pending ones with a known person/date, block that person from independent late validation.
 const early=new Set(rows.filter(x=>x.patientCode&&x.start!==null&&x.start>=start&&x.start<cut).map(x=>x.patientCode));
 // Unknown-date / shifted or otherwise unresolved episodes may hide a developmental overlap.
 const uncertain=new Set(rows.filter(x=>x.patientCode&&x.status==="unresolved").map(x=>x.patientCode));
 for(const x of rows)if(x.status==="temporal_test"){if(early.has(x.patientCode))x.status="overlap_excluded";else if(uncertain.has(x.patientCode))x.status="unresolved_person_history";}
 return {provisional:true,window:SPLIT,rows,counts:Object.fromEntries(["development","temporal_test","overlap_excluded","unresolved_person_history","unresolved","out_of_window","not_selected","outside_scope"].map(k=>[k,rows.filter(x=>x.status===k).length]))};
}

function reviewedContext(r){
 const s=r.sharedResearch||{},p=r.patient||{},rv=s.baeReview||{},reasons=[],origin=therapyStart(r),horizon=clock(r.regimen?.historyCompleteThrough);
 if(r.status!=="reviewed")reasons.push("Hồ sơ chưa đối chiếu nguồn.");
 if(s.rrtDuringEpisode!=="no"||s.ecmoDuringEpisode!=="no"||s.rrtAtStart!=="no"||s.ecmoAtStart!=="no"||(s.rrtEvents||[]).length||(s.ecmoEvents||[]).length||["crrt","dialysis","ecmo"].some(k=>r.eligibility?.[k]==="yes"))reasons.push("Bae chưa hỗ trợ RRT/ECMO hoặc trạng thái chưa xác nhận.");
 if(rv.constantPk!=="yes")reasons.push("Chưa xác nhận CL/V/Q gần như không đổi trong toàn đoạn.");
 if(rv.drugFree!=="yes"||r.eligibility?.priorVancomycin7d!=="no"||!String(rv.initialBasis||"").trim())reasons.push("Cần xác nhận độc lập không còn thuốc lúc bắt đầu, có căn cứ nguồn.");
 if(origin===null||horizon===null||horizon<=origin||r.regimen?.historyComplete!=="yes"||s.episodeStartReviewed!=="yes")reasons.push("Chưa xác nhận lịch liều đầy đủ và mốc bắt đầu/kết thúc.");
 if(rv.crclWeightRule!=="actual")reasons.push("Nhánh Bae hiện chỉ hỗ trợ biến thể CG theo cân nặng thực tế đã xác nhận.");
 if(!(nval(p.age)>=18&&nval(p.age)<140&&nval(p.weightKg)>0&&["male","female"].includes(p.sex)))reasons.push("Thiếu tuổi, giới hoặc cân nặng.");
 const baselineAvailable=clock(rv.baselineAvailableTime),weightTime=clock(rv.weightTime),initialAvailable=clock(rv.initialAvailableTime);
 if(baselineAvailable===null||weightTime===null||baselineAvailable<weightTime||initialAvailable===null||origin===null||weightTime>origin)reasons.push("Thiếu giờ đo và giờ có thông tin nền hoặc xác nhận ban đầu.");
 const doses=(r.doses||[]).map(d=>({start:clock(d.start),end:clock(d.end),amount:nval(d.amountMg),quality:d.timeSource}));
 if(!doses.length||doses.some(d=>d.start===null||d.end===null||d.end<=d.start||!(d.amount>0)||d.quality!=="actual"))reasons.push("Có đoạn truyền thiếu lượng/giờ thực.");
 const sorted=[...doses].sort((a,b)=>(a.start??Infinity)-(b.start??Infinity));
 if(sorted.some((d,i)=>i>0&&d.start<sorted[i-1].end))reasons.push("Đoạn truyền chồng lấn, cần xác minh trước khi dùng Bae.");
 if((s.unknownDoseEvents||[]).length)reasons.push('Có sự kiện liều chưa xác nhận thực truyền.');
 if((s.omittedDoses||[]).some(d=>clock(d.scheduledTime)===null))reasons.push("Liều bỏ/không dùng chưa xác định giờ dự kiến.");
 const scr=(r.creatinines||[]).map(x=>({time:clock(x.time),available:clock(x.availableTime),value:nval(x.value),unit:x.unit,quality:x.timingQuality||"unknown"})).filter(x=>x.time!==null&&x.available!==null&&x.available>=x.time&&x.value>0&&["mg/dL","umol/L"].includes(x.unit)&&x.quality==="actual"&&origin!==null&&x.time<=origin&&x.time>=origin-24*HOUR).sort((a,b)=>b.time-a.time);
 if(!scr.length)reasons.push("Chưa có SCr nền 24 giờ trước liều đầu với giờ trả kết quả xác minh.");
 return {reasons,origin,horizon,baselineAvailable,initialAvailable,weightTime,scr,doses:origin===null?[]:doses.map(d=>({start:(d.start-origin)/HOUR,end:(d.end-origin)/HOUR,amount:d.amount})),patient:p};
}

function tasksForRecord(r,cohort,{modelIds=[BAE_ID],registeredAt=null,closedAt=null}={}){
 const ctx=reviewedContext(r),samples=sampleRows(r);
 const failures=[...ctx.reasons],rows=[];
 if(failures.length)return {rows,failures,sampleCount:samples.length};
 const {origin,horizon,baselineAvailable,initialAvailable,scr,doses,patient:p}=ctx;
 const prospective=cohort==="prospective_test";
 if(prospective&&(!Number.isFinite(registeredAt)||!(closedAt>registeredAt)))return {rows,failures:["Thiếu cửa sổ tiến cứu."],sampleCount:samples.length};
 const bounds=prospective?closedAt:cohort==="development"?clock(SPLIT.cut):clock(SPLIT.end);
 // Never use follow-up crossing the temporal boundary for primary model selection/validation.
 const targets=samples.filter(x=>x.usable&&(!prospective||x.time>registeredAt)&&x.time>origin&&x.time<=horizon&&x.time<bounds&&x.available<bounds);
 for(const target of targets){
  const baselineCut=Math.max(origin,baselineAvailable,initialAvailable);
  const knownBefore=samples.filter(x=>x.usable&&x.time>origin&&x.time<target.time&&x.available<target.time&&x.available<bounds&&x.time<=horizon);
  // t0 is retrospective and common across scenarios; always strictly before held-out draw.
  const availableScr=scr.filter(x=>x.available<target.time&&x.available<bounds);
  if(!availableScr.length||baselineCut>=target.time||target.available>=bounds)continue;
  const scr0=availableScr[0],t0=Math.max(baselineCut,scr0.available,...knownBefore.map(x=>x.available));
  if(t0>=target.time)continue;
  const wt=nval(p.weightKg),mgdl=scr0.unit==="umol/L"?scr0.value/88.4:scr0.value,crcl=(140-nval(p.age))*wt/(72*mgdl)*(p.sex==="female"?.85:1);
  if(!(crcl>0))continue;
  // Use only the actual, quantified systemic samples available at t0. No censored-likelihood fit in this JS version.
  const fitSamples=knownBefore.filter(x=>x.available<=t0).map(x=>({...x,time:(x.time-origin)/HOUR}));
  const trough=fitSamples.filter(x=>x.type==="trough").sort((a,b)=>a.time-b.time)[0];
  const pairPeak=fitSamples.find(x=>x.firstPair&&x.type==="peak"),pairTrough=fitSamples.find(x=>x.firstPair&&x.type==="trough");
  const pairValid=pairPeak&&pairTrough&&pairPeak.time<pairTrough.time&&r.sharedResearch?.firstPairReviewed==="yes";
  const definitions=[["prior",[]],...(trough?[["first_trough",[trough]]]:[]),...(fitSamples.length?[["all_available",fitSamples]]:[]),...(pairValid?[["paired_trough",[pairTrough]],["peak_trough",[pairPeak,pairTrough]]]:[])];
  for(const modelId of modelIds)for(const [scenario,fit] of definitions){
   const inputIds=fit.map(x=>x.id),rv=r.sharedResearch?.baeReview||{},height=nval(p.heightCm),ht=clock(rv.heightTime),ha=clock(rv.heightAvailableTime),bmi=height>0?wt/(height/100)**2:null;
   const bae=modelId===BAE_ID,relative=(target.time-origin)/HOUR;
   const extrapolation=bae?!(nval(p.age)>=21&&nval(p.age)<=98&&wt>=30&&wt<=126.7&&crcl>=4.57&&crcl<=279):!(wt>=20.4&&wt<=173.8&&mgdl>=.05&&mgdl<=25.3);
   const base={episodeId:r.id,patientCode:person(r),scope:populationScope(r),cohort,scenario,targetId:target.id,targetTime:iso(target.time),targetResultAvailable:iso(target.available),t0:iso(t0),fitIds:inputIds,observedMgL:target.value,modelId,analysisMode:"conditional_pk_prediction",covariateCrCl:crcl,modelCrCl:bae?crcl:Math.min(crcl,150),covariateAvailable:iso(scr0.available),bmi:!bae&&ha!==null&&ha<=t0?bmi:null,extrapolation,recordRevision:r.revision??null};
   const nearInfusion=x=>doses.some(d=>x>=d.start&&x<=d.end+.25);
   const completeDoseCount=new Set((r.doses||[]).filter(d=>clock(d.end)!==null&&clock(d.end)<target.time).map((d,i)=>d.doseEventId||d.sequence||i)).size;
   let reason="";
   if(!bae){
    if(!(bmi!==null&&bmi>0&&bmi<40&&ht!==null&&ha!==null&&ht<=origin&&ha>=ht&&ha<=t0))reason="Cần BMI <40 và chiều cao nền đã có trước t0.";
    else if(completeDoseCount<2)reason="Chưa đủ hai liều hoàn tất trước mẫu đích theo giới hạn địa phương.";
    else if(nearInfusion(relative)||fit.some(x=>nearInfusion(x.time)))reason="Mẫu trong truyền hoặc trong 15 phút sau kết thúc truyền.";
    else if(modelId===THOMSON&&1+.0154*(Math.min(crcl,150)-66)<=0)reason="CrCl ngoài miền CL dương của Thomson.";
   }
   if(reason){rows.push({...base,status:"ineligible",reason});continue;}
   try{
    const typical=bae?baeTypical(wt,crcl):candidateTypical(modelId,wt,crcl),posterior=bae?fitBae(typical,doses,fit):candidateFit(modelId,typical,doses,fit,twoCompartmentConcentration),pred=twoCompartmentConcentration(posterior.parameters,doses,relative);
    if(!(pred>0&&Number.isFinite(pred)))throw Error("Invalid predicted concentration");
    rows.push({...base,status:"success",predictedMgL:pred,pe:100*(pred-target.value)/target.value,eta:posterior.eta,parameters:posterior.parameters,objective:posterior.objective});
   }catch(e){rows.push({...base,status:"failed",reason:String(e.message||e)});}
  }
 }
 if(!rows.length)failures.push("Chưa có mẫu hệ thống định lượng, giờ lấy và trả kết quả hợp lệ, trong cửa sổ độc lập; hoặc hiệp biến chưa có trước mẫu.");
 return {rows,failures,sampleCount:samples.length};
}

function median(x){if(!x.length)return null;const a=[...x].sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;}

function performance(rows){
 if(!rows.length)return {n:0,medianPE:null,medianAPE:null,rmse:null,p20:null,p30:null};
 const pe=rows.map(x=>x.pe),abs=pe.map(Math.abs);
 return {n:rows.length,medianPE:median(pe),medianAPE:median(abs),rmse:Math.sqrt(rows.reduce((s,x)=>s+(x.predictedMgL-x.observedMgL)**2,0)/rows.length),p20:100*abs.filter(x=>x<=20).length/rows.length,p30:100*abs.filter(x=>x<=30).length/rows.length};
}

function percentile(a,p){if(!a.length)return null;const x=[...a].sort((a,b)=>a-b),h=(x.length-1)*p,i=Math.floor(h);return x[i]+(h-i)*(x[Math.min(i+1,x.length-1)]-x[i]);}

function summarizePredictions(attempts,bootstrap=2000,seed=2027){
 const rows=attempts.filter(x=>x.status==="success"&&!x.extrapolation&&Number.isFinite(x.pe)),by=new Map();
 for(const r of rows){if(!by.has(r.patientCode))by.set(r.patientCode,[]);by.get(r.patientCode).push(r);}
 const clusters=[...by.values()],within=clusters.map(performance),summary=performance(rows),metrics=["medianPE","medianAPE","rmse","p20","p30"],ci={},balanced={},balancedCI={};
 for(const k of metrics)balanced[k]=median(within.map(x=>x[k]).filter(Number.isFinite));
 let randomState=seed>>>0;const rnd=()=>{randomState=(Math.imul(1664525,randomState)+1013904223)>>>0;return randomState/4294967296;};
 const rep=Number.isInteger(bootstrap)?Math.max(0,Math.min(bootstrap,10000)):2000;
 if(clusters.length>=2&&rep>0){
  const values=Object.fromEntries(metrics.map(k=>[k,[]])),bv=Object.fromEntries(metrics.map(k=>[k,[]]));
  for(let i=0;i<rep;i++){const sample=Array.from({length:clusters.length},()=>clusters[Math.floor(rnd()*clusters.length)]);const m=performance(sample.flat()),w=sample.map(performance);for(const k of metrics){values[k].push(m[k]);bv[k].push(median(w.map(x=>x[k])));}}
  for(const k of metrics){ci[k]=[percentile(values[k],.025),percentile(values[k],.975)];balancedCI[k]=[percentile(bv[k],.025),percentile(bv[k],.975)];}
 }
 return {...summary,patients:clusters.length,attempted:attempts.length,failed:attempts.filter(x=>x.status==="failed").length,ineligible:attempts.filter(x=>x.status==="ineligible").length,extrapolation:attempts.filter(x=>x.status==="success"&&x.extrapolation).length,ci,patientBalanced:balanced,patientBalancedCI:balancedCI,bootstrapReplicates:rep,method:"Patient-cluster percentile bootstrap; median of within-patient metrics for patient-balanced analysis"};
}

function matchedDelta(left,right,bootstrap=2000,seed=2027){
 const key=x=>[x.patientCode,x.episodeId,x.targetId,x.t0].join("|"),ok=x=>x.status==="success"&&!x.extrapolation&&Number.isFinite(x.pe);
 const by=new Map(right.filter(ok).map(x=>[key(x),x])),pairs=left.filter(ok).filter(x=>by.has(key(x))).map(x=>({patient:x.patientCode,a:Math.abs(x.pe),b:Math.abs(by.get(key(x)).pe)})),clusters=new Map();
 for(const p of pairs){if(!clusters.has(p.patient))clusters.set(p.patient,[]);clusters.get(p.patient).push(p);}
 const groups=[...clusters.values()],d=x=>median(x.map(p=>p.b))-median(x.map(p=>p.a)),effect=pairs.length?d(pairs):null,values=[];
 let rng=seed>>>0;const rand=()=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/4294967296;};
 if(groups.length>=2)for(let i=0;i<Math.min(10000,Math.max(0,bootstrap));i++)values.push(d(Array.from({length:groups.length},()=>groups[Math.floor(rand()*groups.length)]).flat()));
 return {n:pairs.length,patients:groups.length,medianApeA:pairs.length?median(pairs.map(x=>x.a)):null,medianApeB:pairs.length?median(pairs.map(x=>x.b)):null,deltaMedianApe:effect,deltaCI:values.length?[percentile(values,.025),percentile(values,.975)]:null,note:"B minus A, percentage points; matched target and patient cluster bootstrap"};
}
function analyzeBayesian(records,{includeDemo=false,bootstrap=2000,lockedPlan=null,allowTest=false}={}){
 const locked=validBayesianPlan(lockedPlan),testUnlocked=includeDemo||allowTest||locked;
 const testModels=includeDemo?MODEL_IDS:locked?[lockedPlan.modelId]:allowTest?[BAE_ID]:[];
 const plan=cohortPlan(records,{includeDemo}),byId=new Map(activeRecords(records,includeDemo).map(r=>[r.id,r])),predictions=[],quality=[];
 for(const c of plan.rows){
  if(!["development","temporal_test"].includes(c.status)){quality.push({...c,reasons:[c.scope==="deferred_rrt_ecmo"?"RRT/ECMO ngoài phạm vi nghiên cứu hiện tại.":"Chưa vào giai đoạn phân tích độc lập: "+c.status]});continue;}
  if(c.status==="temporal_test"&&!testUnlocked){quality.push({...c,reasons:["Tập kiểm định đang che; cần khóa kế hoạch Bayesian trước khi mở."]});continue;}
  const out=tasksForRecord(byId.get(c.episodeId),c.status,{modelIds:c.status==="development"?MODEL_IDS:testModels});predictions.push(...out.rows);quality.push({...c,reasons:out.failures,attempted:out.rows.length,successful:out.rows.filter(x=>x.status==="success").length,ineligible:out.rows.filter(x=>x.status==="ineligible").length});
 }
 const groups=[],comparisons=[],modelComparisons=[],scenarioComparisons=[],subgroups=[];
 for(const cohort of ["development","temporal_test"]){
  const ids=cohort==="development"?MODEL_IDS:testModels;
  for(const modelId of ids){
   const select=scenario=>predictions.filter(x=>x.cohort===cohort&&x.modelId===modelId&&x.scenario===scenario);
   for(const scenario of ["prior","first_trough","all_available","paired_trough","peak_trough"])groups.push({cohort,modelId,scenario,...summarizePredictions(select(scenario),bootstrap)});
   for(const scope of ["icu","non_icu","unknown_ward","unknown_support"])for(const scenario of ["prior","first_trough","all_available","peak_trough"])subgroups.push({cohort,modelId,scope,scenario,...summarizePredictions(select(scenario).filter(x=>x.scope===scope),bootstrap)});
   const key=x=>[x.patientCode,x.episodeId,x.targetId,x.t0].join("|"),a=select("paired_trough").filter(x=>x.status==="success"&&!x.extrapolation),b=new Map(select("peak_trough").filter(x=>x.status==="success"&&!x.extrapolation).map(x=>[key(x),x])),matched=a.filter(x=>b.has(key(x))),paired=matched.map(x=>b.get(key(x)));
   comparisons.push({cohort,modelId,trough:summarizePredictions(matched,bootstrap),pair:summarizePredictions(paired,bootstrap),...matchedDelta(matched,paired,bootstrap)});
   scenarioComparisons.push({cohort,modelId,a:"prior",b:"all_available",...matchedDelta(select("prior"),select("all_available"),bootstrap)});
  }
  if(cohort==="development"||includeDemo)for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
   const select=id=>predictions.filter(x=>x.cohort===cohort&&x.modelId===id&&x.scenario==="all_available");
   modelComparisons.push({cohort,a:ids[i],b:ids[j],scenario:"all_available",...matchedDelta(select(ids[i]),select(ids[j]),bootstrap)});
  }
 }
 return {schema:"bayesian-validation-preview-2",modelId:locked?lockedPlan.modelId:BAE_ID,modelIds:MODEL_IDS,modelNames:MODEL_NAMES,source:BAE_SOURCE,clinicalStatus:"not_validated",analysisMode:"conditional_pk_prediction",protocol:includeDemo?"v0.3; synthetic verification":locked?"v0.3; locked candidate: "+MODEL_NAMES[lockedPlan.modelId]:allowTest?"v0.3; explicit test-only override":"v0.3; development comparison; test blinded",testUnlocked,lockedPlan:locked?lockedPlan:null,isDemo:includeDemo,generatedAt:new Date().toISOString(),scope:"adult_non_rrt_non_ecmo",plan,quality,predictions,groups,comparisons,modelComparisons,scenarioComparisons,subgroups,feasibility:feasibilityInventory(records,{includeDemo}),warnings:["Current scope: adults without RRT/ECMO; these groups are deferred.","Research-only static two-compartment candidates. Bae Table 2 reconstruction; Tong 2026 modified Goti and capped Thomson secondary control-stream reconstructions, not author-code verified.","Modified Goti no elderly SCr floor; capped Thomson uses actual-weight CG as explicit local adapter. Both cap CrCl at 150 and require verified BMI <40. Application ranges are not original development domains.","Only quantified final systemic samples with verified sampling/result times are fitted. Censored samples retained, not replaced by zero.","A posteriori uses only results available before target draw; subsequent actual infusions used for conditional PK, not prospective forecasts.","All candidates compared on development; one model locked before temporal test. Matched deltas descriptive, not multiplicity-adjusted tests.","No prediction interval, dose recommendation or independent AUC truth claim. Audit and hospital approval required."]};
}
function validBayesianPlan(p){
 const versionOK=p&&(p.version==="bae-preview-1"&&p.modelId===BAE_ID||p.version==="candidate-preview-2"&&MODEL_IDS.includes(p.modelId)&&typeof p.selectionRationale==="string"&&p.selectionRationale.trim().length>=10);
 return !!versionOK&&p.windowStart===SPLIT.start&&p.cutoff===SPLIT.cut&&p.windowEnd===SPLIT.end&&p.bootstrap===2000&&p.lockedAt&&clock(p.lockedAt)!==null&&typeof p.investigator==="string"&&p.investigator.trim().length>0&&typeof p.approvalRef==="string"&&p.approvalRef.trim().length>0&&typeof p.auditRef==="string"&&p.auditRef.trim().length>=5&&p.declaredBeforeTest===true;
}
function makeBayesianPlan({investigator,approvalRef,auditRef,declaredBeforeTest,modelId,selectionRationale,lockedAt=new Date().toISOString()}){
 const p={version:modelId?"candidate-preview-2":"bae-preview-1",modelId:modelId||BAE_ID,windowStart:SPLIT.start,cutoff:SPLIT.cut,windowEnd:SPLIT.end,bootstrap:2000,lockedAt,investigator,approvalRef,auditRef,declaredBeforeTest,...(modelId?{selectionRationale}:{})};
 if(!validBayesianPlan(p))throw Error("Kế hoạch cần chọn ứng viên, lý do, người phụ trách, phê duyệt và audit.");return p;
}
export {clock,SPLIT,matchedDelta,populationScope,feasibilityInventory,validBayesianPlan,makeBayesianPlan,BAE_ID,BAE_SOURCE,baeTypical,baeIndividual,twoCompartmentConcentration,twoCompartmentAuc,fitBae,sampleRows,cohortPlan,reviewedContext,tasksForRecord,summarizePredictions,analyzeBayesian};

export function createBayesianDemoRecords(){
 const results=[];
 const isoAt=(day,h)=>new Date(Date.parse(day+'T00:00:00+07:00')+h*HOUR).toISOString();
 for(let i=0;i<4;i++){
  const day=i===0?'2025-06-01':'2026-03-0'+(i+1),t=h=>isoAt(day,h),id='AUC-DEMO-BAYES-'+(i+1),p={age:55,sex:'male',weightKg:60,heightCm:165};
  const d=[{start:0,end:1.5,amount:600},{start:12,end:13.5,amount:600},{start:24,end:25.5,amount:600}],typical=baeTypical(60,72),actual=baeIndividual(typical,[.14+i*.11,.04-i*.06]);
  const values=i===0?[8.323048662374521,3.2999927220214578,7.54805646091814]:[3,11.5,35.5].map((h,j)=>twoCompartmentConcentration(actual,d,h)*(1+[.03,-.02,.06][j]));
  const m=h=>({availableTime:t(h),qualifier:'quantified',timingQuality:'actual',drawSite:'peripheral',resultStatus:'final',rrtPhase:'no_RRT'});
  const r={id,isDemo:true,schemaVersion:1,status:'reviewed',reviewedBy:'DEMO',reviewedAt:t(39),patient:p,eligibility:{adultIcu:i===0||i===2?'yes':'no',icuAtTdm:i===0||i===2?'yes':'no',firstEpisode:'yes',intermittent:'yes',priorVancomycin7d:'no',dialysis:'no',crrt:i===3?'yes':'no',ecmo:'no'},regimen:{maintenanceDoseMg:600,intervalH:12,historyComplete:'yes',historyCompleteThrough:t(40)},doses:d.map((x,j)=>({sequence:j+1,amountMg:x.amount,start:t(x.start+1),end:t(x.end+1),timeSource:'actual',note:'SYNTHETIC ONLY'})),creatinines:[{time:t(0),availableTime:t(.5),value:85*60/(72*72),unit:'mg/dL',timingQuality:'actual'}],renalFollowup:{},quality:{},tdm:{peakTime:t(4),peakMgL:values[0],troughTime:t(12.5),troughMgL:values[1],assay:'Giả lập',lloq:.1,uloq:100},notes:'DỮ LIỆU GIẢ LẬP; không phải hồ sơ bệnh nhân.',sharedResearch:{aucScope:'bayesian_only',bayesianUse:'yes',patientCode:'DEMO-B-'+(i+1),initialWard:i===0||i===2?'ICU':'Ngoài ICU',episodeStartReviewed:'yes',shiftedDates:'no',rrtDuringEpisode:i===3?'yes':'no',ecmoDuringEpisode:'no',rrtAtStart:i===3?'yes':'no',ecmoAtStart:'no',firstPairReviewed:'yes',peakMeta:m(4.5),troughMeta:m(13),baeReview:{constantPk:'yes',drugFree:'yes',initialBasis:'Ca giả lập độc lập bắt đầu drug-free',initialAvailableTime:t(.5),weightTime:t(0),baselineAvailableTime:t(.5),heightTime:t(0),heightAvailableTime:t(.5),crclWeightRule:'actual'},concentrations:[{sampleId:id+'-holdout',time:t(36.5),valueMgL:values[2],type:'trough',...m(37)}],rrtEvents:[],ecmoEvents:[],wardEvents:[],covariates:[]}};
  if(i===1){r.tdm.peakTime='';r.tdm.peakMgL='';r.sharedResearch.peakMeta={};r.sharedResearch.firstPairReviewed='no';}
  if(i===3){r.sharedResearch.rrtEvents=[{modality:'CVVHD',start:t(1),end:t(40),supportSessionId:'DEMO-RRT',timingQuality:'actual',settingsBasis:'delivered_measured',effluentMlH:2000,effluentBasis:'measured'}];}
  results.push(r);
 }
 return results;
}
