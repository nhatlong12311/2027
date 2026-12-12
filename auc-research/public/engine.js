import {aucScreeningRecords,duplicateAucPatients,markAucDuplicate} from './shared-research.js';
import { carkeetLimits, carkeetFactors } from './statistics-exact.js';
import {pilotSampleSizePlanning} from './sample-size.js';
/**
 * Vancomycin AUC research engine. Version 1.1.0.
 * Deterministic, browser/Node-compatible; no patient data leaves this module.
 * Equations implement the supplied ICU protocol, not a Bayesian dose adviser.
 * All laboratory-derived references are estimates under a one-compartment model.
 */
export const ENGINE_VERSION = '1.1.0';
export const DEFAULT_SETTINGS = Object.freeze({
  title: 'Đánh giá khả năng đạt đích AUC và khả năng dự báo AUC vancomycin tại ICU',
  site: 'Bệnh viện Đa khoa Đồng Nai', year: 2027, principalInvestigator: '',
  studyStart: '2025-01-01', studyEnd: '2026-11-30', ethicsNumber: '', ethicsDate: '',
  targetN: 97, bootstrapReplicates: 2000, seed: 2027, lockedAt: '',
  protocolVersion: '1.0', analysisVersion: ENGINE_VERSION, sourcesVerified: false,
  models: ['rodvold', 'llopis', 'goti'], notes: '',
  defaultCreatinineAssay:'',defaultVancomycinAssay:'',defaultLloq:'',defaultUloq:'',
  hospitalProtocolName:'',hospitalProtocolVersion:'',hospitalProtocolDate:'',hospitalLoadingProtocol:'',hospitalMaintenanceProtocol:'',hospitalSamplingProtocol:'',hospitalInfusionProtocol:'',
  screeningTotalIcuVancomycin:'',screeningWithTdmPair:'',screeningSource:'',screeningVerifiedBy:'',screeningDate:'',
  pilotRecordIds:'',pilotDeclaredAt:'',pilotSelectionReason:'',pilotPower:.8
});
export const MODEL_LABELS = Object.freeze({
  rodvold: 'Rodvold — CG thống nhất', llopis: 'Llopis-Salvia — CG thống nhất', goti: 'Goti — CG thống nhất'
});
const HOUR = 3600000;
const CAT = ['under','target','over'];
const CAT_LABELS = {under:'Dưới đích (< 400)',target:'Đạt đích (400–600)',over:'Vượt đích (> 600)'};
const yes = v => v === 'yes';
const knownFlag = v => v === 'yes' || v === 'no';
const finite = v => typeof v === 'number' && Number.isFinite(v);
export function number(value) {
  if (value === '' || value === null || value === undefined || typeof value === 'boolean') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const n = Number(value); return Number.isFinite(n) ? n : null;
}
function positive(v) { const n=number(v); return n!==null && n>0 ? n : null; }
function round(v, digits=10) { return finite(v) ? Number(v.toFixed(digits)) : null; }
export function parseTime(value) {
  if (typeof value !== 'string') return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})?$/);
  if (!m) return null;
  const [y,mo,d,h,mi,s] = m.slice(1,7).map((x,i)=>Number(x || (i===5?'0':x)));
  if(mo<1||mo>12||d<1||d>new Date(Date.UTC(y,mo,0)).getUTCDate()||h>23||mi>59||s>59)return null;
  if(m[8] && m[8]!=='Z') {const [oh,om]=m[8].slice(1).split(':').map(Number);if(oh>14||om>59||oh===14&&om!==0)return null;}
  const n=Date.parse(value+(m[8]?'':'+07:00')); return Number.isFinite(n) ? n : null;
}
function hours(a,b) {return finite(a)&&finite(b)?(a-b)/HOUR:null;}
export function category(auc) {return finite(auc)&&auc>0?(auc<400?'under':auc<=600?'target':'over'):null;}
export function createEmptyRecord(id='') {
  return {id,schemaVersion:1,status:'draft',patient:{age:'',sex:'',weightKg:'',heightCm:'',weightSource:'',icuAdmission:'',infection:'',microbiology:'',mrsa:'',mic:'',micMethod:'',ventilation:'',vasopressors:'',nephrotoxins:[]},
    eligibility:{adultIcu:'',icuAtTdm:'',firstEpisode:'',intermittent:'',priorVancomycin7d:'',dialysis:'',crrt:'',ecmo:'',plasmaExchange:'',pregnant:'',majorBurn:'',majorAmputation:'',doseChangedBeforeTdm:'',missedOrDelayed:''},
    regimen:{maintenanceDoseMg:'',intervalH:'',loadingDocumented:'',historyComplete:'',historyCompleteThrough:''},
    doses:[],creatinines:[],renalFollowup:{creatinineAssay:'',treatmentEnd:'',observedThrough:'',complete:''},quality:{collector:'',independentReviewer:'',independentReviewedAt:'',discrepancyDetected:'',discrepancyFields:'',discrepancyResolution:'',resolutionCompleted:''},tdm:{doseSequence:'',peakTime:'',peakMgL:'',troughTime:'',troughMgL:'',nextDoseStart:'',assay:'',lloq:'',uloq:'',hospitalAuc:'',bayesianAuc:'',bayesianSoftware:'',bayesianVersion:'',bayesianModel:''},notes:'',reviewedBy:'',reviewedAt:''};
}
export function concentrationAt(time, doses, ke, vd) {
  if(!finite(time)||!(ke>0)||!(vd>0))return null;
  let c=0;
  for(const d of doses){if(time<=d.start)continue;const t=(d.end-d.start)/HOUR;if(!(t>0)||!(d.amountMg>0))return null;
    const infused=Math.min((time-d.start)/HOUR,t),elapsed=Math.max((time-d.end)/HOUR,0);
    c+=(d.amountMg/t)/(vd*ke)*(-Math.expm1(-ke*infused))*Math.exp(-ke*elapsed);
  } return c;
}
function aucFromStart(time, doses, ke, vd) {
  let mass=0;for(const d of doses){const t=(d.end-d.start)/HOUR;mass+=d.amountMg*Math.min(Math.max((time-d.start)/HOUR,0),t)/t;}
  return (mass-vd*concentrationAt(time,doses,ke,vd))/(ke*vd);
}
function crclCG(age,sex,weight,scr){return age>=18&&age<140&&['male','female'].includes(sex)&&weight>0&&scr>0?(140-age)*weight/(72*scr)*(sex==='female'?.85:1):null;}
function predictModel(id,crcl,weight,dailyDose) {
  if(!(crcl>0)||!(weight>0)||!(dailyDose>0))return {cl:null,auc:null,pe:null};
  const cl=id==='rodvold'?(.79*crcl+15.7)*.06:id==='llopis'?.034*crcl+.015*weight:id==='goti'?4.5*Math.pow(crcl/120,.8):null;
  return {cl,auc:cl>0?dailyDose/cl:null,pe:null};
}
const EXCLUSION_LABELS={priorVancomycin7d:'Vancomycin tĩnh mạch trong 7 ngày trước',dialysis:'Lọc máu / lọc màng bụng trong cửa sổ loại trừ',crrt:'CRRT trong cửa sổ loại trừ',ecmo:'ECMO trong cửa sổ loại trừ',plasmaExchange:'Thay huyết tương trong cửa sổ loại trừ',pregnant:'Có thai',majorBurn:'Bỏng ≥ 20% diện tích cơ thể',majorAmputation:'Cắt cụt chi lớn',doseChangedBeforeTdm:'Thay đổi chế độ duy trì trước TDM',missedOrDelayed:'Bỏ liều hoặc chậm liều > 2 giờ'};
export function derivePatient(record={},settings={}) {
  if(!record || typeof record!=='object')record={};
  settings={...DEFAULT_SETTINGS,...settings};
  const p=record.patient||{}, e=record.eligibility||{}, r=record.regimen||{}, t=record.tdm||{};
  const issues=[], missingFields=[], hard=[], soft=[];
  const issue=(severity,field,message,blocking=false)=>{issues.push({severity,field,message,blocking});};
  const missing=(field,message)=>{if(!missingFields.includes(field))missingFields.push(field);issue('missing',field,message,true);};
  const hardIssue=(field,message)=>{hard.push(message);issue('error',field,message,true);};
  const requireFlag=(key,wanted,label)=>{const v=e[key];if(!knownFlag(v)){missing('eligibility.'+key,'Chưa xác nhận: '+label);hard.push('Chưa xác nhận tiêu chuẩn lựa chọn / loại trừ');}else if(v!==wanted)hardIssue('eligibility.'+key,label);};
  if(!/^AUC-[A-Za-z0-9-]{1,32}$/.test(record.id||''))missing('id','Mã nghiên cứu cần có dạng AUC-001.');
  if(record.status==='archived')hardIssue('status','Hồ sơ đã lưu trữ, không đưa vào phân tích.');
  requireFlag('adultIcu','yes','Điều trị ICU tại liều đầu tiên');
  requireFlag('icuAtTdm','yes','Điều trị ICU tại TDM lần đầu');
  requireFlag('firstEpisode','yes','Đợt đủ tiêu chuẩn đầu tiên và chưa nhập trùng bệnh nhân');
  requireFlag('intermittent','yes','Truyền tĩnh mạch ngắt quãng');
  for(const [key,label] of Object.entries(EXCLUSION_LABELS))requireFlag(key,'no',label);
  const age=number(p.age),weight=positive(p.weightKg),height=positive(p.heightCm);
  if(age===null)missing('patient.age','Thiếu tuổi.');else if(age<18||age>=140)hardIssue('patient.age','Tuổi ngoài quần thể người lớn hoặc không hợp lệ.');
  if(!['male','female'].includes(p.sex))missing('patient.sex','Thiếu giới tính dùng cho Cockcroft–Gault.');
  if(!weight)missing('patient.weightKg','Thiếu cân nặng thực tế hợp lệ.');
  if(weight&&(weight<20||weight>300))issue('warning','patient.weightKg','Cân nặng ngoài khoảng thường gặp, cần đối chiếu hồ sơ.');
  if(height&&(height<100||height>230))issue('warning','patient.heightCm','Chiều cao ngoài khoảng thường gặp, cần đối chiếu.');
  const bmi=weight&&height?weight/Math.pow(height/100,2):null,bsa=weight&&height?Math.sqrt(height*weight/3600):null;
  const ibw=height&&['male','female'].includes(p.sex)?(p.sex==='male'?50:45.5)+2.3*(height/2.54-60):null;
  const adjustedWeight=ibw>0&&weight?ibw+.4*(weight-ibw):null;
  const sensitivityWeight=bmi===null?null:bmi<18.5?weight:bmi<25?ibw:adjustedWeight;
  const dose=positive(r.maintenanceDoseMg),interval=positive(r.intervalH);
  if(!dose)missing('regimen.maintenanceDoseMg','Thiếu liều duy trì (mg/lần).');
  if(!interval)missing('regimen.intervalH','Thiếu khoảng cách liều theo y lệnh (giờ).');
  if(interval&&(interval<2||interval>168))hardIssue('regimen.intervalH','Khoảng cách liều cần nằm trong 2–168 giờ.');
  const dailyDoseMg=dose&&interval?dose*24/interval:null;
  const peakTime=parseTime(t.peakTime),troughTime=parseTime(t.troughTime),nextTime=parseTime(t.nextDoseStart);
  const verifiedTdmValue=(type)=>{
    const m=record.sharedResearch?.[type+'Meta']||{},value=positive(t[type+'MgL']);
    if((m.qualifier&&m.qualifier!=='quantified')||(m.resultStatus&&m.resultStatus!=='final')||(m.timingQuality&&m.timingQuality!=='actual')||(m.drawSite&&['ECMO_drainage','ECMO_return','pre_RRT_filter','post_RRT_filter'].includes(m.drawSite))){
      hardIssue('tdm.'+type+'MgL','Mẫu '+(type==='peak'?'đỉnh':'đáy')+' có trạng thái, vị trí hoặc giờ lấy mẫu không phù hợp; không dùng như định lượng hệ thống hợp lệ.');return null;
    }
    const lo=number(m.lloq),hi=number(m.uloq);if(value!==null&&((lo!==null&&value<lo)||(hi!==null&&value>hi))){hardIssue('tdm.'+type+'MgL','Mẫu nằm ngoài giới hạn định lượng riêng.');return null;}
    return value;
  };
  const peak=verifiedTdmValue('peak'),trough=verifiedTdmValue('trough'),seq=number(t.doseSequence);
  for(const [field,val,label] of [['peakTime',peakTime,'giờ mẫu đỉnh'],['troughTime',troughTime,'giờ mẫu đáy'],['nextDoseStart',nextTime,'giờ bắt đầu liều kế tiếp'],['peakMgL',peak,'nồng độ đỉnh'],['troughMgL',trough,'nồng độ đáy'],['doseSequence',seq,'thứ tự liều lấy mẫu']])if(val===null)missing('tdm.'+field,'Thiếu hoặc không hợp lệ: '+label+'.');
  if(seq!==null&&(!Number.isInteger(seq)||seq<1))hardIssue('tdm.doseSequence','Thứ tự liều phải là số nguyên dương.');
  let invalidHistory=false;
  if((record.sharedResearch?.unknownDoseEvents||[]).length){invalidHistory=true;hardIssue('doses','Có sự kiện liều chưa xác nhận thực truyền.');}
  const deliveredIds=(record.doses||[]).map(d=>d?.doseEventId).filter(Boolean);if(new Set(deliveredIds).size!==deliveredIds.length){invalidHistory=true;hardIssue('doses','Có liều nhiều đoạn truyền; phương trình AUC hiện tại yêu cầu một khoảng truyền đã xác nhận cho mỗi liều.');}
  const doses=(Array.isArray(record.doses)?record.doses:[]).map((d,i)=>{
    d=d&&typeof d==='object'?d:{};
    const a={sequence:number(d.sequence),amountMg:positive(d.amountMg),start:parseTime(d.start),end:parseTime(d.end),timeSource:d.timeSource};
    if(!a.amountMg||a.start===null||a.end===null||a.end<=a.start||!Number.isInteger(a.sequence)||a.sequence<1){invalidHistory=true;missing('doses.'+i,'Liều '+(i+1)+' thiếu lượng thuốc, thứ tự hoặc giờ truyền hợp lệ.');}
    if(d.timeSource!=='actual'){invalidHistory=true;hardIssue('doses.'+i+'.timeSource','Giờ truyền chưa được xác nhận là giờ thực tế.');}
    return a;
  }).sort((a,b)=>(a.start??Infinity)-(b.start??Infinity));
  if(!doses.length)missing('doses','Chưa có lịch sử truyền thuốc.');
  const seen=new Set();for(let i=0;i<doses.length;i++){const d=doses[i];if(seen.has(d.sequence)){invalidHistory=true;hardIssue('doses','Trùng thứ tự liều.');}seen.add(d.sequence);
    if(i&&d.start<doses[i-1].end){invalidHistory=true;hardIssue('doses','Các lần truyền chồng lấp; cần đối chiếu hồ sơ.');}}
  const first=doses.find(d=>d.sequence===1),sampled=doses.find(d=>d.sequence===seq);
  if(!first){invalidHistory=true;missing('doses','Cần nhập liều thứ nhất (kể cả liều nạp).');}
  if(seq&& !sampled){invalidHistory=true;missing('tdm.doseSequence','Không tìm thấy liều được lấy mẫu trong lịch sử.');}
  if(first&&first!==doses[0]){invalidHistory=true;hardIssue('doses','Thứ tự liều không khớp trình tự thời gian.');}
  for(let i=0;i<doses.length;i++)if(doses[i].sequence!==i+1){invalidHistory=true;hardIssue('doses','Thứ tự liều phải tăng liên tiếp theo trình tự thời gian thực tế.');break;}
  if(sampled){for(let i=1;i<=seq;i++)if(!seen.has(i)){invalidHistory=true;missing('doses','Thiếu liều thứ '+i+' trong lịch sử trước mẫu đỉnh.');}}
  const firstStart=first?.start??null;
  const historyThrough=parseTime(r.historyCompleteThrough);
  if(!yes(r.historyComplete)){invalidHistory=true;missing('regimen.historyComplete','Chưa xác nhận đã nhập đủ lịch sử đưa thuốc.');}
  if(historyThrough===null||troughTime!==null&&historyThrough<troughTime){invalidHistory=true;missing('regimen.historyCompleteThrough','Cần xác nhận lịch sử thuốc đầy đủ ít nhất đến mẫu đáy.');}
  if(record.sharedResearch?.collectionMode==='prospective'){
    const s=record.sharedResearch,registered=parseTime(s.prospectiveAt),start=parseTime('2026-12-01T00:00:00+07:00');
    if(!String(s.patientCode||'').trim()||s.shiftedDates!=='no'||s.episodeStartReviewed!=='yes')hardIssue('sharedResearch.patientCode','Tiến cứu cần mã người bệnh, ngày thực và xác nhận đầu đợt.');
    if(firstStart===null||firstStart<start||s.sourceTherapyStart&&parseTime(s.sourceTherapyStart)!==firstStart)hardIssue('doses.0.start','Đối chiếu liều đầu và mốc bắt đầu tiến cứu 01/12/2026.');
    if(registered===null||registered<start||peakTime===null||registered>=peakTime)hardIssue('sharedResearch.prospectiveAt','Cần ghi nhận tuyển tiến cứu trước khi lấy mẫu đỉnh.');
    if(parseTime(settings.dataLockedAt)!==null&&troughTime>=parseTime(settings.dataLockedAt))hardIssue('tdm.troughTime','Mẫu sau thời điểm khóa dữ liệu.');
  }else if(firstStart!==null&&settings.studyStart&&settings.studyEnd){const lo=Date.parse(settings.studyStart+'T00:00:00+07:00'),hi=Date.parse(settings.studyEnd+'T23:59:59.999+07:00');if(finite(lo)&&finite(hi)&&(firstStart<lo||firstStart>hi))hardIssue('doses.0.start','Ngày bắt đầu ngoài khoảng thu thập đã đặt.');}
  let validPair=peak!==null&&trough!==null&&peakTime!==null&&troughTime!==null&&nextTime!==null&&sampled&&sampled.end!==null&&sampled.start!==null;
  const peakDelay=sampled?hours(peakTime,sampled.end):null,troughLead=hours(nextTime,troughTime),gap=hours(troughTime,peakTime),actualInterval=sampled?hours(nextTime,sampled.start):null;
  if(validPair){
    if(!(sampled.start<sampled.end&&sampled.end<peakTime&&peakTime<troughTime&&troughTime<nextTime)){validPair=false;hardIssue('tdm','Trình tự giờ không hợp lệ: truyền xong < đỉnh < đáy < liều kế tiếp.');}
    if(!(peak>trough)){validPair=false;hardIssue('tdm.peakMgL','Nồng độ đỉnh phải lớn hơn nồng độ đáy dương.');}
    if(gap<4){validPair=false;hardIssue('tdm','Khoảng cách hai mẫu dưới 4 giờ.');}
    if(peakDelay<1-1e-9||peakDelay>2+1e-9){validPair=false;hardIssue('tdm.peakTime','Mẫu đỉnh ngoài 1–2 giờ sau kết thúc truyền.');}
    if(troughLead<=0||troughLead>1+1e-9){validPair=false;hardIssue('tdm.troughTime','Mẫu đáy phải trước liều kế tiếp, tối đa 60 phút.');}
    for(const d of doses)if(d.start>sampled.start&&d.start<nextTime){validPair=false;hardIssue('doses','Có liều thuốc khác trong khoảng của cặp mẫu.');break;}
    const actualNext=doses.find(d=>d.sequence===seq+1);if(actualNext&&actualNext.start!==null&&Math.abs(actualNext.start-nextTime)>60000){validPair=false;hardIssue('tdm.nextDoseStart','Giờ liều kế tiếp khác lịch sử truyền thuốc > 1 phút.');}
  }
  const lloq=positive(t.lloq),uloq=positive(t.uloq);
  if(!lloq||!uloq||uloq<=lloq){missing('tdm.lloq','Cần giới hạn định lượng dưới và trên hợp lệ của xét nghiệm.');validPair=false;}
  else if(peak!==null&&trough!==null&&(peak<lloq||trough<lloq||peak>uloq||trough>uloq)){validPair=false;hardIssue('tdm','Nồng độ nằm ngoài khoảng định lượng đã nhập.');}
  if(!String(t.assay||'').trim())issue('warning','tdm.assay','Chưa ghi phương pháp định lượng vancomycin.');
  if(seq===1)hardIssue('tdm.doseSequence','Cặp mẫu sau liều thứ nhất ngoài quần thể chính và độ nhạy đã định trong đề cương.');
  else if(seq!==null&&![3,4].includes(seq)){soft.push('Lấy mẫu ngoài liều thứ 3–4');issue('warning','tdm.doseSequence','Chỉ đưa vào phân tích độ nhạy: mẫu sau liều 2 hoặc từ liều 5 trở đi.');}
  if(interval&&actualInterval&&Math.abs(actualInterval-interval)>2+1e-9)hardIssue('regimen.intervalH','Khoảng liều lấy mẫu lệch y lệnh trên 2 giờ.');
  else if(interval&&actualInterval&&Math.abs(actualInterval-interval)>.01)issue('warning','regimen.intervalH','AUC24,TDM dùng khoảng liều thực tế; tổng liều duy trì 24 giờ dùng khoảng cách theo y lệnh.');
  const preTdm=doses.filter(d=>d.sequence>1&&d.sequence<=seq);
  if(dose&&preTdm.some(d=>d.amountMg!==null&&Math.abs(d.amountMg-dose)>.01))hardIssue('doses','Lịch sử có liều duy trì khác liều khai báo trước TDM.');
  for(let i=1;i<preTdm.length;i++)if(interval&&preTdm[i].start!==null&&preTdm[i-1].start!==null&&Math.abs(hours(preTdm[i].start,preTdm[i-1].start)-interval)>2+1e-9){hardIssue('doses','Có khoảng cách liều duy trì lệch y lệnh trên 2 giờ.');break;}
  const labs=(Array.isArray(record.creatinines)?record.creatinines:[]).map((l,i)=>{
    l=l&&typeof l==='object'?l:{};
    const time=parseTime(l.time),raw=positive(l.value),unit=l.unit;
    if(time===null||raw===null||!['mg/dL','umol/L'].includes(unit)){issue('warning','creatinines.'+i,'Kết quả creatinin không hợp lệ, không dùng để tính.');return null;}
    return {time,value:unit==='umol/L'?raw/88.4:raw,originalValue:raw,unit,assay:String(l.assay||record.renalFollowup?.creatinineAssay||settings.defaultCreatinineAssay||'').trim()};
  }).filter(Boolean).sort((a,b)=>a.time-b.time);
  const baseline=firstStart===null?null:labs.filter(l=>l.time<=firstStart&&firstStart-l.time<=24*HOUR).at(-1);
  if(!baseline)missing('creatinines','Thiếu creatinin trong 24 giờ trước liều đầu tiên.');
  const around=troughTime===null?[]:labs.filter(l=>Math.abs(l.time-troughTime)<=24*HOUR&&firstStart!==null&&l.time>firstStart&&(!baseline||l.time>baseline.time));
  around.sort((a,b)=>Math.abs(a.time-troughTime)-Math.abs(b.time-troughTime)||b.time-a.time);
  const near=around[0]||null;
  let stable=null;const renalReasons=[];
  if(baseline&&near&&near.time>=baseline.time){
    const series=labs.filter(l=>l.time>=baseline.time&&l.time<=Math.max(troughTime,near.time));
    stable=true;
    for(let i=0;i<series.length;i++){
      const li=series[i];
      if(li.value>=1.5*baseline.value-1e-10){stable=false;renalReasons.push('SCr tăng ≥ 1,5 lần nền');}
      if(baseline.value-li.value>=.3-1e-10||li.value<=.67*baseline.value+1e-10){stable=false;renalReasons.push('SCr giảm ≥ 0,3 mg/dL hoặc ≥ 33% so với nền');}
      for(let j=0;j<i;j++)if(li.time-series[j].time<=48*HOUR&&li.value-series[j].value>=.3-1e-10){stable=false;renalReasons.push('SCr tăng ≥ 0,3 mg/dL trong 48 giờ');break;}
    }
  }
  if(stable===null){soft.push('Không đánh giá được tính ổn định chức năng thận');issue('warning','creatinines','Thiếu SCr quanh mẫu đáy (± 24 giờ): chỉ phân tích độ nhạy.');}
  else if(!stable){soft.push('Chức năng thận không ổn định');issue('warning','creatinines','Chức năng thận không ổn định theo định nghĩa nghiên cứu: '+[...new Set(renalReasons)].join('; ')+'.');}
  const crcl=baseline?crclCG(age,p.sex,weight,baseline.value):null;
  const crclGroup=crcl===null?null:crcl<30?'<30':crcl<60?'30–59':crcl<130?'60–129':'≥130';
  const sensitivityCrcl=baseline?crclCG(age,p.sex,sensitivityWeight,baseline.value):null;
  const renal={scrBaseline:baseline?.value??null,scrBaselineTime:baseline?.time??null,scrNearTdm:near?.value??null,crcl,crclGroup,stable,bmi,bsa,ibw,adjustedWeight,sensitivityWeight,sensitivityCrcl,crclNormalized:crcl&&bsa?crcl*1.73/bsa:null,stabilityReasons:[...new Set(renalReasons)],creatinineAssay:String(record.renalFollowup?.creatinineAssay||settings.defaultCreatinineAssay||'').trim(),aki:assessAki(labs,baseline,firstStart,record.renalFollowup||{})};
  const pk={ke:null,halfLife:null,vd:null,cl:null,aucTdm:null,aucSs:null,auc024:null,auc2448:null,cmax:null,cmin:null,nearSteadyState:null,peakDelayH:peakDelay,troughLeadH:troughLead,actualIntervalH:actualInterval};
  if(validPair){
    const ke=Math.log(peak/trough)/gap;
    const cmax=peak*Math.exp(ke*peakDelay),cmin=trough*Math.exp(-ke*troughLead),infusion=hours(sampled.end,sampled.start);
    pk.ke=ke;pk.halfLife=Math.LN2/ke;pk.cmax=cmax;pk.cmin=cmin;
    pk.aucTdm=(infusion*(cmax+cmin)/2+(cmax-cmin)/ke)*24/actualInterval;
    if(!finite(pk.aucTdm)||!finite(cmax)||!finite(cmin)||!(ke>0)){hardIssue('tdm','Thông số tính toán vượt miền số hữu hạn; cần kiểm tra số liệu và đơn vị.');for(const key of ['ke','halfLife','cmax','cmin','aucTdm'])pk[key]=null;}
    if(!invalidHistory){
      const before=doses.filter(d=>d.end<=peakTime);
      const sum=before.reduce((s,d)=>s+(d.amountMg/hours(d.end,d.start))/ke*(-Math.expm1(-ke*hours(d.end,d.start)))*Math.exp(-ke*hours(peakTime,d.end)),0);
      const vd=sum/peak,cl=ke*vd;
      if(vd>0&&cl>0&&finite(cl)){pk.vd=vd;pk.cl=cl;pk.aucSs=dailyDoseMg?dailyDoseMg/cl:null;}
      if(pk.vd&&firstStart!==null){
        const validDoses=doses.filter(d=>d.amountMg>0&&d.end>d.start);
        if(historyThrough>=firstStart+24*HOUR)pk.auc024=aucFromStart(firstStart+24*HOUR,validDoses,ke,pk.vd);
        if(historyThrough>=firstStart+48*HOUR)pk.auc2448=aucFromStart(firstStart+48*HOUR,validDoses,ke,pk.vd)-aucFromStart(firstStart+24*HOUR,validDoses,ke,pk.vd);
      }
    }
    if(pk.halfLife<2||pk.halfLife>60)issue('warning','pk.halfLife','t½ ngoài 2–60 giờ; đối chiếu hồ sơ, không tự động loại.');
    if(pk.vd&&weight&&(pk.vd/weight<.2||pk.vd/weight>2.5))issue('warning','pk.vd','Vd ngoài 0,2–2,5 L/kg; đối chiếu hồ sơ, không tự động loại.');
  }
  const timeToTdmH=hours(peakTime,firstStart);
  if(pk.halfLife&&pk.aucSs&&pk.aucTdm)pk.nearSteadyState=timeToTdmH>=4*pk.halfLife||Math.abs(pk.aucTdm-pk.aucSs)/pk.aucSs<=.1;
  const firstDoseMgKg=first?.amountMg&&weight?first.amountMg/weight:null;
  const inferredLoading=!!(first?.amountMg&&dose&&first.amountMg>dose&&firstDoseMgKg>=20);
  const loading=yes(r.loadingDocumented)||inferredLoading?true:r.loadingDocumented==='no'?false:null;
  const loadingUpper=bmi!==null&&bmi>=30?25:35;
  const loadingCategory=loading!==true||!firstDoseMgKg?null:firstDoseMgKg<20?'low':firstDoseMgKg>loadingUpper||first.amountMg>3000?'high':'appropriate';
  const dosing={dailyDoseMg,dailyDoseMgKg:dailyDoseMg&&weight?dailyDoseMg/weight:null,firstDoseMgKg,firstDoseMg:first?.amountMg??null,timeToTdmH,loading,loadingCategory,maintenanceDoseMg:dose,intervalH:interval,infusionH:sampled?hours(sampled.end,sampled.start):null};
  const predictions={};
  for(const id of ['rodvold','llopis','goti']){const pred=predictModel(id,crcl,weight,dailyDoseMg);pred.pe=pred.auc&&pk.aucSs?(pred.auc-pk.aucSs)/pk.aucSs*100:null;pred.peTdm=pred.auc&&pk.aucTdm?(pred.auc-pk.aucTdm)/pk.aucTdm*100:null;pred.category=category(pred.auc);pred.adapted=true;predictions[id]=pred;}
  const alternatePredictions={weightAdjusted:{},rodvoldBsa:{}};
  for(const id of ['rodvold','llopis','goti'])alternatePredictions.weightAdjusted[id]=predictModel(id,sensitivityCrcl,weight,dailyDoseMg);
  if(crcl&&bsa&&dailyDoseMg){const cl=(.79*(crcl*1.73/bsa)+15.7)*(bsa/1.73)*.06;alternatePredictions.rodvoldBsa.rodvold={cl,auc:dailyDoseMg/cl,adapted:true};}
  if(invalidHistory)hard.push('Lịch sử truyền chưa đầy đủ hoặc chưa hợp lệ');
  if(!validPair)hard.push('Chưa có cặp TDM hợp lệ');
  if(!finite(crcl)||crcl<=0||!finite(dailyDoseMg)||dailyDoseMg<=0||!finite(pk.aucSs)||pk.aucSs<=0)hard.push('Thiếu giá trị tham chiếu hoặc CL dự báo hợp lệ');
  if(missingFields.some(f=>['id','patient.age','patient.sex','patient.weightKg'].includes(f)))hard.push('Thiếu dữ liệu bắt buộc');
  const eligibleSensitivity=hard.length===0,eligibleMain=eligibleSensitivity&&soft.length===0;
  const reviewed=record.status==='reviewed'&&!!String(record.reviewedBy||'').trim()&&parseTime(record.reviewedAt)!==null;
  if(record.status==='reviewed'&&!reviewed)issue('warning','reviewedBy','Đã chọn rà soát nhưng thiếu người hoặc ngày giờ xác nhận.');
  return {id:record.id||'',isDemo:record.isDemo===true,status:record.status||'draft',reviewed,eligibleMain,eligibleSensitivity,exclusionReasons:[...new Set([...hard,...soft])],hardExclusionReasons:[...new Set(hard)],sensitivityReasons:[...new Set(soft)],issues,missingFields,pk,renal,dosing,predictions,alternatePredictions,categoryTdm:category(pk.aucTdm),categorySs:category(pk.aucSs),peakMgL:peak,troughMgL:trough,patient:{age,sex:p.sex||'',weightKg:weight,heightCm:height,ventilation:p.ventilation||'',vasopressors:p.vasopressors||'',mrsa:p.mrsa||'',infection:p.infection||'',microbiology:p.microbiology||'',mic:positive(p.mic),micMethod:p.micMethod||'',weightSource:p.weightSource||'',icuAdmission:p.icuAdmission||'',nephrotoxins:Array.isArray(p.nephrotoxins)?p.nephrotoxins:[]},tdmDoseSequence:seq,bayesian:{auc:positive(t.bayesianAuc),software:t.bayesianSoftware||'',version:t.bayesianVersion||'',model:t.bayesianModel||''},hospitalAuc:positive(t.hospitalAuc),quality:{...(record.quality||{})},firstDoseTime:firstStart,tdmAssay:t.assay||settings.defaultVancomycinAssay||''};
}

