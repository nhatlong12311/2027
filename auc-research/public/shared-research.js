// Shared episode capture. Keep source facts, AUC screening and Bayesian readiness separate.
function timeMs(value){
  if(typeof value!=='string')return null;
  const m=value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/);
  if(!m)return null;
  const [y,mo,d,h,mi,s]=m.slice(1,7).map(Number);
  if(mo<1||mo>12||d<1||d>new Date(Date.UTC(y,mo,0)).getUTCDate()||h>23||mi>59||(Number.isFinite(s)&&s>59))return null;
  if(m[7]&&m[7]!=='Z'){const [oh,om]=m[7].slice(1).split(':').map(Number);if(oh>14||om>59||(oh===14&&om!==0))return null;}
  const t=Date.parse(value+(m[7]?'':'+07:00'));
  return Number.isFinite(t)?t:null;
}

function numeric(v){if(v===null||v===undefined||typeof v==='boolean'||String(v).trim()==='')return null;const n=Number(v);return Number.isFinite(n)?n:null;}

function validTime(v){const t=timeMs(v);return t===null?null:new Date(t).toISOString();}

function codedPatient(r){return String(r.sharedResearch?.patientCode||'').trim().toUpperCase();}

function aucScreeningRecords(records,includeProspective=false){return (Array.isArray(records)?records:[]).filter(r=>r&&r.status!=='archived'&&(includeProspective||r.sharedResearch?.collectionMode!=='prospective')&&typeof r==='object'&&!['bayesian_only','pending'].includes(r.sharedResearch?.aucScope));}

function duplicateAucPatients(records,includeProspective=false){
  const groups=new Map();
  for(const r of aucScreeningRecords(records,includeProspective)){
    if(r.status==='archived'||r.eligibility?.firstEpisode!=='yes')continue;
    const code=codedPatient(r)||String(r.id||'').toUpperCase();
    if(!code)continue;
    if(!groups.has(code))groups.set(code,[]);
    groups.get(code).push(r.id);
  }
  return new Set([...groups.values()].filter(a=>a.length>1).flat());
}

function markAucDuplicate(row,conflicts){
  if(!conflicts.has(row.id))return row;
  const message='Trùng người bệnh: có nhiều đợt được đánh dấu là đợt đủ tiêu chuẩn đầu tiên. Rà soát mã người bệnh và chọn đúng một đợt trước khi phân tích.';
  row.eligibleMain=false;row.eligibleSensitivity=false;
  for(const key of ['hardExclusionReasons','exclusionReasons']){row[key]??=[];if(!row[key].includes(message))row[key].push(message);}
  row.issues??=[];if(!row.issues.some(x=>x.field==='sharedResearch.patientCode'&&x.message===message))row.issues.push({severity:'error',field:'sharedResearch.patientCode',message,blocking:true});
  return row;
}

