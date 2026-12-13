// Runs only on the institution server. Never serve this module or the linkage to browsers.
import {createHmac,createHash} from 'node:crypto';
import {prepareAnalysis,validationFrame} from './public/engine.mjs';
import {bucket,needsArb,validateReview} from './public/review.mjs';
import {codeOk,day} from './public/schema.mjs';
const requireThat=(x,msg)=>{if(!x)throw Error(msg);};
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function sampleV1(frame,plan,secret){
 requireThat(typeof secret==='string'&&secret.length>=32&&plan?.approval_ref?.trim()&&Number.isSafeInteger(plan.seed),'Chưa đủ cấu hình lấy mẫu.');
 requireThat(Array.isArray(plan.repeat_positions)&&plan.repeat_positions.every(x=>Number.isInteger(x)&&x>50),'Cần danh sách vị trí trích lặp đã duyệt sau 50 phiếu.');
 const order=(s,r)=>createHmac('sha256',secret).update(JSON.stringify([plan.seed,s,r.study_id,r.index_date])).digest('hex');
 const groups=new Map(),chosen=[],seen=new Set();
 for(const r of frame){
  requireThat(['systemic','paracetamol'].includes(r.arm)&&!seen.has(r.study_id)&&codeOk(r.study_id)&&day(r.index_date)!==null&&r.scr_base>0,'Kiểm tra tập V1.');
  seen.add(r.study_id);
  if(r.stratum==='S3')continue;
  const stratum=r.overlap?plan.overlap_priority:r.stratum;
  requireThat(['S1','S2a','S2b','S2c'].includes(stratum)&&(!r.overlap||['S2a','S2b'].includes(stratum)),'Cần xử lý tầng giao nhau theo quyết định đã duyệt.');
  const component=stratum==='S1'?r.component:null;
  if(stratum==='S1')requireThat(['both','admission','creatinine'].includes(component),'Thiếu thành phần kết cục.');
  const group=[r.arm,stratum,component].join('/');
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push({...r,stratum,component,rank:order('pick',r)});
 }
 const nPos=frame.filter(r=>r.stratum==='S1').length,nControl=frame.filter(r=>r.stratum==='S1'&&r.arm==='paracetamol').length;
 let sampledControl=0;
 for(const g of groups.values()){
  const {arm,stratum,component}=g[0];
  let n=stratum==='S1'?g.length:Math.min(g.length,stratum==='S2c'?50:100);
  if(stratum==='S1'&&arm==='paracetamol'){
   if(nPos>500&&nControl>200){
    n=plan.s1_control_counts?.[component];
    requireThat(Number.isInteger(n)&&n>=1&&n<=g.length,'Chưa phê duyệt phân bổ 200 chứng theo thành phần.');
   }
   sampledControl+=n;
  }
  for(const row of g.sort((a,b)=>a.rank.localeCompare(b.rank)).slice(0,n)){
   chosen.push({key:'V1-'+order('identifier',row).slice(0,20),sort:order('shuffle',row),
    link:{study_id:row.study_id,arm,stratum,component,sampling_fraction:n/g.length,available:g.length,drawn:n},
    values:{index_date:row.index_date,scr_base:String(row.scr_base)}});
  }
 }
 requireThat(sampledControl===(nPos>500?Math.min(nControl,200):nControl),'Tổng phân bổ chứng không khớp.');
 requireThat(chosen.length&&new Set(chosen.map(r=>r.key)).size===chosen.length&&plan.repeat_positions.every(x=>x<=chosen.length),'Không có hồ sơ phù hợp hoặc sai vị trí trích lặp.');
 return chosen.sort((a,b)=>a.sort.localeCompare(b.sort)).map(({key,link,values},i)=>({key,link,
  v:validateReview('B',{...values,batch:String(Math.floor(i/25)+1),order:String(i%25+1),double_abstract:i<50||plan.repeat_positions.includes(i+1)?'1':'0'}).v}));
}
function frameFor(data){
 const packet=prepareAnalysis(data);
 requireThat(!Object.values(packet.blocked).some(Boolean),'Cần đối chiếu tiêu chuẩn, hiệp biến và thời gian theo dõi.');
 return validationFrame(data).sort((a,b)=>a.study_id.localeCompare(b.study_id));
}
export function assignSample(data,reg,plan,secret,actor){
 requireThat(!data.settings.locked&&!reg.entries.some(x=>x.type==='B'),'Đã khóa hoặc đã giao V1. Không cấp lại mẫu.');
 const frame=frameFor(data),picks=sampleV1(frame,plan,secret);
 const at=new Date().toISOString(),source=sha(frame),planHash=sha(plan);
 return picks.map((item,i)=>({...item,version:reg.version+i+1,type:'B',actor,at,source,planHash}));
}
// Descriptive audit only. No refitting or automatic QBA priors.
export function adjudication(reg){
 const cases=new Map();
 for(const x of reg.entries){
  if(!cases.has(x.key))cases.set(x.key,{D:[],C:[]});
  const r=cases.get(x.key);
  if(['D','C'].includes(x.type))r[x.type].push(x.v);else r[x.type]=x;
 }
 const v1=[],v2=[];
 for(const [key,r] of cases){
  if(r.B){
   const d=r.D.map(x=>x.d4_class),arb=needsArb(d);
   const reference=d.length!==2?null:arb?r.D5?bucket(r.D5.v.d5_class):null:bucket(d[0]);
   v1.push({key,link:r.B.link,source:r.B.source,abstracts:r.C.length,ratings:d.length,arb,reference,classes:d,unavailable:r.C.length>0&&r.C.every(v=>v.chart_found==='3'),grade:arb?r.D5?.v.d5_class:d.length===2&&d[0]===d[1]?d[0]:null});
  }
  if(r.F)v2.push({key,interview:!!r.G,complete:r.F.v.f_status==='1'&&!!r.G&&!!r.H,classified:!!r.H,
    definite:r.H?.v.v2_nsaid_def,possible:r.H?.v.v2_nsaid_poss,link:r.F.link,
    invited:!!r.F.v.attempts?.length||!!r.F.v.f_consent,contacted:!!r.F.v.f_consent||r.F.v.attempts?.some(a=>['1','4','5'].includes(a.f_try_result)),
    agreed:['1','2'].includes(r.F.v.f_consent),
    offset:day(r.G?.v.g12_date)!==null&&day(r.F.v.index_date)!==null?day(r.G.v.g12_date)-day(r.F.v.index_date):null,
    finished:r.F.v.f_status==='1'&&!!r.G,
    days:r.H?.v.v2_days_max,source:r.H?.v.v2_source,card:r.H?.v.v2_cardonly,took:r.H?.v.v2_took_index,
    traditional:r.G?.v.g8_traditional==='1'||r.H?.v.classifications?.some(v=>['5','6'].includes(v.h_class))});
 }
 return {v1,v2};
}
export function formProgress(reg){
 const {v1,v2}=adjudication(reg);
 return {assigned:v1.length,abstracted:v1.filter(x=>x.abstracts>0).length,dual:v1.filter(x=>x.ratings===2).length,
  awaiting_arbitration:v1.filter(x=>x.arb&&!x.reference).length,closed:v1.filter(x=>x.reference).length,
  enrolled:v2.length,interviews:v2.filter(x=>x.interview).length,classified:v2.filter(x=>x.classified).length};
}
export function validationAudit(data,reg){
 const {v1,v2}=adjudication(reg);
 const linked=v1.filter(x=>x.link);
 const frame=linked.length?frameFor(data):[],hash=sha(frame);
 requireThat(linked.every(x=>x.source===hash),'Nguồn V1 đã thay đổi. Phải đối chiếu trước khi phân tích xác thực.');
 const cells=new Map();
 for(const {link,reference,arb,grade,unavailable} of linked){
  const id=[link.arm,link.stratum,link.component].join('|');
  if(!cells.has(id)){
   const {study_id,...cell}=link;
   cells.set(id,{...cell,unavailable:0,definite:0,probable:0,mixed:0,aki:0,no_aki:0,indeterminate:0,pending:0,arbitrations:0});
  }
  const cell=cells.get(id);cell[reference||'pending']++;cell.arbitrations+=Number(arb);cell.unavailable+=Number(unavailable);
  if(reference==='aki')cell[grade==='1'?'definite':grade==='2'?'probable':'mixed']++;
 }
 const kappa=agreement(linked.filter(v=>v.classes.length===2&&!v.classes.includes('4')).map(v=>v.classes.map(z=>bucket(z)==='aki')));
 return {registry_hash:sha(reg),kappa,progress:formProgress(reg),unlinked_v1:v1.length-linked.length,
  strata:[...cells.values()],v2_unlinked:v2.filter(x=>!x.link).length,
  by_arm:['systemic','paracetamol','topical'].map(arm=>{
   const s3=frame.filter(x=>x.arm===arm&&x.stratum==='S3');
   const f=v2.filter(x=>x.link?.arm===arm),observed=f.filter(x=>x.complete);
   const w=linked.filter(x=>x.link.arm===arm),pool=frame.filter(x=>x.arm===arm);
   const counts=Object.fromEntries(['S1','S2a','S2b','S2c','S2','creatinine','admission','both'].map(k=>[k,pool.filter(v=>v.stratum===k||v.component===k||k==='S2'&&v.stratum.startsWith('S2')).length]));
   // The chosen S2a/S2b priority is part of the actual sampling frame.
   for(const item of cells.values())if(item.arm===arm&&item.stratum.startsWith('S2')&&Number.isInteger(item.available))counts[item.stratum]=item.available;
   const split=['S2a','S2b','S2c'].map(k=>({n:counts[k],cell:[...cells.values()].find(x=>x.arm===arm&&x.stratum===k)}));
   const q2=counts.S2>0&&split.reduce((s,x)=>s+x.n,0)===counts.S2&&split.every(({n,cell})=>!n||cell&&!cell.pending&&cell.aki+cell.no_aki>0)?
    split.reduce((s,{n,cell})=>s+(n?n/counts.S2*cell.aki/(cell.aki+cell.no_aki):0),0):null;
   const invited=f.filter(x=>x.link.eligible&&x.invited),finished=invited.filter(x=>x.finished);
   const days=finished.map(x=>x.offset).filter(Number.isFinite).sort((a,b)=>a-b);
   const quant=p=>{const h=p*(days.length-1),i=Math.floor(h);return days[i]+(h-i)*(days[Math.ceil(h)]-days[i]);};
   const values=(key,n)=>Array.from({length:n},(_,i)=>observed.filter(x=>x[key]===String(i+1)).length).join(' / ');
   const frac=(k,z)=>z?k+' / '+z:null;
   const indexes=new Set(pool.map(v=>v.study_id+'|'+v.index_date));
   const cohort=data.tables?data.tables.reviews.filter(r=>r.part==='A'&&r.verified==='yes'&&indexes.has(r.patient_id+'|'+r.index_date)):[];
   const group=(age,egfr)=>+(+age>=65)*2+(+egfr<60);
   const valid=observed.filter(z=>Number.isFinite(z.link.age)&&Number.isFinite(z.link.egfr));
   const cellRates=[0,1,2,3].map(i=>{
    const ob=valid.filter(z=>group(z.link.age,z.link.egfr)===i);
    return {population:cohort.filter(z=>group(z.age,z.egfr)===i).length,n:ob.length,k:ob.filter(z=>z.definite).length};
   });
   const ready=pool.length&&cohort.length===pool.length&&valid.length===observed.length&&cellRates.every(c=>!c.population||c.n);
   const standardized=arm!=='systemic'&&ready?cellRates.reduce((s,c)=>s+(c.n?c.population/cohort.length*c.k/c.n:0),0):null;
   const response=flag=>{
    const z=invited.filter(x=>x.finished===flag),stats=k=>z.map(x=>x.link[k]).filter(Number.isFinite).sort((a,b)=>a-b);
    const quart=k=>{const a=stats(k);return a.length?[.25,.5,.75].map(p=>{const x=(a.length-1)*p,i=Math.floor(x);return a[i]+(x-i)*(a[Math.ceil(x)]-a[i]);}):null;};
    const knownSex=z.filter(x=>['male','female'].includes(x.link.sex));
    const indication={};for(const item of z)if(item.link.indication)indication[item.link.indication]=(indication[item.link.indication]||0)+1;
    return {n:z.length,age:quart('age'),egfr:quart('egfr'),women:knownSex.filter(x=>x.link.sex==='female').length,knownSex:knownSex.length,indication};
   };
   return {arm,frame:counts,q2,standardized,stratified:valid.length?cellRates.map(c=>c.n?c.k+'/'+c.n:'—').join(' · '):null,
    respondents:response(true),others:response(false),sampled:w.length,abstracted:w.filter(v=>v.abstracts>0).length,rated:w.filter(v=>v.ratings===2).length,arbitrated:w.filter(v=>v.arb).length,
    invited:invited.length,v2_completed:finished.length,contact_summary:[invited.filter(x=>x.contacted).length,invited.filter(x=>x.agreed).length,finished.length].join(' / '),
    interview_days:days.length?[.25,.5,.75].map(quant):null,
    days:values('days',3),sources:values('source',4),cards:frac(observed.filter(x=>x.card).length,observed.length),traditional:frac(observed.filter(x=>x.traditional).length,observed.length),
    adherence:frac(observed.filter(x=>x.took).length,observed.filter(x=>typeof x.took==='boolean').length),
    s3:s3.length,s3_observed60:s3.filter(x=>x.late!==null).length,s3_late:s3.filter(x=>x.late).length,
    v2_screened:f.length,v2_eligible:f.filter(x=>x.link.eligible).length,v2_classified:observed.length,
    definite:observed.filter(x=>x.definite).length,possible:observed.filter(x=>x.possible).length};
  })};
}
export function v2Link(frame,key,values){
 const r=Object.hasOwn(frame,key)?frame[key]:null;
 requireThat(r&&r.index_date===values.index_date&&typeof r.eligible==='boolean'&&String(+r.eligible)===values.f_eligible&&['systemic','paracetamol','topical'].includes(r.arm),'Mã V2, ngày chỉ số hoặc tiêu chuẩn không khớp danh sách được duyệt.');
 const link={arm:r.arm,eligible:r.eligible};
 if(Number.isFinite(r.age)&&r.age>=18&&r.age<=130)link.age=r.age;
 if(Number.isFinite(r.egfr)&&r.egfr>=15&&r.egfr<=250)link.egfr=r.egfr;
 if(['male','female'].includes(r.sex))link.sex=r.sex;
 if(['osteoarthritis','back_pain','gout','injury','headache','other'].includes(r.indication))link.indication=r.indication;
 return link;
}

// Binary agreement. The delta-method interval uses the full multinomial covariance.
export function agreement(pairs){
 const n=pairs.length;if(!n)return null;
 const c=[0,0,0,0];for(const [x,y] of pairs)c[2*Number(x)+Number(y)]++;
 const [a,b,d,e]=c.map(v=>v/n),p=a+b,q=a+d,po=a+e,pe=p*q+(1-p)*(1-q);
 const result={n,agreement:po,positive:2*e+b+d?2*e/(2*e+b+d):null,negative:2*a+b+d?2*a/(2*a+b+d):null};
 if(pe>=1||n<2)return result;
 const k=(po-pe)/(1-pe);
 const grad=[2*(p+q-1),2*q-1,2*p-1,0].map((h,i)=>(i===0||i===3?1:0)/(1-pe)+(po-1)*h/(1-pe)**2);
 const m=grad.reduce((s,g,i)=>s+c[i]*g/n,0),v=grad.reduce((s,g,i)=>s+c[i]*(g-m)**2/n**2,0);
 const half=1.95996398454*Math.sqrt(v);
 return {...result,estimate:k,lower:Math.max(-1,k-half),upper:Math.min(1,k+half)};
}