// Descriptive and inferential functions use finite observations only.
export function mean(a){return a.length?a.reduce((s,x)=>s+x,0)/a.length:null;}
export function quantile(a,p){if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),h=(s.length-1)*p,l=Math.floor(h);return s[l]+(s[Math.min(l+1,s.length-1)]-s[l])*(h-l);}
export function sd(a){if(a.length<2)return null;const m=mean(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1));}
export function describe(a,total=a.length){a=a.filter(finite);return {n:a.length,missing:total-a.length,mean:mean(a),sd:sd(a),median:quantile(a,.5),q1:quantile(a,.25),q3:quantile(a,.75),min:a.length?Math.min(...a):null,max:a.length?Math.max(...a):null};}
export function wilson(k,n){if(!n)return [null,null];const z=1.959963984540054,p=k/n,den=1+z*z/n,c=(p+z*z/(2*n))/den,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/den;return [Math.max(0,c-h)*100,Math.min(1,c+h)*100];}
export function prng(seed=2027){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
function erf(x){const sign=x<0?-1:1;x=Math.abs(x);const t=1/(1+.3275911*x);return sign*(1-(((((1.061405429*t-1.453152027)*t+1.421413741)*t-.284496736)*t+.254829592)*t)*Math.exp(-x*x));}
function normalCdf(x){return .5*(1+erf(x/Math.SQRT2));}
function logGamma(z){const c=[676.5203681218851,-1259.1392167224028,771.3234287776531,-176.6150291621406,12.507343278686905,-.13857109526572012,9.984369578019572e-6,1.5056327351493116e-7];if(z<.5)return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z))-logGamma(1-z);z-=1;let x=.9999999999998099;for(let i=0;i<c.length;i++)x+=c[i]/(z+i+1);const t=z+c.length-.5;return .5*Math.log(2*Math.PI)+(z+.5)*Math.log(t)-t+Math.log(x);}
function betaCf(a,b,x){let c=1,d=1-(a+b)*x/(a+1);if(Math.abs(d)<1e-30)d=1e-30;d=1/d;let h=d;for(let m=1;m<=200;m++){const m2=2*m;let aa=m*(b-m)*x/((a+m2-1)*(a+m2));d=1+aa*d;if(Math.abs(d)<1e-30)d=1e-30;c=1+aa/c;if(Math.abs(c)<1e-30)c=1e-30;d=1/d;h*=d*c;aa=-(a+m)*(a+b+m)*x/((a+m2)*(a+m2+1));d=1+aa*d;if(Math.abs(d)<1e-30)d=1e-30;c=1+aa/c;if(Math.abs(c)<1e-30)c=1e-30;d=1/d;const delta=d*c;h*=delta;if(Math.abs(delta-1)<3e-14)break;}return h;}
function incompleteBeta(x,a,b){if(x<=0)return 0;if(x>=1)return 1;const bt=Math.exp(logGamma(a+b)-logGamma(a)-logGamma(b)+a*Math.log(x)+b*Math.log1p(-x));return x<(a+1)/(a+b+2)?bt*betaCf(a,b,x)/a:1-bt*betaCf(b,a,1-x)/b;}
function tP(t,df){return df>0?incompleteBeta(df/(df+t*t),df/2,.5):null;}
function tCritical(df){let l=0,h=20;for(let i=0;i<60;i++){const m=(l+h)/2;if(tP(m,df)>.05)l=m;else h=m;}return (l+h)/2;}
function chiP(x,df){if(!(df>0)||x<0)return null;if(x===0)return 1;const a=df/2,xx=x/2;if(xx<a+1){let del=1/a,sum=del,ap=a;for(let n=1;n<=300;n++){ap++;del*=xx/ap;sum+=del;if(Math.abs(del)<Math.abs(sum)*1e-14)break;}return Math.max(0,1-sum*Math.exp(-xx+a*Math.log(xx)-logGamma(a)));}let b=xx+1-a,c=1e30,d=1/b,h=d;for(let i=1;i<=300;i++){const an=-i*(i-a);b+=2;d=an*d+b;if(Math.abs(d)<1e-30)d=1e-30;c=b+an/c;if(Math.abs(c)<1e-30)c=1e-30;d=1/d;const delta=d*c;h*=delta;if(Math.abs(delta-1)<1e-14)break;}return Math.max(0,Math.min(1,Math.exp(-xx+a*Math.log(xx)-logGamma(a))*h));}
function ranks(values){const sorted=values.map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v),out=Array(values.length);let ties=0;for(let i=0;i<sorted.length;){let j=i+1;while(j<sorted.length&&sorted[j].v===sorted[i].v)j++;const rank=(i+1+j)/2;for(let k=i;k<j;k++)out[sorted[k].i]=rank;ties+=(j-i)**3-(j-i);i=j;}return {ranks:out,ties};}
export function wilcoxonSignedRank(diffs){const d=diffs.filter(finite).filter(x=>Math.abs(x)>1e-12),n=d.length;if(!n)return {n:0,statistic:0,p:1,method:'Wilcoxon: tất cả hiệu bằng 0'};const rr=ranks(d.map(Math.abs)).ranks,w=rr.reduce((s,r,i)=>s+(d[i]>0?r:0),0),sum=rr.reduce((a,b)=>a+b,0);let p,method;
  if(n<=50){const r2=rr.map(x=>Math.round(x*2)),max=Math.round(sum*2),dp=new Float64Array(max+1);dp[0]=1;let limit=0;for(const ri of r2){for(let j=limit;j>=0;j--)dp[j+ri]+=dp[j];limit+=ri;}const observed=Math.round(w*2);let lo=0,hi=0;for(let j=0;j<=max;j++){if(j<=observed)lo+=dp[j];if(j>=observed)hi+=dp[j];}p=Math.min(1,2*Math.min(lo,hi)/2**n);method='Wilcoxon chính xác có điều kiện theo dấu; hạng trung bình khi đồng hạng';}
  else {const variance=rr.reduce((s,r)=>s+r*r,0)/4,z=Math.max(0,Math.abs(w-sum/2)-.5)/Math.sqrt(variance);p=2*(1-normalCdf(z));method='Wilcoxon xấp xỉ chuẩn, hiệu chỉnh đồng hạng và liên tục';}
  return {n,statistic:Math.min(w,sum-w),p,method};
}
function logChoose(n,k){return k<0||k>n?-Infinity:logGamma(n+1)-logGamma(k+1)-logGamma(n-k+1);}
export function mcnemarMidP(a,b){const n=a+b;if(!n)return {discordant:0,b:a,c:b,p:1,method:'McNemar mid-p, hai phía'};const k=Math.min(a,b);let prob=Math.exp(logChoose(n,k)-n*Math.LN2),tail=0,term=prob;for(let i=k;i>0;i--){term*=i/(n-i+1);tail+=term;}return {discordant:n,b:a,c:b,p:Math.min(1,2*tail+prob),method:'McNemar mid-p, hai phía'};}
function holm(values){const sorted=values.map((p,i)=>({p,i})).filter(x=>finite(x.p)).sort((a,b)=>a.p-b.p),result=Array(values.length).fill(null);let prev=0;for(let i=0;i<sorted.length;i++){prev=Math.max(prev,Math.min(1,(sorted.length-i)*sorted[i].p));result[sorted[i].i]=prev;}return result;}
export function weightedKappa(confusion){const n=confusion.flat().reduce((s,x)=>s+x,0);if(!n)return null;const rows=confusion.map(r=>r.reduce((s,x)=>s+x,0)),cols=CAT.map((_,j)=>confusion.reduce((s,r)=>s+r[j],0));let observed=0,expected=0;for(let i=0;i<3;i++)for(let j=0;j<3;j++){const w=1-Math.abs(i-j)/2;observed+=w*confusion[i][j]/n;expected+=w*rows[i]*cols[j]/n**2;}return expected>=1-1e-12?null:(observed-expected)/(1-expected);}
function categories(records,ref='aucTdm'){const valid=records.filter(d=>category(d.pk[ref]));return CAT.map(key=>{const n=valid.filter(d=>category(d.pk[ref])===key).length;return {key,label:CAT_LABELS[key],n,percent:valid.length?n/valid.length*100:null,ci:wilson(n,valid.length)};});}
function basicMetrics(points){const pe=points.map(x=>x.pe),err=points.map(x=>x.predicted-x.reference),rat=points.map(x=>x.logRatio),abs=pe.map(Math.abs),mu=mean(rat),s=sd(rat);return {mdpe:quantile(pe,.5),mdape:quantile(abs,.5),mpe:mean(pe),mape:mean(abs),rmse:pe.length?Math.sqrt(mean(err.map(x=>x*x))):null,rmsePercent:pe.length?Math.sqrt(mean(pe.map(x=>x*x))):null,biasRatio:mu===null?null:Math.exp(mu),loaLow:s===null?null:Math.exp(mu-1.96*s),loaHigh:s===null?null:Math.exp(mu+1.96*s)};}
function bootstrapMetrics(points,reps,seed){
  const keys=['mdpe','mdape','mpe','mape','rmse','rmsePercent'],out=Object.fromEntries(keys.map(k=>[k,[null,null]]));
  if(points.length<2||reps<1)return out;
  const rand=prng(seed),b=Object.fromEntries(keys.map(k=>[k,[]]));
  for(let i=0;i<reps;i++){const sample=Array.from({length:points.length},()=>points[Math.floor(rand()*points.length)]),m=basicMetrics(sample);for(const k of keys)if(finite(m[k]))b[k].push(m[k]);}
  for(const k of keys)out[k]=[quantile(b[k],.025),quantile(b[k],.975)];return out;
}
function normalityDiagnostic(values){
  const n=values.length;if(n<3)return {n,method:'Jarque–Bera (thăm dò)',p:null,statistic:null,assumption:'Carkeet giả định hiệu số log phân phối chuẩn; chưa đủ mẫu để kiểm tra.'};
  const mu=mean(values),m2=mean(values.map(v=>(v-mu)**2));if(m2<=1e-24)return {n,p:null,statistic:null,method:'Jarque–Bera (thăm dò)',zeroVariance:true,assumption:'Phương sai quan sát bằng 0; không chứng minh đồng nhất hoàn hảo trong quần thể.'};
  const skew=mean(values.map(v=>(v-mu)**3))/m2**1.5,kurt=mean(values.map(v=>(v-mu)**4))/m2**2,jb=n/6*(skew**2+(kurt-3)**2/4);
  return {n,method:'Jarque–Bera (thăm dò; kiểm tra thêm đồ thị Q–Q)',p:chiP(jb,2),statistic:jb,skewness:skew,kurtosis:kurt,assumption:'KTC Carkeet chính xác có điều kiện theo giả định hiệu số log độc lập và phân phối chuẩn; p không có ý nghĩa không chứng minh giả định đúng.'};
}
function simpleRegression(x,y){const n=x.length;if(n<3)return {n,slope:null,p:null};const mx=mean(x),my=mean(y),xx=x.reduce((s,v)=>s+(v-mx)**2,0);if(xx<1e-15)return {n,slope:null,p:null};const slope=x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0)/xx,intercept=my-slope*mx,sse=x.reduce((s,v,i)=>s+(y[i]-intercept-slope*v)**2,0),se=Math.sqrt(sse/(n-2)/xx);return {n,slope,intercept,se,p:se>0?tP(slope/se,n-2):Math.abs(slope)>1e-12?0:1};}
export function modelMetrics(records,id,{reference='aucSs',predictionMode='standard',bootstrap=0,seed=2027,name}={}){
  const points=[];for(const d of records){const pred=predictionMode==='standard'?d.predictions[id]:d.alternatePredictions[predictionMode]?.[id];const ref=d.pk[reference];if(finite(pred?.auc)&&pred.auc>0&&finite(ref)&&ref>0){const pe=(pred.auc-ref)/ref*100,meanLog=(Math.log(pred.auc)+Math.log(ref))/2,logRatio=Math.log(pred.auc/ref);if(finite(pe)&&finite(meanLog)&&finite(logRatio))points.push({id:d.id,reference:ref,predicted:pred.auc,predictedCl:pred.cl??null,pe,crcl:d.renal.crcl,meanLog,logRatio});}}
  const n=points.length,m=basicMetrics(points),boot=bootstrapMetrics(points,bootstrap,seed),confusion=Array.from({length:3},()=>[0,0,0]);let f20n=0,f30n=0,correct=0;
  for(const x of points){if(Math.abs(x.pe)<=20+1e-10)f20n++;if(Math.abs(x.pe)<=30+1e-10)f30n++;const i=CAT.indexOf(category(x.reference)),j=CAT.indexOf(category(x.predicted));confusion[i][j]++;if(i===j)correct++;}
  const f20=n?f20n/n*100:null,f30=n?f30n/n*100:null,accuracy=n?correct/n*100:null,logValues=points.map(p=>p.logRatio),logMean=mean(logValues),logSd=sd(logValues);
  const exact=carkeetLimits(logMean,logSd,n,{logScale:true}),ciBias=n>1?[Math.exp(logMean-tCritical(n-1)*logSd/Math.sqrt(n)),Math.exp(logMean+tCritical(n-1)*logSd/Math.sqrt(n))]:[null,null];
  const criteria=[{key:'mdpe',label:'MDPE trong ±20%',value:m.mdpe,pass:m.mdpe===null?null:Math.abs(m.mdpe)<=20},{key:'mdape',label:'MDAPE ≤ 30%',value:m.mdape,pass:m.mdape===null?null:m.mdape<=30},{key:'f20',label:'F20 ≥ 35%',value:f20,pass:f20===null?null:f20>=35},{key:'f30',label:'F30 ≥ 50%',value:f30,pass:f30===null?null:f30>=50}];
  return {id,name:name||MODEL_LABELS[id]||id,n,reference,predictionMode,...m,predictedCl:describe(points.map(x=>x.predictedCl),n),predictedAuc:describe(points.map(x=>x.predicted),n),referenceSummary:describe(points.map(x=>x.reference),n),f20,f30,accuracy,f20n,f30n,correct,
    ci:{...boot,f20:wilson(f20n,n),f30:wilson(f30n,n),accuracy:wilson(correct,n),biasRatio:ciBias,loaLow:exact.ciLow,loaHigh:exact.ciHigh},
    confusion,confusionRows:'Tham chiếu: dưới / đạt / vượt',confusionColumns:'Dự báo: dưới / đạt / vượt',kappa:weightedKappa(confusion),
    blandAltman:{n,biasRatio:m.biasRatio,loaLow:m.loaLow,loaHigh:m.loaHigh,logMean,logSd,ciBias,ciLow:exact.ciLow,ciHigh:exact.ciHigh,ciScope:'pair',confidenceLevel:.95,coverage:.95,coefficients:exact.factors?.pair??null,individual:exact.individual??{ciLow:[null,null],ciHigh:[null,null]},carkeet:exact,normality:normalityDiagnostic(logValues),withinAcceptance:m.loaLow===null?null:m.loaLow>=.8&&m.loaHigh<=1.25,acceptance:[.8,1.25],proportionalBias:simpleRegression(points.map(p=>p.meanLog),logValues),ciMethod:'Carkeet 2015 chính xác tham số, xét cặp LoA (P=95%; KTC=95%); tính trên log rồi biến đổi ngược; có KTC từng LoA bổ sung'},
    accepted:n?criteria.every(c=>c.pass):null,criteria,points,bootstrapReplicates:bootstrap,confidenceMethod:'Wilson cho tỷ lệ; bootstrap phân vị theo bệnh nhân cho MDPE, MDAPE, MPE, MAPE, RMSE; t cho chệch log; Carkeet chính xác cho giới hạn tương đồng',interpretation:n?'Đánh giá tiêu chí điểm trong mẫu nghiên cứu; không xác nhận an toàn kê liều.':'Chưa có bệnh nhân hợp lệ.'};
}
function pairedComparisons(models){const out=[];for(let i=0;i<models.length;i++)for(let j=i+1;j<models.length;j++){const a=models[i],b=models[j],lookup=new Map(b.points.map(x=>[x.id,x])),pairs=a.points.filter(x=>lookup.has(x.id)).map(x=>[x,lookup.get(x.id)]);const bin=(f)=>{let ab=0,ba=0;for(const [x,y]of pairs){const p=f(x),q=f(y);if(p&&!q)ab++;if(!p&&q)ba++;}return mcnemarMidP(ab,ba);};out.push({modelA:a.id,modelB:b.id,nameA:a.name,nameB:b.name,n:pairs.length,wilcoxon:wilcoxonSignedRank(pairs.map(([x,y])=>Math.abs(x.pe)-Math.abs(y.pe))),f20:bin(x=>Math.abs(x.pe)<=20),f30:bin(x=>Math.abs(x.pe)<=30),accuracy:bin(x=>category(x.predicted)===category(x.reference))});}
  for(const key of ['wilcoxon','f20','f30','accuracy']){for(const x of out)if(!x.n)x[key].p=null;const corrected=holm(out.map(x=>x.n?x[key].p:null));out.forEach((x,i)=>{x[key].pHolm=corrected[i];x[key].family='Các cặp phương trình cho cùng chỉ số';});}return out;
}
function kw(groups){const usable=groups.filter(g=>g.length),all=usable.flat(),n=all.length;if(usable.length<2)return {n,statistic:null,p:null,method:'Kruskal–Wallis'};const rr=ranks(all);let start=0,s=0;for(const g of usable){const R=rr.ranks.slice(start,start+g.length).reduce((a,b)=>a+b,0);s+=R*R/g.length;start+=g.length;}const correction=1-rr.ties/(n**3-n),h=correction>0?(12/(n*(n+1))*s-3*(n+1))/correction:0;return {n,statistic:Math.max(0,h),p:chiP(Math.max(0,h),usable.length-1),method:'Kruskal–Wallis, hiệu chỉnh đồng hạng'};}
function binaryGroupTest(columns){const totals=columns.map(x=>x.yes+x.no),n=totals.reduce((s,v)=>s+v,0),ny=columns.reduce((s,x)=>s+x.yes,0),used=totals.filter(x=>x>0).length;if(used<2||!ny||ny===n)return {n,p:used<2?null:1,statistic:null,method:'So sánh biến nhị phân'};let stat=0,minExpected=Infinity;columns.forEach((c,i)=>{for(const [obs,row]of [[c.yes,ny],[c.no,n-ny]]){const ex=totals[i]*row/n;if(ex>0){stat+=(obs-ex)**2/ex;minExpected=Math.min(minExpected,ex);}}});if(minExpected>=5)return {n,p:chiP(stat,used-1),statistic:stat,method:'Chi bình phương Pearson'};
  const observed=columns.reduce((s,c,i)=>s+logChoose(totals[i],c.yes),0)-logChoose(n,ny);let p=0,loops=0;
  for(let a=Math.max(0,ny-totals[1]-totals[2]);a<=Math.min(totals[0],ny);a++)for(let b=Math.max(0,ny-a-totals[2]);b<=Math.min(totals[1],ny-a);b++){loops++;if(loops>200000)return {n,p:chiP(stat,used-1),statistic:stat,method:'Chi bình phương xấp xỉ (bảng quá lớn cho phép tính chính xác)',warning:'Có tần số kỳ vọng < 5; cần đối chiếu Fisher trong phần mềm thống kê.'};const c=ny-a-b,lp=logChoose(totals[0],a)+logChoose(totals[1],b)+logChoose(totals[2],c)-logChoose(n,ny);if(lp<=observed+1e-10)p+=Math.exp(lp);}return {n,p:Math.min(1,p),statistic:null,method:'Fisher–Freeman–Halton chính xác, hai phía'};
}
const DESCRIPTIVE_SPECS=[['age','Tuổi','năm',d=>d.patient.age],['weightKg','Cân nặng thực tế','kg',d=>d.patient.weightKg],['bmi','BMI','kg/m²',d=>d.renal.bmi],['scr','SCr nền','mg/dL',d=>d.renal.scrBaseline],['crcl','CrCl nền (CG, cân nặng thực)','mL/phút',d=>d.renal.crcl],['firstDoseMg','Liều đầu tiên','mg',d=>d.dosing.firstDoseMg],['firstDoseMgKg','Liều đầu tiên / cân nặng','mg/kg',d=>d.dosing.firstDoseMgKg],['dailyDoseMg','Liều duy trì 24 giờ','mg/ngày',d=>d.dosing.dailyDoseMg],['dailyDoseMgKg','Liều duy trì / cân nặng / ngày','mg/kg/ngày',d=>d.dosing.dailyDoseMgKg],['timeToTdmH','Thời gian đến TDM','giờ',d=>d.dosing.timeToTdmH],['infusionH','Thời gian truyền liều lấy mẫu','giờ',d=>d.dosing.infusionH],['peakMgL','Nồng độ đỉnh đo được','mg/L',d=>d.peakMgL],['troughMgL','Nồng độ đáy đo được','mg/L',d=>d.troughMgL],['ke','Hằng số thải trừ','giờ⁻¹',d=>d.pk.ke],['halfLife','Thời gian bán thải','giờ',d=>d.pk.halfLife],['vd','Thể tích phân bố','L',d=>d.pk.vd],['vdKg','Thể tích phân bố / cân nặng','L/kg',d=>d.pk.vd&&d.patient.weightKg?d.pk.vd/d.patient.weightKg:null],['cl','CL cá thể','L/giờ',d=>d.pk.cl],['aucTdm','AUC24,TDM (xấp xỉ bệnh viện)','mg·h/L',d=>d.pk.aucTdm],['aucSs','AUC24,ss (liều / CL cá thể)','mg·h/L',d=>d.pk.aucSs],['auc024','AUC0–24 tái dựng (thăm dò)','mg·h/L',d=>d.pk.auc024],['auc2448','AUC24–48 tái dựng (thăm dò)','mg·h/L',d=>d.pk.auc2448]];
function descriptive(records){return DESCRIPTIVE_SPECS.map(([key,label,unit,get])=>({key,label,unit,...describe(records.map(get),records.length)}));}
function groupComparisons(records,outcome='aucTdm'){const groups=CAT.map(c=>records.filter(d=>category(d.pk[outcome])===c)),chosen=new Set(['age','weightKg','crcl','firstDoseMgKg','dailyDoseMgKg','timeToTdmH']);const output=DESCRIPTIVE_SPECS.filter(x=>chosen.has(x[0])).map(([key,label,unit,get])=>{const vals=groups.map(g=>g.map(get).filter(finite));return {key,label,unit,groups:vals.map((a,i)=>({category:CAT[i],...describe(a,groups[i].length)})),test:kw(vals)};});for(const key of ['vasopressors','ventilation']){const columns=groups.map(g=>({yes:g.filter(d=>d.patient[key]==='yes').length,no:g.filter(d=>d.patient[key]==='no').length}));output.push({key,label:key==='vasopressors'?'Dùng vận mạch':'Thở máy',groups:columns.map((x,i)=>({category:CAT[i],...x,missing:groups[i].length-x.yes-x.no})),test:binaryGroupTest(columns)});}return output;}
function matrixInverse(A){const n=A.length,M=A.map((r,i)=>[...r,...Array.from({length:n},(_,j)=>i===j?1:0)]);for(let col=0;col<n;col++){let pivot=col;for(let i=col+1;i<n;i++)if(Math.abs(M[i][col])>Math.abs(M[pivot][col]))pivot=i;if(Math.abs(M[pivot][col])<1e-10)return null;[M[pivot],M[col]]=[M[col],M[pivot]];const v=M[col][col];for(let j=0;j<2*n;j++)M[col][j]/=v;for(let i=0;i<n;i++)if(i!==col){const f=M[i][col];for(let j=0;j<2*n;j++)M[i][j]-=f*M[col][j];}}return M.map(r=>r.slice(n));}
function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0);}
function ols(X,y){const n=X.length,p=X[0]?.length||0;if(n<=p)return null;const XtX=Array.from({length:p},()=>Array(p).fill(0)),Xty=Array(p).fill(0);for(let i=0;i<n;i++)for(let j=0;j<p;j++){Xty[j]+=X[i][j]*y[i];for(let k=0;k<p;k++)XtX[j][k]+=X[i][j]*X[i][k];}const inv=matrixInverse(XtX);if(!inv)return null;const beta=inv.map(r=>dot(r,Xty)),fitted=X.map(r=>dot(r,beta)),residuals=y.map((v,i)=>v-fitted[i]),sse=residuals.reduce((s,v)=>s+v*v,0),ym=mean(y),sst=y.reduce((s,v)=>s+(v-ym)**2,0),leverage=X.map(r=>dot(r,inv.map(a=>dot(a,r))));return {n,p,beta,inv,fitted,residuals,sse,sst,r2:sst>1e-14?1-sse/sst:null,leverage};}
const REG_SPECS=[['logDose','Liều duy trì (mỗi 10% tăng)',d=>d.dosing.dailyDoseMgKg>0?Math.log(d.dosing.dailyDoseMgKg):null,Math.log(1.1)],['logCrcl','CrCl nền (mỗi 10% tăng)',d=>d.renal.crcl>0?Math.log(d.renal.crcl):null,Math.log(1.1)],['firstDose','Liều đầu tiên (mỗi 5 mg/kg)',d=>d.dosing.firstDoseMgKg,5],['timeToTdm','Thời gian đến TDM (mỗi 12 giờ)',d=>d.dosing.timeToTdmH,12],['vasopressors','Dùng vận mạch (có so với không)',d=>knownFlag(d.patient.vasopressors)?(yes(d.patient.vasopressors)?1:0):null,1],['ventilation','Thở máy (có so với không)',d=>knownFlag(d.patient.ventilation)?(yes(d.patient.ventilation)?1:0):null,1]];
function regression(records,outcome='aucTdm'){const complete=records.filter(d=>d.pk[outcome]>0&&REG_SPECS.every(s=>finite(s[2](d)))),n=complete.length,base={n,total:records.length,missing:records.length-n,coefficients:[],status:'not_estimable',outcome,method:`OLS ln(${outcome==='aucSs'?'AUC24,ss':'AUC24,TDM'}), sai số chuẩn HC3 và KTC t; 6 biến xác định trước`,covariateMissingness:REG_SPECS.map(([key,label,get])=>({key,label,missing:records.filter(d=>!finite(get(d))).length,percent:records.length?100*records.filter(d=>!finite(get(d))).length/records.length:0}))};
  if(records.length<97)return {...base,reason:'Dưới 97 ca chính: theo đề cương chỉ mô tả và phân tích đơn biến.'};
  if(n<97||n<6*15)return {...base,reason:'Chưa đủ ít nhất 97 ca đầy đủ và khoảng 15 ca cho mỗi biến đã xác định.'};
  const raw=complete.map(d=>REG_SPECS.map(s=>s[2](d))),centers=REG_SPECS.map((_,j)=>mean(raw.map(r=>r[j]))),scales=REG_SPECS.map((_,j)=>sd(raw.map(r=>r[j])));
  if(scales.some(s=>!s||s<1e-10))return {...base,reason:'Có biến xác định trước không biến thiên; không tự ý loại biến để chạy mô hình.'};
  const X=raw.map(r=>[1,...r.map((v,j)=>(v-centers[j])/scales[j])]),y=complete.map(d=>Math.log(d.pk[outcome])),fit=ols(X,y);
  if(!fit||fit.leverage.some(h=>h>=.999999))return {...base,reason:'Ma trận thiết kế suy biến hoặc điểm ảnh hưởng quá lớn; cần rà soát thống kê.'};
  const q=7,meat=Array.from({length:q},()=>Array(q).fill(0));for(let i=0;i<n;i++){const v=(fit.residuals[i]/(1-fit.leverage[i]))**2;for(let a=0;a<q;a++)for(let b=0;b<q;b++)meat[a][b]+=X[i][a]*X[i][b]*v;}
  const temp=fit.inv.map(row=>meat[0].map((_,j)=>row.reduce((s,v,k)=>s+v*meat[k][j],0))),cov=temp.map(row=>fit.inv[0].map((_,j)=>row.reduce((s,v,k)=>s+v*fit.inv[k][j],0))),critical=tCritical(n-q);
  const coefficients=REG_SPECS.map(([key,label,,change],j)=>{const beta=fit.beta[j+1]/scales[j],se=Math.sqrt(Math.max(0,cov[j+1][j+1]))/scales[j],lo=beta-critical*se,hi=beta+critical*se,subX=X.map(r=>r.filter((_,k)=>k!==j+1)),aux=ols(subX,X.map(r=>r[j+1])),vif=aux&&aux.r2!==null?1/Math.max(1e-15,1-aux.r2):null;return {key,label,beta,se,p:se>0?tP(beta/se,n-q):Math.abs(beta)>1e-10?0:1,ciBeta:[lo,hi],change,effectPercent:100*Math.expm1(beta*change),ciPercent:[100*Math.expm1(lo*change),100*Math.expm1(hi*change)],vif};});
  const residualSd=sd(fit.residuals),m=mean(fit.residuals),m2=mean(fit.residuals.map(v=>(v-m)**2)),skew=m2>0?mean(fit.residuals.map(v=>(v-m)**3))/m2**1.5:0,kurt=m2>0?mean(fit.residuals.map(v=>(v-m)**4))/m2**2:3,jb=n/6*(skew**2+(kurt-3)**2/4),bp=ols(X,fit.residuals.map(v=>v*v)),resetX=X.map((r,i)=>[...r,fit.fitted[i]**2,fit.fitted[i]**3]),reset=ols(resetX,y);let resetP=null;
  if(reset&&reset.sse>0&&fit.sse>=reset.sse){const f=((fit.sse-reset.sse)/2)/(reset.sse/(n-q-2));resetP=1-incompleteBeta(2*f/(2*f+n-q-2),1,(n-q-2)/2);}
  return {...base,status:'estimated',reason:'Ước lượng trên ca đầy đủ; liên quan quan sát, không diễn giải nhân quả.',coefficients,r2:fit.r2,adjustedR2:fit.r2===null?null:1-(1-fit.r2)*(n-1)/(n-q),residualSd,intercept:fit.beta[0]-REG_SPECS.reduce((s,_,j)=>s+fit.beta[j+1]*centers[j]/scales[j],0),diagnostics:{maxVif:Math.max(...coefficients.map(c=>c.vif??0)),maxLeverage:Math.max(...fit.leverage),jarqueBera:{statistic:jb,p:chiP(jb,2)},breuschPagan:{statistic:bp?.r2!==null?n*(bp?.r2||0):null,p:bp?.r2!==null?chiP(n*(bp?.r2||0),6):null},resetP,residuals:fit.residuals.map((residual,i)=>({id:complete[i].id,fitted:fit.fitted[i],residual}))},warnings:[...(base.covariateMissingness.some(x=>x.percent>=5)?['Có biến độc lập thiếu ≥ 5%; kết quả ca đầy đủ cần đối chiếu kế hoạch gán nhiều lần, chưa tự gán.']:[]),...(coefficients.some(c=>c.vif>5)?['VIF > 5: cần đánh giá đa cộng tuyến.']:[])]};
}
function multinomial(records){const complete=records.filter(d=>d.pk.aucTdm>0&&REG_SPECS.every(s=>finite(s[2](d)))),n=complete.length,counts=CAT.map(c=>complete.filter(d=>d.categoryTdm===c).length),base={status:'not_estimable',n,groupCounts:counts,coefficients:[],method:'Logistic đa danh mục, tham chiếu đạt đích; 6 biến xác định trước'};
  if(records.length<97||Math.min(...counts)<60)return {...base,reason:'Với 6 biến xác định trước cần ≥ 60 ca ở nhóm nhỏ nhất (10 ca/biến); không tự chọn ít biến sau khi xem kết quả.'};
  const raw=complete.map(d=>REG_SPECS.map(s=>s[2](d))),center=REG_SPECS.map((_,j)=>mean(raw.map(r=>r[j]))),scale=REG_SPECS.map((_,j)=>sd(raw.map(r=>r[j])));if(scale.some(s=>!s||s<1e-10))return {...base,reason:'Có biến không biến thiên; cần rà soát mô hình đã định trước.'};
  const X=raw.map(r=>[1,...r.map((v,j)=>(v-center[j])/scale[j])]),Y=complete.map(d=>d.categoryTdm==='target'?0:d.categoryTdm==='under'?1:2),q=7,k=14;
  let beta=Array(k).fill(0),converged=false,finalH=null;
  function evaluate(b,needH=true){let loss=0;const grad=Array(k).fill(0),H=Array.from({length:k},()=>Array(k).fill(0));for(let i=0;i<n;i++){const z1=dot(X[i],b.slice(0,q)),z2=dot(X[i],b.slice(q)),max=Math.max(0,z1,z2),den=Math.exp(-max)+Math.exp(z1-max)+Math.exp(z2-max),p=[Math.exp(-max)/den,Math.exp(z1-max)/den,Math.exp(z2-max)/den];loss-=Math.log(Math.max(p[Y[i]],1e-300));if(needH)for(let a=0;a<2;a++){const delta=p[a+1]-(Y[i]===a+1?1:0);for(let j=0;j<q;j++){grad[a*q+j]+=delta*X[i][j];for(let b2=0;b2<2;b2++)for(let l=0;l<q;l++)H[a*q+j][b2*q+l]+=p[a+1]*((a===b2?1:0)-p[b2+1])*X[i][j]*X[i][l];}}}return {loss,grad,H};}
  for(let iter=0;iter<80;iter++){const ev=evaluate(beta),inv=matrixInverse(ev.H);if(!inv)return {...base,reason:'Ma trận thông tin suy biến; có thể tách biệt hoàn toàn. Cần phương pháp có hiệu chỉnh ngoài mô-đun.'};const step=inv.map(r=>dot(r,ev.grad));let rate=1,trial;while(rate>1e-7){trial=beta.map((v,j)=>v-rate*step[j]);if(evaluate(trial,false).loss<=ev.loss+1e-10)break;rate/=2;}if(rate<=1e-7)return {...base,reason:'Thuật toán không hội tụ; không xuất hệ số không tin cậy.'};beta=trial;if(beta.some(v=>Math.abs(v)>30))return {...base,reason:'Dấu hiệu phân tách / hệ số không ổn định; cần mô hình có hiệu chỉnh.'};if(Math.max(...step.map(v=>Math.abs(v*rate)))<1e-7){converged=true;finalH=evaluate(beta).H;break;}}
  if(!converged)return {...base,reason:'Thuật toán không hội tụ trong 80 bước; cần rà soát thống kê.'};const cov=matrixInverse(finalH);if(!cov)return {...base,reason:'Không ước lượng được ma trận hiệp phương sai.'};const coefficients=[];for(let a=0;a<2;a++)for(let j=0;j<6;j++){const [key,label,,change]=REG_SPECS[j],b=beta[a*q+j+1]/scale[j],se=Math.sqrt(Math.max(0,cov[a*q+j+1][a*q+j+1]))/scale[j];coefficients.push({category:a===0?'under':'over',key,label,beta:b,se,or:Math.exp(b*change),ci:[Math.exp((b-1.96*se)*change),Math.exp((b+1.96*se)*change)],p:se>0?2*(1-normalCdf(Math.abs(b/se))):null});}
  return {...base,status:'estimated',reason:'Ước lượng hợp lý cực đại không phạt; cần xem xét độ phù hợp và tính ổn định.',coefficients};
}

