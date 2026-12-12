import {createDemoRecords,derivePatient,modelMetrics,wilson,parseTime} from './engine.js';
import {aucScreeningRecords,markAucDuplicate,duplicateAucPatients} from './shared-research.js';
import {BAE_ID,SPLIT,validBayesianPlan,tasksForRecord,summarizePredictions,createBayesianDemoRecords,populationScope} from './bayesian-validation.js';
import {MODEL_NAMES} from './candidate-models.js';
import {escapeHtml as esc} from './reports.js';
const code=r=>String(r.sharedResearch?.patientCode||'').trim().toUpperCase();
export const prospective=r=>r.sharedResearch?.collectionMode==='prospective';
const active=(r,demo)=>r&&r.status!=='archived'&&(!!r.isDemo||/^AUC-DEMO(?:-|$)/i.test(r.id))===demo;
const unique=x=>new Set(x.filter(Boolean));
export function prospectiveAnalysis(records,settings={},demo=false){
 const all=records.filter(r=>active(r,demo)),current=all.filter(prospective),past=all.filter(r=>!prospective(r));
 const previous=unique(past.map(code));
 const conflicts=duplicateAucPatients(all,true);
 const predictions=[],auc=[],flow=[];
 const plan=settings.bayesianPlan,locked=parseTime(plan?.lockedAt),closed=parseTime(settings.dataLockedAt);
 const open=demo||!!(validBayesianPlan(plan)&&closed!==null&&locked<closed);
 const modelId=demo?BAE_ID:open?plan.modelId:null;
 const eligibleAuc=new Set(aucScreeningRecords(current,true));
 for(const r of current){
  const s=r.sharedResearch,at=parseTime(s.prospectiveAt),row={id:r.id,revision:r.revision||0,auc:'Ngoài sổ',bayesian:'Không chọn',registeredAt:s.prospectiveAt||''};
  if(eligibleAuc.has(r)){
   const d=markAucDuplicate(derivePatient(r,settings),conflicts);
   auc.push(d);
   row.auc=d.eligibleMain?'Đủ tiêu chí chính':d.eligibleSensitivity?'Chỉ độ nhạy':d.exclusionReasons[0]||'Cần đối chiếu';
  }else if(s.aucScope==='pending')row.auc='Chờ phân luồng';
  if(s.bayesianUse==='yes'){
   const times=(r.doses||[]).map(d=>parseTime(d.start)).filter(Number.isFinite);
   const origin=times.length?Math.min(...times):null;
   const scope=populationScope(r);
   if(!code(r)||s.episodeStartReviewed!=='yes'||s.shiftedDates!=='no'||origin===null||origin<parseTime(SPLIT.end)||
      (s.sourceTherapyStart&&parseTime(s.sourceTherapyStart)!==origin)||at===null||at<parseTime(SPLIT.end))row.bayesian='Đối chiếu mã, ngày tuyển và liều đầu';
   else if(previous.has(code(r)))row.bayesian='Trùng người bệnh trong sổ hồi cứu';
   else if(!['icu','non_icu'].includes(scope))row.bayesian='Ngoài phạm vi hoặc chưa xác nhận ICU, RRT, ECMO';
   else if(!open)row.bayesian='Đang che hiệu năng';
   else if(!demo&&(locked>=at||at>=closed||origin>=closed))row.bayesian='Thời điểm tuyển ngoài khoảng khóa';
   else {
    const output=tasksForRecord(r,'prospective_test',{modelIds:[modelId],registeredAt:at,closedAt:demo?Infinity:closed});
    predictions.push(...output.rows);
    row.bayesian=output.failures[0]||('Đã đối chiếu '+unique(output.rows.map(x=>x.targetId)).size+' mẫu đích');
   }
  }
  if(eligibleAuc.has(r)||s.bayesianUse==='yes'||s.aucScope==='pending')flow.push(row);
 }
 const main=auc.filter(d=>d.eligibleMain),n=main.length,target=main.filter(d=>d.categoryTdm==='target').length;
 const bootstrap=demo?200:2000;
 return {version:1,period:'prospective',start:SPLIT.end,generatedAt:new Date().toISOString(),isDemo:demo,flow,
   auc:{screened:auc.length,n,target,percent:n?100*target/n:null,ci:wilson(target,n),records:auc,
     models:(settings.models||['rodvold','llopis','goti']).map(id=>modelMetrics(main,id,{bootstrap,seed:settings.seed||2027}))},
   bayesian:{selected:current.filter(r=>r.sharedResearch.bayesianUse==='yes').length,open,modelId,lockedAt:plan?.lockedAt||null,
     dataLockedAt:settings.dataLockedAt||null,conditional:true,predictions,
     groups:open?['prior','first_trough','all_available','paired_trough','peak_trough'].map(scenario=>({scenario,...summarizePredictions(predictions.filter(p=>p.scenario===scenario),bootstrap)})):[]}};
}