function collectSamples(record){
  const t=record.tdm||{},s=record.sharedResearch||{},issues=[],rows=[],byTime=new Map();
  const has=v=>v!==undefined&&v!==null&&String(v).trim()!=='';
  const add=(row,source)=>{
    if(!has(row.time)&&!has(row.valueMgL))return;
    const value=numeric(row.valueMgL),lloq=numeric(row.lloq),uloq=numeric(row.uloq),timeUtc=validTime(row.time);
    let qualifier=row.qualifier||'unknown';
    if(source==='first_tdm'&&!row.qualifier){
      qualifier=value===null?'unknown':lloq!==null&&value<lloq?'below_lloq':uloq!==null&&value>uloq?'above_uloq':'quantified';
    }
    const normalized={source,sourceTime:row.time||'',timeUtc,type:row.type||'unknown',valueMgL:value,qualifier,assay:row.assay||'',lloq,uloq};
    if(!timeUtc)issues.push('Có mẫu nồng độ thiếu hoặc sai giờ lấy mẫu.');
    if(qualifier==='quantified'&&(!(value>0)||(lloq!==null&&value<lloq)||(uloq!==null&&value>uloq)))issues.push('Có mẫu định lượng không hợp lệ hoặc ngoài giới hạn định lượng.');
    if(qualifier==='unknown')issues.push('Có mẫu chưa xác định trạng thái định lượng.');
    if(timeUtc&&byTime.has(timeUtc)){
      const previous=byTime.get(timeUtc);
      if(previous.valueMgL===value&&previous.qualifier===qualifier&&previous.type===normalized.type){
        issues.push('Có mẫu lặp giống nhau ở cùng giờ; chỉ xuất một lần.');
        return;
      }
      issues.push('Có mẫu cùng giờ nhưng khác nồng độ, loại mẫu hoặc trạng thái. Cần đối chiếu; chưa dùng để kiểm định.');
    }
    if(timeUtc&&!byTime.has(timeUtc))byTime.set(timeUtc,normalized);
    rows.push(normalized);
  };
  for(const type of ['peak','trough'])add({...(s[type+'Meta']||{}),type,time:t[type+'Time'],valueMgL:t[type+'MgL'],assay:t.assay,lloq:t.lloq,uloq:t.uloq},'first_tdm');
  for(const row of Array.isArray(s.concentrations)?s.concentrations:[])add(row||{},'additional');
  rows.sort((a,b)=>(a.timeUtc||'9999').localeCompare(b.timeUtc||'9999'));
  return {rows,issues:[...new Set(issues)]};
}

function sharedCaseStatus(record){
  const s=record.sharedResearch||{},p=record.patient||{},e=record.eligibility||{},r=record.regimen||{},sample=collectSamples(record);
  const reasons=[];
  const knownFlag=v=>v==='yes'||v==='no';
  const group=s.rrtDuringEpisode==='yes'&&s.ecmoDuringEpisode==='yes'?'RRT + ECMO':s.ecmoDuringEpisode==='yes'?'ECMO':s.rrtDuringEpisode==='yes'?'RRT / CRRT':e.adultIcu==='yes'?'ICU':e.adultIcu==='no'?'Ngoài ICU / khác':'Chưa xác định';
  const candidate=s.bayesianUse==='yes';
  if(!candidate)reasons.push(s.bayesianUse==='no'?'Không chọn vào bộ sàng lọc Bayesian.':'Chưa xác nhận đưa vào bộ sàng lọc Bayesian.');
  if(!/^[A-Z0-9][A-Z0-9-]{0,47}$/.test(codedPatient(record)))reasons.push('Thiếu mã người bệnh đã mã hóa dùng chung giữa các đợt.');
  if(!(numeric(p.age)>=18&&numeric(p.age)<140))reasons.push('Chưa xác nhận người lớn hoặc tuổi không hợp lệ.');
  if(!['male','female'].includes(p.sex)||!(numeric(p.weightKg)>0))reasons.push('Thiếu giới hoặc cân nặng.');
  if(!knownFlag(e.adultIcu)||!knownFlag(e.intermittent))reasons.push('Chưa xác nhận vị trí điều trị hoặc đường truyền ngắt quãng.');
  if(e.intermittent==='no'&&!['continuous','other'].includes(s.otherAdministration))reasons.push('Cần ghi kiểu dùng khác truyền ngắt quãng.');
  const doses=Array.isArray(record.doses)?record.doses:[];
  if(!doses.length||r.historyComplete!=='yes'||timeMs(r.historyCompleteThrough)===null)reasons.push('Chưa xác nhận đủ lịch sử liều và mốc kết thúc ghi nhận.');
  if(doses.some(d=>!(numeric(d.amountMg)>0)||timeMs(d.start)===null||timeMs(d.end)===null||timeMs(d.end)<=timeMs(d.start)||d.timeSource!=='actual'))reasons.push('Có liều thiếu giá trị hoặc giờ truyền thực tế.');
  const validDoses=doses.filter(d=>timeMs(d.start)!==null&&timeMs(d.end)!==null&&timeMs(d.end)>timeMs(d.start)&&numeric(d.amountMg)>0);
  const first=validDoses.length?Math.min(...validDoses.map(d=>timeMs(d.start))):null;
  const observed=sample.rows.filter(x=>x.qualifier==='quantified'&&x.valueMgL>0&&x.timeUtc&&first!==null&&Date.parse(x.timeUtc)>=first&&timeMs(r.historyCompleteThrough)!==null&&Date.parse(x.timeUtc)<=timeMs(r.historyCompleteThrough));
  if(!observed.length)reasons.push('Chưa có mẫu nồng độ định lượng hợp lệ trong khoảng lịch sử đã xác nhận.');
  if(sample.issues.some(x=>!x.includes('chỉ xuất một lần')))reasons.push(...sample.issues.filter(x=>!x.includes('chỉ xuất một lần')));
  const scr=Array.isArray(record.creatinines)?record.creatinines:[];
  if(!scr.some(x=>numeric(x.value)>0&&timeMs(x.time)!==null&&['mg/dL','umol/L'].includes(x.unit)))reasons.push('Thiếu creatinin hợp lệ kèm giờ và đơn vị.');
  const validEvent=x=>timeMs(x.start)!==null&&(x.ongoing==='yes'?!x.end:timeMs(x.end)!==null&&timeMs(x.end)>timeMs(x.start));
  if(!knownFlag(s.rrtDuringEpisode)||!knownFlag(s.ecmoDuringEpisode))reasons.push('Chưa xác nhận tình trạng RRT/ECMO trong toàn đợt.');
  for(const [flag,key,label] of [['rrtDuringEpisode','rrtEvents','RRT/CRRT'],['ecmoDuringEpisode','ecmoEvents','ECMO']]){
    const events=Array.isArray(s[key])?s[key]:[];
    if(s[flag]==='yes'&&(!events.length||events.some(x=>!validEvent(x)||!String(x.modality||'').trim())))reasons.push('Thiếu phương thức hoặc khoảng thời gian '+label+'.');
    if(s[flag]==='no'&&events.length)reasons.push('Thông tin '+label+' mâu thuẫn với nhật ký can thiệp.');
  }
  if((e.crrt==='yes'||e.dialysis==='yes')&&s.rrtDuringEpisode==='no')reasons.push('Thông tin RRT toàn đợt mâu thuẫn với cờ sàng lọc AUC.');
  if(e.ecmo==='yes'&&s.ecmoDuringEpisode==='no')reasons.push('Thông tin ECMO toàn đợt mâu thuẫn với cờ sàng lọc AUC.');
  return {id:record.id,patientCode:codedPatient(record),group,candidate,bayesianUse:s.bayesianUse||'unknown',aucScope:['bayesian_only','pending'].includes(s.aucScope)?s.aucScope:'candidate',sampleCount:sample.rows.length,quantifiedCount:observed.length,doseCount:doses.length,coreReady:candidate&&!reasons.length,reasons:[...new Set(reasons)],sampleWarnings:sample.issues};
}