function assessAki(labs,baseline,start,followup){
  const end=parseTime(followup.treatmentEnd),through=parseTime(followup.observedThrough),validEnd=end!==null&&start!==null&&end>start;
  const windowEnd=validEnd?end:through,series=start===null?[]:labs.filter(l=>l.time>=(baseline?.time??start)&&(windowEnd===null||l.time<=windowEnd));
  const post=series.filter(l=>l.time>start),events=[];
  for(const l of post){
    const prior=series.filter(x=>x.time<l.time&&l.time-x.time<=7*24*HOUR);
    const rises=prior.filter(x=>l.time-x.time<=48*HOUR&&l.value-x.value>=.3-1e-10);
    const ratios=prior.filter(x=>l.value>=1.5*x.value-1e-10);
    if(rises.length||ratios.length)events.push({time:l.time,value:l.value,criteria:[...(rises.length?['SCr tăng ≥0,3 mg/dL trong 48 giờ']:[]),...(ratios.length?['SCr tăng ≥1,5 lần một giá trị trước đó trong 7 ngày']:[])]});
  }
  const distinctTimes=new Set(series.map(l=>l.time)).size,assessmentComplete=!!(validEnd&&baseline&&through!==null&&through>=end&&followup.complete==='yes'&&post.length&&distinctTimes>=2);
  const event=events[0]||null,observed=validEnd&&event?true:assessmentComplete?false:null;
  let reason=observed===true?'Có tăng creatinin đáp ứng tiêu chí trong thời gian điều trị đã xác nhận.':observed===false?'Không ghi nhận tiêu chí AKI trên các xét nghiệm đã nhập, với theo dõi được xác nhận đầy đủ.':'Chưa đủ mốc kết thúc/theo dõi hoặc xét nghiệm để phân loại AKI trong thời gian dùng thuốc.';
  if(event&&!validEnd)reason+=' Có tín hiệu tăng SCr trong dữ liệu nhưng chưa xác nhận nằm trong đợt dùng thuốc.';
  return {status:observed===true?'observed':observed===false?'not_observed':'not_assessable',observed,signalObserved:!!event,assessmentComplete,baseline:baseline?.value??null,peak:post.length?Math.max(...post.map(l=>l.value)):null,firstEventTime:validEnd?event?.time??null:null,followupH:start!==null&&through!==null?hours(through,start):null,treatmentEnd:end,observedThrough:through,labCount:post.length,maxGapH:series.length>1?Math.max(...series.slice(1).map((l,i)=>hours(l.time,series[i].time))):null,criteria:event?.criteria??[],reason,note:'Mô tả tiêu chí creatinin quan sát; không dùng lượng nước tiểu và không quy nguyên nhân cho vancomycin. Không ghi nhận không đồng nghĩa loại trừ AKI giữa các lần lấy mẫu.'};
}
export function earlyExposure(records){
  const points=records.filter(d=>finite(d.dosing.firstDoseMgKg)&&finite(d.pk.auc024)).map(d=>({id:d.id,firstDoseMgKg:d.dosing.firstDoseMgKg,auc024:d.pk.auc024}));
  const n=points.length,x=points.map(p=>p.firstDoseMgKg),y=points.map(p=>p.auc024),rx=ranks(x).ranks,ry=ranks(y).ranks,mx=mean(rx),my=mean(ry),xx=rx.reduce((s,v)=>s+(v-mx)**2,0),yy=ry.reduce((s,v)=>s+(v-my)**2,0),xy=rx.reduce((s,v,i)=>s+(v-mx)*(ry[i]-my),0),rho=n>=3&&xx>0&&yy>0?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):null;
  let p=rho===null?null:Math.abs(rho)>=1-1e-14?0:tP(rho*Math.sqrt((n-2)/(1-rho*rho)),n-2),permutations=0;
  const exact=rho!==null&&n<=9;
  if(exact){
    // Enumerate index pairings, including repeated ranks with their natural
    // multiplicity. Twice the smaller inclusive tail matches SciPy's exact
    // permutation convention; no asymptotic p=0 for a perfect tiny sample.
    const ax=rx.map(v=>v-mx),ay=ry.map(v=>v-my);let lower=0,upper=0;
    const visit=i=>{if(i===n){const dot=ax.reduce((s,v,j)=>s+v*ay[j],0);permutations++;if(dot<=xy+1e-12)lower++;if(dot>=xy-1e-12)upper++;return;}for(let j=i;j<n;j++){[ay[i],ay[j]]=[ay[j],ay[i]];visit(i+1);[ay[i],ay[j]]=[ay[j],ay[i]];}};
    visit(0);p=Math.min(1,2*Math.min(lower,upper)/permutations);
  }
  const method='Spearman, đồng hạng trung bình; '+(exact?'p hoán vị chính xác hai phía (2 × đuôi nhỏ hơn)':rho===null?'chưa ước lượng được p':'p xấp xỉ t hai phía');
  return {n,total:records.length,missing:records.length-n,method,rho,p,pMethod:exact?'exact_permutation':rho===null?'not_estimable':'asymptotic_t',permutations,firstDose:describe(x,records.length),auc024:describe(y,records.length),points,status:rho===null?'not_estimable':'estimated',note:'Phân tích thăm dò theo đề cương: liều đầu tiên và AUC0–24 tái dựng; liên quan quan sát có tính cơ chế, không diễn giải nhân quả. Chỉ có lịch sử thực truyền đầy đủ đến 24 giờ; không điền giả các liều còn thiếu. Hoán vị toàn bộ khi n≤9; với n lớn hơn, p dùng xấp xỉ t và cần diễn giải thận trọng khi cỡ mẫu vừa/nhỏ.'};
}
function akiSummary(records){
  const definitions=[['screened','Tất cả hồ sơ đã nhập',records],['main','Quần thể phân tích chính',records.filter(d=>d.eligibleMain)],['extended','Quần thể độ nhạy mở rộng (gồm ca chính)',records.filter(d=>d.eligibleSensitivity)]];
  return {descriptiveOnly:true,definition:'Creatinin tăng ≥0,3 mg/dL trong 48 giờ hoặc ≥1,5 lần một giá trị trước đó trong 7 ngày, xảy ra trong đợt dùng thuốc có ngày kết thúc xác nhận; không dùng nước tiểu.',byCohort:definitions.map(([key,label,cohort])=>{const observed=cohort.filter(d=>d.renal.aki.observed===true).length,notObserved=cohort.filter(d=>d.renal.aki.observed===false).length,assessed=observed+notObserved;return {key,label,total:cohort.length,observed,notObserved,notAssessable:cohort.length-assessed,assessed,percent:assessed?100*observed/assessed:null,ci:wilson(observed,assessed)};}),note:'Kết quả AKI là mô tả bổ sung trên xét nghiệm có sẵn. Không quy quan hệ nhân quả hoặc độc tính vancomycin; không so sánh tỷ lệ giữa các tập mẫu chồng lấp như nhóm độc lập.'};
}
function selectionComparison(main,notMain){
  const numerical=DESCRIPTIVE_SPECS.filter(x=>['age','weightKg','bmi','scr','crcl'].includes(x[0])).map(([key,label,unit,get])=>({key,label,unit,included:describe(main.map(get),main.length),notIncluded:describe(notMain.map(get),notMain.length),test:kw([main.map(get).filter(finite),notMain.map(get).filter(finite)])}));
  const binary=[['male','Nam',d=>d.patient.sex==='male'?1:d.patient.sex==='female'?0:null],['vasopressors','Dùng vận mạch',d=>knownFlag(d.patient.vasopressors)?yes(d.patient.vasopressors)?1:0:null],['ventilation','Thở máy',d=>knownFlag(d.patient.ventilation)?yes(d.patient.ventilation)?1:0:null]].map(([key,label,get])=>{const groups=[main,notMain].map(cohort=>{const values=cohort.map(get).filter(finite),yesN=values.filter(x=>x===1).length;return {yes:yesN,no:values.length-yesN,missing:cohort.length-values.length,percent:values.length?100*yesN/values.length:null,ci:wilson(yesN,values.length)};});return {key,label,included:groups[0],notIncluded:groups[1],test:binaryGroupTest([...groups,{yes:0,no:0}])};});
  return {includedN:main.length,notIncludedN:notMain.length,numerical,binary,note:'Nhóm không vào phân tích chính gồm ca chỉ vào độ nhạy và ca loại/chưa đủ dữ liệu. Chỉ phản ánh hồ sơ đã nhập; mô tả sai lệch chọn mẫu, không khôi phục bệnh nhân chưa được thu thập.'};
}
function screeningSummary(records,settings){
  const total=number(settings.screeningTotalIcuVancomycin),withPair=number(settings.screeningWithTdmPair),confirmed=String(settings.screeningSource||'').trim()&&String(settings.screeningVerifiedBy||'').trim()&&settings.screeningDate;
  const valid=total!==null&&withPair!==null&&Number.isInteger(total)&&Number.isInteger(withPair)&&total>=withPair&&withPair>=0;
  return {totalIcuVancomycin:valid&&confirmed?total:null,withTdmPair:valid&&confirmed?withPair:null,entered:records.length,source:settings.screeningSource||'',verifiedBy:settings.screeningVerifiedBy||'',date:settings.screeningDate||'',verified:!!(valid&&confirmed),note:valid&&confirmed?'Số đầu vào lấy từ sổ sàng lọc đã xác nhận; hồ sơ đã nhập là bước riêng.':'Chưa có số tổng từ sổ sàng lọc đã xác nhận; không dùng số hồ sơ đã nhập làm tổng bệnh nhân dùng vancomycin tại ICU.'};
}