// The first synthetic episode demonstrates all three inclusion paths.
export function combinedDemo(stopRows){
 const [screen,...rest]=stopRows,r=prospectiveDemo(),v=screen.earlyStop.values;
 r.id=screen.id;r.earlyStop=screen.earlyStop;
 Object.assign(v,{A02:String(r.patient.age),A03:'1',A04:String(r.patient.weightKg),A06:r.patient.icuAdmission});
 // ICU admission is 12 h before the first infusion.
 v.A05='2026-12-31T18:00';
 delete v.H08;
 return [r,...rest];
}
export function prospectiveDemo(){
 const r=createDemoRecords()[2],s=createBayesianDemoRecords()[0].sharedResearch;
 const t=h=>new Date(parseTime(r.doses[0].start)+h*3600000).toISOString();
 r.id='AUC-DEMO-PROS-01';
 r.sharedResearch={...s,patientCode:'DEMO-PROS-01',aucScope:'candidate',bayesianUse:'yes',collectionMode:'prospective',prospectiveAt:t(0)};
 const x=r.sharedResearch;
 Object.assign(x.baeReview,{weightTime:t(-2),baselineAvailableTime:t(-1),initialAvailableTime:t(-1),heightTime:t(-2),heightAvailableTime:t(-1)});
 x.peakMeta.availableTime=t(28);x.troughMeta.availableTime=t(37);
 x.concentrations=[{...x.concentrations[0],sampleId:'P-TARGET',time:t(47.5),availableTime:t(48),valueMgL:14}];
 Object.assign(r.creatinines[0],{availableTime:t(-1),timingQuality:'actual'});
 const shifted=JSON.parse(JSON.stringify(r).replaceAll('2026-03-03','2027-01-01').replaceAll('2026-03-04','2027-01-02').replaceAll('2026-03-05','2027-01-03').replaceAll('2026-03-02','2026-12-31'));
 return shifted;
}
const fmt=x=>Number.isFinite(x)?x.toLocaleString('vi-VN',{maximumFractionDigits:1}):'—';
const interval=ci=>ci?.every(Number.isFinite)?ci.map(fmt).join(' – '):'—';
export function prospectiveView(a,heading,error){
 const h=heading('AUC và Bayesian tiến cứu','Các đợt được đánh dấu tiến cứu từ ngày 01/12/2026, tách khỏi phân tích và bản thảo hồi cứu.',
 '<button class="btn" data-action="refresh-results">Tính lại</button><button class="btn primary" data-action="prospective-new">Tạo đợt tiến cứu</button>');
 if(!a)return h+(error?'<p role="alert">'+esc(error)+'</p>':'<p>Đang tổng hợp hồ sơ đã lưu…</p>');
 const u=a.auc,b=a.bayesian;
 return h+`<div class="stop-stats">${[['Sàng lọc AUC',u.screened],['Đủ tiêu chí AUC',u.n],['Chọn Bayesian',b.selected],['Mẫu dự đoán sau cập nhật',b.open?b.groups[2].n:'Đang che']].map(([l,n])=>`<div class="card"><span>${l}</span><strong>${n}</strong></div>`).join('')}</div>
 <section class="card spaced"><h2>AUC ICU · tiến cứu</h2><p>${u.n?`${u.target} / ${u.n} ca đạt 400–600 mg·h/L (${fmt(u.percent)}%, KTC 95% Wilson ${interval(u.ci)}%).`:'Chưa có ca đủ điều kiện tính tỷ lệ đạt đích.'}</p>
 <p class="table-note">AUC₂₄,TDM là chỉ số phơi nhiễm. Đích của hướng dẫn áp dụng cho MRSA nặng khi giả định MIC 1 mg/L. Đối chiếu các phương trình CL với AUC₂₄,ss cá thể.</p>
 <div class="table-wrap"><table><thead><tr><th>Phương trình</th><th>Ca</th><th>MDAPE (%)</th><th>F30 (%)</th></tr></thead><tbody>${u.models.map(m=>`<tr><td>${esc(m.name)}</td><td>${m.n}</td><td>${fmt(m.mdape)}</td><td>${fmt(m.f30)}</td></tr>`).join('')}</tbody></table></div></section>
 <section class="card spaced"><h2>Bayesian · kiểm định tiến cứu</h2>
 <p>${b.open?esc(MODEL_NAMES[b.modelId]):'Chưa mở hiệu năng. Cần khóa prior trước thời điểm tuyển và khóa bộ dữ liệu trước khi đánh giá.'}</p>
 ${b.open?`<div class="table-wrap"><table><thead><tr><th>Kịch bản</th><th>Người bệnh</th><th>Dự đoán</th><th>Median APE (%)</th><th>KTC 95%</th></tr></thead><tbody>${b.groups.map((g,i)=>`<tr><td>${['Tiên nghiệm','Đáy đầu','Tất cả mẫu đã có','Đáy trong cặp','Đỉnh và đáy'][i]}</td><td>${g.patients}</td><td>${g.n}</td><td>${fmt(g.medianAPE)}</td><td>${interval(g.ci?.medianAPE)}</td></tr>`).join('')}</tbody></table></div>`:''}
 <p class="table-note">Loại trùng người bệnh với sổ hồi cứu. Chỉ giữ mẫu đích lấy sau khi tuyển. Phép tính dùng lịch truyền thực tế đến lúc lấy mẫu, đánh giá dự đoán có điều kiện. Chưa kiểm định kê liều tại giường.</p></section>
 <section class="card spaced"><div class="card-header"><div><h2>Đối chiếu từng đợt</h2><p>Kiểm tra ngày tuyển theo hồ sơ nguồn. Chọn riêng từng nghiên cứu trong Đợt điều trị.</p></div><button class="btn" data-action="prospective-export">Xuất kết quả JSON</button></div>
 <div class="table-wrap"><table><thead><tr><th>Mã đợt</th><th>AUC</th><th>Bayesian</th></tr></thead><tbody>${a.flow.map(x=>`<tr><td><button class="muted-link" data-open="${esc(x.id)}">${esc(x.id)}</button></td><td>${esc(x.auc)}</td><td>${esc(x.bayesian)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