function buildBayesianDataset(input,{includeDemo=false}={}){
  const isDemo=r=>r?.isDemo===true||/^AUC-DEMO(?:-|$)/i.test(r?.id||'');
  const all=(Array.isArray(input)?input:[]).filter(r=>r&&r.status!=='archived'&&(includeDemo?isDemo(r):!isDemo(r)));
  const rows=all.map(sharedCaseStatus),selected=all.filter(r=>r.sharedResearch?.bayesianUse==='yes');
  const groups={};for(const r of rows.filter(x=>x.candidate)){groups[r.group]=(groups[r.group]||0)+1;}
  const statusById=new Map(rows.map(r=>[r.id,r]));
  const link=r=>({episodeId:r.id,patientCode:codedPatient(r)});
  const event=(r,x)=>({...link(r),startSource:x.start||'',endSource:x.end||'',startUtc:validTime(x.start),endUtc:validTime(x.end),ongoing:x.ongoing||'',modality:x.modality||''});
  const bundle={schema:'vancomycin-shared-1',purpose:'Research data exchange for Pop-PK/Bayesian model evaluation; not an evaluated model or dosing tool',isDemo:includeDemo,generatedAt:new Date().toISOString(),timeZone:'Asia/Ho_Chi_Minh',counts:{all:all.length,selected:selected.length,pending:rows.filter(r=>r.bayesianUse!=='yes'&&r.bayesianUse!=='no').length,notSelected:rows.filter(r=>r.bayesianUse==='no').length,coreReady:rows.filter(r=>r.coreReady).length,aucScreening:rows.filter(r=>r.aucScope==='candidate').length,groups},quality:rows,episodes:[],infusions:[],samples:[],creatinines:[],rrtEvents:[],ecmoEvents:[],covariates:[]};
  for(const r of selected){
    const p=r.patient||{},s=r.sharedResearch||{},e=r.eligibility||{},reg=r.regimen||{},status=statusById.get(r.id);
    bundle.episodes.push({...link(r),collectionMode:s.collectionMode||"retrospective",prospectiveAt:s.prospectiveAt||"",group:status.group,aucScope:status.aucScope,coreReady:status.coreReady,age:numeric(p.age),sex:p.sex||'',weightKg:numeric(p.weightKg),heightCm:numeric(p.heightCm),weightSource:p.weightSource||'',icuAtStart:e.adultIcu||'',icuAtFirstTdm:e.icuAtTdm||'',intermittent:e.intermittent||'',otherAdministration:s.otherAdministration||'',infection:p.infection||'',mrsa:p.mrsa||'',mic:numeric(p.mic),ventilation:p.ventilation||'',vasopressors:p.vasopressors||'',nephrotoxins:Array.isArray(p.nephrotoxins)?p.nephrotoxins.join(';'):'',priorVancomycin7d:e.priorVancomycin7d||'',historyComplete:reg.historyComplete||'',historyCompleteThroughUtc:validTime(reg.historyCompleteThrough),rrtDuringEpisode:s.rrtDuringEpisode||'',ecmoDuringEpisode:s.ecmoDuringEpisode||'',recordRevision:r.revision??null});
    for(const d of r.doses||[])bundle.infusions.push({...link(r),sequence:numeric(d.sequence),amountMg:numeric(d.amountMg),startSource:d.start||'',endSource:d.end||'',startUtc:validTime(d.start),endUtc:validTime(d.end),timeSource:d.timeSource||''});
    for(const c of collectSamples(r).rows)bundle.samples.push({...link(r),...c});
    for(const c of r.creatinines||[])bundle.creatinines.push({...link(r),timeSource:c.time||'',timeUtc:validTime(c.time),value:numeric(c.value),unit:c.unit||'',assay:c.assay||r.renalFollowup?.creatinineAssay||''});
    for(const x of s.rrtEvents||[])bundle.rrtEvents.push({...event(r,x),bloodFlowMlMin:numeric(x.bloodFlowMlMin),dialysateMlH:numeric(x.dialysateMlH),replacementMlH:numeric(x.replacementMlH),netUltrafiltrationMlH:numeric(x.netUltrafiltrationMlH),effluentMlH:numeric(x.effluentMlH)});
    for(const x of s.ecmoEvents||[])bundle.ecmoEvents.push({...event(r,x),flowLMin:numeric(x.flowLMin)});
    for(const x of s.covariates||[])bundle.covariates.push({...link(r),timeSource:x.time||'',timeUtc:validTime(x.time),weightKg:numeric(x.weightKg),albuminGL:numeric(x.albuminGL),urineMl24h:numeric(x.urineMl24h),fluidBalanceMl24h:numeric(x.fluidBalanceMl24h),ventilation:x.ventilation||'',vasopressors:x.vasopressors||''});
  }
  return bundle;
}

function datasetTableCsv(rows,columns){
  const keys=columns||[...new Set(rows.flatMap(Object.keys))];
  const cell=v=>{let s=v===null||v===undefined?'':typeof v==='object'?JSON.stringify(v):String(v);if(/^[\s]*[=+@-]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  return '\uFEFF'+[keys.map(cell).join(','),...rows.map(r=>keys.map(k=>cell(r[k])).join(','))].join('\r\n');
}

export {aucScreeningRecords,duplicateAucPatients,markAucDuplicate,collectSamples,sharedCaseStatus,buildBayesianDataset,datasetTableCsv};