function breakdowns(records){
  const row=(label,n,denominator)=>({label,n,denominator,percent:denominator?100*n/denominator:null,ci:wilson(n,denominator)});
  const fixed=(key,label,definitions,get,known=d=>get(d)!==null)=>{const valid=records.filter(known);return {key,label,denominator:valid.length,missing:records.length-valid.length,rows:definitions.map(([value,text])=>row(text,valid.filter(d=>get(d)===value).length,valid.length))};};
  const infectionKnown=records.filter(d=>String(d.patient.infection||'').trim()),infectionLabels=[...new Set(infectionKnown.map(d=>d.patient.infection.trim()))].sort();
  const toxicKnown=records.filter(d=>d.patient.nephrotoxins.length&&!d.patient.nephrotoxins.includes('unknown')&&!(d.patient.nephrotoxins.includes('none')&&d.patient.nephrotoxins.length>1));
  const drugLabels={'piperacillin-tazobactam':'Piperacillin–tazobactam',aminoglycoside:'Aminoglycosid','loop-diuretic':'Lợi tiểu quai',contrast:'Thuốc cản quang',other:'Khác',none:'Đã xác nhận không dùng'};
  const toxicLabels=[...new Set([...Object.keys(drugLabels),...toxicKnown.flatMap(d=>d.patient.nephrotoxins)])];
  const firstDoseGroup=d=>!finite(d.dosing.firstDoseMgKg)?null:d.dosing.firstDoseMgKg<20?'<20':d.dosing.firstDoseMgKg<25?'20–<25':d.dosing.firstDoseMgKg<=35?'25–35':'>35';
  const troughBand=d=>!finite(d.troughMgL)?null:d.troughMgL<10?'<10':d.troughMgL<15?'10–<15':d.troughMgL<=20?'15–20':'>20';
  const categoricalBreakdowns=[
    {key:'infection',label:'Vị trí / chẩn đoán nhiễm khuẩn',denominator:infectionKnown.length,missing:records.length-infectionKnown.length,rows:infectionLabels.map(label=>row(label,infectionKnown.filter(d=>d.patient.infection.trim()===label).length,infectionKnown.length))},
    {key:'nephrotoxins',label:'Thuốc độc thận dùng kèm (có thể nhiều lựa chọn)',denominator:toxicKnown.length,missing:records.length-toxicKnown.length,rows:toxicLabels.map(key=>row(drugLabels[key]||key,toxicKnown.filter(d=>d.patient.nephrotoxins.includes(key)).length,toxicKnown.length))},
    fixed('crcl','Phân nhóm CrCl nền',[['<30','< 30 mL/phút'],['30–59','30–59 mL/phút'],['60–129','60–129 mL/phút'],['≥130','≥ 130 mL/phút (ARC ước tính)']],d=>d.renal.crclGroup),
    fixed('interval','Khoảng cách liều theo y lệnh',[[8,'8 giờ'],[12,'12 giờ'],[24,'24 giờ'],['other','Khác']],d=>!finite(d.dosing.intervalH)?null:[8,12,24].includes(d.dosing.intervalH)?d.dosing.intervalH:'other'),
    fixed('tdmDose','Mẫu sau liều thứ mấy',[[3,'Liều 3'],[4,'Liều 4'],['other','Khác']],d=>!finite(d.tdmDoseSequence)?null:[3,4].includes(d.tdmDoseSequence)?d.tdmDoseSequence:'other'),
    fixed('loadingQuality','Phân loại liều nạp (chỉ ca có liều nạp xác định)',[['low','Thấp'],['appropriate','Phù hợp theo đề cương'],['high','Cao']],d=>d.dosing.loadingCategory,d=>d.dosing.loading===true&&d.dosing.loadingCategory!==null),
    fixed('troughBand','Phân bố nồng độ đáy', [['<10','< 10 mg/L'],['10–<15','10 đến < 15 mg/L'],['15–20','15–20 mg/L'],['>20','> 20 mg/L']],troughBand)
  ];
  const firstDoseGroups=['<20','20–<25','25–35','>35'].map(key=>{const subset=records.filter(d=>firstDoseGroup(d)===key);return {key,label:key+' mg/kg',n:subset.length,categories:categories(subset)};});
  const both=records.filter(d=>troughBand(d)!==null&&d.categoryTdm),concordant=both.filter(d=>(troughBand(d)==='15–20')===(d.categoryTdm==='target')).length;
  const troughAucCrossTab={columns:CAT.map(key=>({key,label:CAT_LABELS[key]})),rows:['<10','10–<15','15–20','>20'].map(key=>{const subset=both.filter(d=>troughBand(d)===key);return {key,label:key+' mg/L',n:subset.length,counts:CAT.map(c=>subset.filter(d=>d.categoryTdm===c).length)};}),n:both.length,targetBandConcordance:{n:concordant,denominator:both.length,percent:both.length?100*concordant/both.length:null,ci:wilson(concordant,both.length),label:'Trùng phân loại trong/ngoài dải đáy 15–20 và trong/ngoài AUC 400–600'},note:'Dải nồng độ đáy được dùng để mô tả sự trùng khớp; không phải khuyến cáo thay giám sát AUC bằng nồng độ đáy.'};
  return {categoricalBreakdowns,firstDoseGroups,troughAucCrossTab};
}

export function analyzeStudy(inputRecords=[],settings={},options={}) {
  settings={...DEFAULT_SETTINGS,...settings};
  const includeDemo=options.includeDemo===true,all=Array.isArray(inputRecords)?inputRecords.filter(r=>r&&typeof r==='object'):[],isDemoRecord=r=>r.isDemo===true||/^AUC-DEMO(?:-|$)/i.test(r.id||''),included=aucScreeningRecords(all).filter(r=>includeDemo||!isDemoRecord(r));
  const rows=included.map(r=>derivePatient(r,settings)),ids=new Map();for(const row of rows)ids.set(row.id,(ids.get(row.id)||0)+1);
  for(const row of rows)if(ids.get(row.id)>1){row.eligibleMain=false;row.eligibleSensitivity=false;row.hardExclusionReasons.push('Trùng mã nghiên cứu trong bộ dữ liệu');row.exclusionReasons.push('Trùng mã nghiên cứu trong bộ dữ liệu');row.issues.push({severity:'error',field:'id',message:'Trùng mã nghiên cứu trong bộ dữ liệu; không đếm hai lần.',blocking:true});}
  const sharedConflicts=duplicateAucPatients(included);for(const row of rows)markAucDuplicate(row,sharedConflicts);
  const main=rows.filter(r=>r.eligibleMain),extended=rows.filter(r=>r.eligibleSensitivity),onlySensitivity=extended.filter(r=>!r.eligibleMain),excluded=rows.filter(r=>!r.eligibleSensitivity),modelIds=(Array.isArray(settings.models)?settings.models:DEFAULT_SETTINGS.models).filter((id,i,a)=>MODEL_LABELS[id]&&a.indexOf(id)===i);
  const repsInput=number(options.bootstrap??settings.bootstrapReplicates),reps=repsInput===null?2000:Math.min(10000,Math.max(0,Math.floor(repsInput))),seed=number(settings.seed)??2027;
  const summaryCache=new Map();
  const summaries=(cohort,ref='aucSs',mode='standard')=>{const key=[cohort.map(d=>d.id).join(','),ref,mode].join('|');if(!summaryCache.has(key))summaryCache.set(key,modelIds.filter(id=>mode!=='rodvoldBsa'||id==='rodvold').map((id,i)=>modelMetrics(cohort,id,{reference:ref,predictionMode:mode,bootstrap:reps,seed:seed+i*101})));return summaryCache.get(key);};
  const models=summaries(main);
  const subgroupDefs=[...['<30','30–59','60–129','≥130'].map(g=>['crcl_'+g,'CrCl '+g+' mL/phút',d=>d.renal.crclGroup===g]),['bmi_under','BMI < 18,5',d=>d.renal.bmi!==null&&d.renal.bmi<18.5],['bmi_normal','BMI 18,5–24,9',d=>d.renal.bmi>=18.5&&d.renal.bmi<25],['bmi_over','BMI ≥ 25',d=>d.renal.bmi>=25],['pressors_yes','Có vận mạch',d=>d.patient.vasopressors==='yes'],['pressors_no','Không vận mạch',d=>d.patient.vasopressors==='no'],['steady_yes','Gần trạng thái ổn định',d=>d.pk.nearSteadyState===true],['steady_no','Chưa gần trạng thái ổn định',d=>d.pk.nearSteadyState===false]];
  const subgroups=subgroupDefs.map(([key,label,filter])=>{const cohort=main.filter(filter);return {key,label,n:cohort.length,categories:categories(cohort),models:summaries(cohort),descriptive:descriptive(cohort),confidenceNote:'Wilson cho tỷ lệ; bootstrap theo bệnh nhân cho sai số; Carkeet chính xác cho LoA. Phân nhóm thăm dò, không suy diễn khác biệt từ thứ hạng đơn thuần.'};});
  const sensitivityDefs=[['near_steady','Chỉ gần trạng thái ổn định',main.filter(d=>d.pk.nearSteadyState===true),'aucSs','standard','aucTdm'],['extended','Mở rộng: thận không ổn định / không đánh giá được và mẫu ngoài liều 3–4',extended,'aucSs','standard','aucTdm'],['secondary_tdm','Đổi tham chiếu dự báo sang AUC24,TDM',main,'aucTdm','standard','aucTdm'],['ss_outcome','Đổi kết cục mục tiêu 1 sang AUC24,ss',main,'aucSs','standard','aucSs'],['weight_adjusted','CrCl theo cân nặng quy ước (chỉ có chiều cao)',main.filter(d=>d.renal.sensitivityCrcl>0),'aucSs','weightAdjusted','aucTdm'],['rodvold_bsa','Rodvold hiệu chỉnh BSA (vẫn thay CrCl đo bằng CG)',main.filter(d=>d.renal.bsa>0),'aucSs','rodvoldBsa','aucTdm'],['peak_60_15','Đỉnh 60 ± 15 phút, giao với mẫu hợp lệ 1–2 giờ (60–75 phút)',main.filter(d=>d.pk.peakDelayH>=.75&&d.pk.peakDelayH<=1.25),'aucSs','standard','aucTdm']];
  const sensitivity=sensitivityDefs.map(([key,label,cohort,reference,predictionMode,outcome])=>({key,label,n:cohort.length,reference,outcome,categories:categories(cohort,outcome),models:summaries(cohort,reference,predictionMode),descriptive:descriptive(cohort),groupComparisons:groupComparisons(cohort,outcome),regression:regression(cohort,outcome),comparisons:pairedComparisons(summaries(cohort,reference,predictionMode)),status:cohort.length?'available':'no_data',note:key==='peak_60_15'?'Khoảng 45–<60 phút không thỏa tiêu chuẩn hợp lệ chính 1–2 giờ, nên không mở rộng nhận mẫu trước 60 phút. Giao của hai điều kiện được báo cáo rõ.':'',confidenceNote:'Wilson cho tỷ lệ; bootstrap theo bệnh nhân cho sai số; Carkeet chính xác cho LoA, cùng mức KTC như phân tích chính.'}));
  const primaryExclusions=new Map(),allReasons=new Map();for(const d of excluded){const reason=d.hardExclusionReasons[0]||'Chưa đủ điều kiện';primaryExclusions.set(reason,(primaryExclusions.get(reason)||0)+1);for(const reason2 of new Set(d.hardExclusionReasons))allReasons.set(reason2,(allReasons.get(reason2)||0)+1);}
  const counts={screened:rows.length,main:main.length,sensitivity:extended.length,sensitivityOnly:onlySensitivity.length,excluded:excluded.length,draft:rows.filter(d=>!d.reviewed).length,reviewed:rows.filter(d=>d.reviewed).length,demoExcluded:all.filter(r=>isDemoRecord(r)&&!includeDemo).length,nearSteadyState:main.filter(d=>d.pk.nearSteadyState).length,withWarnings:rows.filter(d=>d.issues.length).length};
  const missingness=DESCRIPTIVE_SPECS.map(([field,label,,get])=>{const missing=rows.filter(d=>!finite(get(d))).length;return {field,label,n:rows.length,missing,percent:rows.length?100*missing/rows.length:null};});
  for(const key of ['vasopressors','ventilation','mrsa']){const missing=rows.filter(d=>!knownFlag(d.patient[key])).length;missingness.push({field:key,label:key==='vasopressors'?'Dùng vận mạch':key==='ventilation'?'Thở máy':'MRSA',n:rows.length,missing,percent:rows.length?100*missing/rows.length:null});}
  const categorical=[['male','Nam',d=>d.patient.sex==='male',d=>['male','female'].includes(d.patient.sex)],['loading','Có liều nạp theo định nghĩa',d=>d.dosing.loading,d=>d.dosing.loading!==null],['ventilation','Thở máy',d=>yes(d.patient.ventilation),d=>knownFlag(d.patient.ventilation)],['vasopressors','Dùng vận mạch',d=>yes(d.patient.vasopressors),d=>knownFlag(d.patient.vasopressors)],['mrsa','Phân lập MRSA',d=>yes(d.patient.mrsa),d=>knownFlag(d.patient.mrsa)],['nearSteadyState','Gần trạng thái ổn định',d=>d.pk.nearSteadyState,d=>d.pk.nearSteadyState!==null]].map(([key,label,test,known])=>{const valid=main.filter(known),n=valid.filter(test).length;return {key,label,n,denominator:valid.length,missing:main.length-valid.length,percent:valid.length?100*n/valid.length:null,ci:wilson(n,valid.length)};});
  const rawById=new Map(included.map(r=>[r.id,r]));
  const metadataReady=!!settings.lockedAt&&!!settings.ethicsNumber&&!!settings.principalInvestigator&&!!settings.studyStart&&!!settings.studyEnd;
  const warnings=['AUC24,TDM là phép xấp xỉ hình thang trong truyền; AUC24,ss tính từ liều / CL cá thể bằng chồng chất toàn bộ liều. Hai đại lượng khác nhau.',
    'Tham chiếu được ước tính từ hai nồng độ theo mô hình một ngăn; không phải AUC đo trực tiếp hay tiêu chuẩn vàng.',
    'Các phương trình CL dùng CG thống nhất với cân nặng thực tế là biến thể nghiên cứu. Đây không phải mô hình Bayesian hoặc khuyến cáo liều cá thể.',
    'KTC giới hạn tương đồng dùng Carkeet 2015 chính xác tham số cho cặp LoA; tính chính xác có điều kiện theo giả định hiệu số log độc lập và phân phối chuẩn.',
    'Đích 400–600 được diễn giải là đích phơi nhiễm với giả định MIC = 1 mg/L; không chứng minh hiệu quả lâm sàng ở bệnh nhân không có MRSA.'];
  if(!rows.length)warnings.unshift('Chưa nhập bệnh nhân thực tế; không có kết quả nghiên cứu để kết luận.');
  if(main.length&&main.length<97)warnings.push('Dưới 97 ca chính: nghiên cứu ở mức thăm dò, chưa chạy phân tích đa biến.');
  if(!settings.sourcesVerified)warnings.push('Chưa xác nhận đầy đủ quy ước gốc Llopis-Salvia / Goti và đính chính Goti 2019; phải khóa danh sách phương trình trước phân tích chính thức.');
  if(!settings.lockedAt)warnings.push('Kế hoạch phân tích chưa khóa; đây là kết quả xem trước.');
  if(counts.draft)warnings.push(counts.draft+' hồ sơ chưa được người thu thập xác nhận rà soát.');
  if(includeDemo)warnings.unshift('DỮ LIỆU GIẢ LẬP ĐỂ KIỂM TRA CHỨC NĂNG — KHÔNG PHẢI KẾT QUẢ NGHIÊN CỨU.');
  if(reps!==2000)warnings.push('Đang dùng '+reps+' lần bootstrap; kế hoạch nghiên cứu là 2.000 lần.');
  const knownBayes=main.filter(d=>d.bayesian.auc>0&&d.bayesian.software&&d.bayesian.version&&d.bayesian.model),bayesianComparison={n:knownBayes.length,available:knownBayes.length>0,method:'Đối chiếu AUC nhập từ phần mềm ngoài (không tính Bayesian tại đây)',rows:knownBayes.map(d=>({id:d.id,aucSs:d.pk.aucSs,bayesianAuc:d.bayesian.auc,pe:100*(d.bayesian.auc-d.pk.aucSs)/d.pk.aucSs,software:d.bayesian.software,version:d.bayesian.version,model:d.bayesian.model})),reason:knownBayes.length?'Các phần mềm / mô hình khác nhau cần mô tả riêng.':'Cần nhập AUC, tên phần mềm, phiên bản và mô hình từ một công cụ Bayesian được đối chiếu.'};
  const analysis={version:ENGINE_VERSION,generatedAt:new Date().toISOString(),isDemo:includeDemo,settings,records:rows,counts,flow:[{key:'screened',label:'Hồ sơ đã sàng lọc',n:rows.length},{key:'excluded',label:'Loại / chưa đủ điều kiện tính tham chiếu',n:excluded.length},{key:'main',label:'Quần thể phân tích chính',n:main.length},{key:'sensitivityOnly',label:'Chỉ thêm trong phân tích độ nhạy',n:onlySensitivity.length},{key:'sensitivity',label:'Quần thể độ nhạy mở rộng (gồm ca chính)',n:extended.length}],exclusions:[...primaryExclusions].map(([label,n])=>({label,n})),allExclusionReasons:[...allReasons].map(([label,n])=>({label,n,overlapping:true})),descriptive:descriptive(main),excludedDescriptive:descriptive(excluded),categories:categories(main),categoriesSs:categories(main,'aucSs'),categorical,models,comparisons:pairedComparisons(models),groupComparisons:groupComparisons(main),subgroups,sensitivity,missingness,regression:regression(main),multinomial:multinomial(main),bayesianComparison,warnings,readiness:{metadataReady,dataPresent:main.length>0,allReviewed:rows.length>0&&counts.draft===0,precisionTargetMet:main.length>=settings.targetN,methodsVerified:!!settings.sourcesVerified,reportStatus:'draft',reason:'Bản thảo tự động cần tác giả kiểm tra, hoàn thiện bàn luận, thông tin đạo đức và xác nhận trước nghiệm thu.'},reproducibility:{engineVersion:ENGINE_VERSION,seed,bootstrapReplicates:reps,confidenceLevel:.95,timeZone:'Asia/Ho_Chi_Minh (UTC+07:00)',referencePrimary:'aucSs',referenceSecondary:'aucTdm',loaConfidenceMethod:'Carkeet 2015 exact parametric, pair + individual',loaCoverage:.95,loaConfidence:.95,methodDeviation:null,numberMissingNotZero:true,sourceRecordIds:rows.map(d=>d.id)}};
  return {...analysis,...breakdowns(main),earlyExposure:earlyExposure(main),akiSummary:akiSummary(rows),selectionComparison:selectionComparison(main,rows.filter(d=>!d.eligibleMain)),screening:screeningSummary(rows,settings),sampleSizePlanning:pilotSampleSizePlanning(models,settings),sourceRuleSensitivity:[{model:'llopis',status:'not_estimable',reason:'Chưa xác minh đầy đủ loại cân nặng/CrCl từ toàn văn Llopis-Salvia 2006.'},{model:'goti',status:'not_estimable',reason:'Chưa xác minh đầy đủ quy tắc hiệp biến từ bài Goti 2018 và đính chính 2019.'}]};
}

function localISO(ms){return new Date(ms+7*HOUR).toISOString().slice(0,16);}
export function createDemoRecords(){
  const records=[];for(let i=0;i<24;i++){
    const rec=createEmptyRecord('AUC-DEMO-'+String(i+1).padStart(2,'0'));rec.isDemo=true;rec.status='reviewed';rec.reviewedBy='DEMO';
    const start=parseTime('2026-03-'+String(1+i).padStart(2,'0')+'T08:00'),weight=52+(i*7%39),age=31+(i*11%49),sex=i%3?'male':'female',interval=i%4===0?8:12,maintenance=i%3===0?750:1000;
    rec.patient={...rec.patient,age,sex,weightKg:weight,heightCm:155+(i*3%25),weightSource:'bed_scale',icuAdmission:localISO(start-12*HOUR),infection:i%2?'Viêm phổi':'Nhiễm khuẩn huyết',mrsa:i%5===0?'yes':'no',mic:i%5===0?1:'',ventilation:i%3?'yes':'no',vasopressors:i%4?'no':'yes',nephrotoxins:i%4?[]:['piperacillin-tazobactam']};
    for(const key of Object.keys(rec.eligibility))rec.eligibility[key]=['adultIcu','icuAtTdm','firstEpisode','intermittent'].includes(key)?'yes':'no';
    rec.regimen={maintenanceDoseMg:maintenance,intervalH:interval,loadingDocumented:'yes',historyComplete:'yes',historyCompleteThrough:localISO(start+48*HOUR)};
    const doseCount=Math.floor(48/interval)+1;
    for(let j=0;j<doseCount;j++)rec.doses.push({sequence:j+1,amountMg:j===0?weight*25:maintenance,start:localISO(start+j*interval*HOUR),end:localISO(start+(j*interval+2)*HOUR),timeSource:'actual',note:''});
    const daily=maintenance*24/interval,desiredAuc=[310,360,430,470,520,570,650,740][i%8],cl=daily/desiredAuc,vd=weight*(.55+.05*(i%7)),ke=cl/vd,parsed=rec.doses.map(d=>({...d,start:parseTime(d.start),end:parseTime(d.end)})),peakT=start+(2*interval+3)*HOUR,troughT=start+(3*interval-.5)*HOUR;
    rec.tdm={...rec.tdm,doseSequence:3,peakTime:localISO(peakT),peakMgL:Number(concentrationAt(peakT,parsed,ke,vd).toFixed(5)),troughTime:localISO(troughT),troughMgL:Number(concentrationAt(troughT,parsed,ke,vd).toFixed(5)),nextDoseStart:localISO(start+3*interval*HOUR),assay:'Giả lập — không phải xét nghiệm bệnh viện',lloq:.1,uloq:100};
    const scr=.65+(i%6)*.15;rec.creatinines=[{time:localISO(start-2*HOUR),value:scr,unit:'mg/dL'},{time:localISO(troughT-2*HOUR),value:scr+.02,unit:'mg/dL'}];
    rec.reviewedAt=localISO(start+50*HOUR);rec.notes='DỮ LIỆU GIẢ LẬP, CHỈ KIỂM TRA CHỨC NĂNG.';
    if(i===21)rec.creatinines[1].value=scr+.45;
    if(i===22){rec.creatinines=rec.creatinines.slice(0,1);}
    if(i===23){rec.tdm.troughMgL='';rec.status='draft';rec.reviewedBy='';}
    records.push(rec);
  }return records;
}

export const statUtils={mean,quantile,sd,describe,wilson,weightedKappa,wilcoxonSignedRank,mcnemarMidP,holm,kw,tP,chiP,regression,multinomial,modelMetrics};
