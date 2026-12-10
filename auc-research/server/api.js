import { DEFAULT_SETTINGS } from '../public/engine.js';

export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
export const RECORD_ID = /^AUC-[A-Za-z0-9-]{1,32}$/;
const MAX_BYTES = 8 * 1024 * 1024;
const FLAGS = new Set(['yes','no','unknown','']);
const forbiddenKeys = new Set(['__proto__', 'constructor', 'prototype']);
const numberFields = new Set(['age','weightKg','heightCm','mic','maintenanceDoseMg','intervalH','sequence','amountMg','value','doseSequence','peakMgL','troughMgL','lloq','uloq','hospitalAuc','bayesianAuc']);

function inspect(value, depth = 0, key = '') {
  if (depth > 8) throw new HttpError(400, 'Cấu trúc dữ liệu quá sâu.');
  if (typeof value === 'string' && value.length > 12000) throw new HttpError(400, 'Một trường văn bản vượt quá giới hạn.');
  if (typeof value === 'number' && !Number.isFinite(value)) throw new HttpError(400, 'Dữ liệu có số không hợp lệ.');
  if (numberFields.has(key) && value !== '' && value !== null && value !== undefined && (typeof value === 'boolean' || !Number.isFinite(Number(value)))) throw new HttpError(400, `Cần số hợp lệ ở ${key}.`);
  if (Array.isArray(value)) { if(value.length > 1000) throw new HttpError(400, 'Quá nhiều dòng trong một bảng.'); value.forEach(v => inspect(v, depth + 1)); }
  else if (value && typeof value === 'object') for (const [k,v] of Object.entries(value)) { if(forbiddenKeys.has(k)) throw new HttpError(400, 'Tên trường không hợp lệ.'); inspect(v, depth+1, k); }
}

export function validateRecord(record) {
  if (!record || Array.isArray(record) || typeof record !== 'object' || !RECORD_ID.test(record.id || '')) throw new HttpError(400, 'Mã ca phải có dạng AUC-001, tối đa 32 ký tự sau AUC-.');
  if (record.isDemo || record.id.startsWith('AUC-DEMO-')) throw new HttpError(400, 'Dữ liệu minh họa không được lưu vào nghiên cứu thật.');
  if (record.schemaVersion !== 1) throw new HttpError(400, 'Phiên bản biểu mẫu chưa được hỗ trợ.');
  for(const k of ['patient','eligibility','regimen','tdm']) if(!record[k] || typeof record[k] !== 'object' || Array.isArray(record[k])) throw new HttpError(400, `Thiếu phần ${k}.`);
  for(const k of ['doses','creatinines']) if(!Array.isArray(record[k]) || record[k].length > 500) throw new HttpError(400, `Bảng ${k} không hợp lệ hoặc có quá 500 dòng.`);
  for (const [k,v] of Object.entries(record.eligibility)) if (!FLAGS.has(v)) throw new HttpError(400, `Câu trả lời sàng lọc ${k} không hợp lệ.`);
  if (!['draft','reviewed','archived'].includes(record.status)) throw new HttpError(400, 'Trạng thái ca không hợp lệ.');
  if (record.status === 'reviewed' && !String(record.reviewedBy || '').trim()) throw new HttpError(400, 'Nhập mã người đối chiếu khi xác nhận đã rà soát.');
  if(record.patient.sex && !['male','female'].includes(record.patient.sex)) throw new HttpError(400, 'Giá trị giới tính không hợp lệ.');
  for (const row of record.creatinines) if (row.unit && !['mg/dL','umol/L'].includes(row.unit)) throw new HttpError(400, 'Đơn vị creatinin không hợp lệ.');
  for (const k of ['renalFollowup','quality']) if(record[k]!==undefined && (!record[k]||typeof record[k]!=='object'||Array.isArray(record[k]))) throw new HttpError(400, `Phần ${k} không hợp lệ.`);
  for (const v of [record.renalFollowup?.complete,record.quality?.discrepancyDetected,record.quality?.resolutionCompleted]) if(v!==undefined&&!FLAGS.has(v)) throw new HttpError(400,'Trạng thái theo dõi hoặc đối chiếu độc lập không hợp lệ.');
  validateSharedResearch(record.sharedResearch);
  inspect(record);
  if (JSON.stringify(record).length > 350000) throw new HttpError(413, 'Phiếu vượt kích thước cho phép.');
  return structuredClone(record);
}

const METHOD_KEYS = ['studyStart','studyEnd','models','bootstrapReplicates','seed','protocolVersion','analysisVersion','targetN','pilotRecordIds','pilotDeclaredAt','pilotSelectionReason','pilotPower'];
const DATA_SETTING_KEYS=['screeningTotalIcuVancomycin','screeningWithTdmPair','screeningSource','screeningVerifiedBy','screeningDate','auditSelection','auditSelectionHistory'];
export function validateSettings(settings, previous) {
  if(!settings || typeof settings !== 'object' || Array.isArray(settings)) throw new HttpError(400, 'Cấu hình không hợp lệ.');
  inspect(settings);
  validateBayesianLock(settings.bayesianPlan,previous?.bayesianPlan);
  if(settings.bootstrapReplicates !== undefined && (!Number.isInteger(Number(settings.bootstrapReplicates)) || +settings.bootstrapReplicates < 200 || +settings.bootstrapReplicates > 10000)) throw new HttpError(400, 'Số lần bootstrap phải từ 200 đến 10.000.');
  if(settings.targetN !== undefined && (!Number.isInteger(Number(settings.targetN)) || +settings.targetN < 1 || +settings.targetN > 100000)) throw new HttpError(400, 'Cỡ mẫu mục tiêu không hợp lệ.');
  if(settings.pilotPower !== undefined && (!(Number(settings.pilotPower)>0&&Number(settings.pilotPower)<1)))throw new HttpError(400,'Lực thống kê thí điểm phải nằm giữa 0 và 1.');
  if(settings.pilotRecordIds && String(settings.pilotRecordIds).split(/[\s,;]+/).filter(Boolean).some(id=>!RECORD_ID.test(id)))throw new HttpError(400,'Danh sách thí điểm cần các mã ca AUC-, cách nhau bằng dấu phẩy hoặc xuống dòng.');
  if(previous?.lockedAt) {
    const changed = METHOD_KEYS.some(k => JSON.stringify(previous[k]) !== JSON.stringify(settings[k]));
    if((changed || !settings.lockedAt) && (settings.protocolVersion === previous.protocolVersion || !String(settings.amendmentReason || settings.changeReason || '').trim())) throw new HttpError(409, 'Kế hoạch đã khóa. Cần phiên bản mới và lý do sửa đổi để thay đổi phương pháp.');
  }
  if(previous?.dataLockedAt && !settings.dataLockedAt && !String(settings.amendmentReason || settings.changeReason || '').trim()) throw new HttpError(409, 'Cần ghi lý do mở lại bộ dữ liệu đã khóa.');
  if(previous?.dataLockedAt && settings.dataLockedAt && DATA_SETTING_KEYS.some(k=>JSON.stringify(previous[k])!==JSON.stringify(settings[k]))) throw new HttpError(409,'Mẫu số sàng lọc và danh sách đối chiếu thuộc bộ dữ liệu đã khóa. Cần mở khóa có lý do trước khi sửa.');
  for (const k of ['screeningTotalIcuVancomycin','screeningWithTdmPair']) if(settings[k]!==undefined&&settings[k]!==''&&settings[k]!==null&&(!Number.isInteger(Number(settings[k]))||Number(settings[k])<0)) throw new HttpError(400,'Mẫu số sàng lọc phải là số nguyên không âm hoặc để trống.');
  const total=settings.screeningTotalIcuVancomycin,pair=settings.screeningWithTdmPair;
  if(total!==undefined&&total!==''&&total!==null&&pair!==undefined&&pair!==''&&pair!==null&&Number(pair)>Number(total)) throw new HttpError(400,'Số có cặp TDM không thể lớn hơn tổng số bệnh nhân dùng vancomycin.');
  for(const k of ['defaultLloq','defaultUloq'])if(settings[k]!==undefined&&settings[k]!==''&&settings[k]!==null&&(!Number.isFinite(Number(settings[k]))||Number(settings[k])<0))throw new HttpError(400,'Giới hạn định lượng phải không âm hoặc để trống.');
  if(settings.auditSelection){const a=settings.auditSelection;if(!Array.isArray(a.ids)||!Array.isArray(a.universeIds)||a.ids.some(id=>!RECORD_ID.test(id)||!a.universeIds.includes(id))||new Set(a.ids).size!==a.ids.length||new Set(a.universeIds).size!==a.universeIds.length)throw new HttpError(400,'Danh sách đối chiếu ngẫu nhiên không hợp lệ.');}
  if(settings.models !== undefined && (!Array.isArray(settings.models)||settings.models.length===0||settings.models.some(m=>!['rodvold','llopis','goti'].includes(m)))) throw new HttpError(400,'Danh sách phương trình không hợp lệ.');
  if(settings.sourcesVerified !== undefined && typeof settings.sourcesVerified !== 'boolean') throw new HttpError(400,'Trạng thái xác minh nguồn cần là đúng hoặc sai.');
  return {...DEFAULT_SETTINGS, ...structuredClone(settings)};
}

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
}

async function body(request) {
  if(!request.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(415, 'Yêu cầu cần có nội dung JSON.');
  if(+(request.headers.get('content-length') || 0) > MAX_BYTES) throw new HttpError(413, 'Tệp quá lớn.');
  const reader=request.body?.getReader(); if(!reader) throw new HttpError(400,'Thiếu nội dung yêu cầu.');
  const chunks=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_BYTES){await reader.cancel();throw new HttpError(413,'Tệp quá lớn.');}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  try{return JSON.parse(new TextDecoder().decode(bytes));}catch{throw new HttpError(400,'JSON không hợp lệ.');}
}

function revision(value) { if(!Number.isInteger(value) || value < 0) throw new HttpError(400, 'Thiếu số phiên bản lưu hợp lệ.'); return value; }

export async function handleApi(request, store, actor) {
  try {
    if(!actor) throw new HttpError(401, 'Cần đăng nhập để mở dữ liệu nghiên cứu.');
    const url = new URL(request.url), path=url.pathname;
    if(request.method !== 'GET') {
      const origin = request.headers.get('Origin');
      if(origin !== url.origin) throw new HttpError(403, 'Yêu cầu ghi phải xuất phát từ biểu mẫu này.');
    }
    if(request.method === 'GET' && (path === '/api/state' || path === '/api/backup')) {
      const state=await store.state(actor);
      state.settings = {...DEFAULT_SETTINGS,...state.settings};
      if(path==='/api/backup') return json({schemaVersion:1,exportedAt:new Date().toISOString(),...state},200,{'Content-Disposition':'attachment; filename="vancomycin-auc-backup.json"'});
      return json(state);
    }
    if(request.method === 'PUT' && path === '/api/settings') {
      const b=await body(request), old=await store.state(actor);
      const settings=validateSettings(b.settings,old.settings);
      return json(await store.saveSettings(actor,settings,revision(b.expectedRevision)));
    }
    if(request.method === 'PUT' && path.startsWith('/api/records/')) {
      if((await store.state(actor)).settings?.dataLockedAt) throw new HttpError(409,'Bộ dữ liệu đã khóa. Ghi lý do và mở khóa trong cấu hình trước khi sửa hồ sơ.');
      const id=decodeURIComponent(path.slice('/api/records/'.length)), b=await body(request),record=validateRecord(b.record);
      if(id !== record.id) throw new HttpError(400, 'Mã ca không khớp địa chỉ lưu.');
      return json(await store.saveRecord(actor,record,revision(b.expectedRevision)));
    }
    if(request.method === 'POST' && path === '/api/import') {
      if((await store.state(actor)).settings?.dataLockedAt) throw new HttpError(409,'Bộ dữ liệu đã khóa. Mở khóa có lý do trước khi nhập thêm.');
      const b=await body(request);
      if(b.mode !== 'merge' || !Array.isArray(b.records) || b.records.length>1000) throw new HttpError(400, 'Chỉ hỗ trợ nhập gộp tối đa 1.000 ca mỗi lượt.');
      const records=b.records.map(validateRecord), ids=new Set();
      for(const r of records){if(ids.has(r.id))throw new HttpError(400,'Tệp có mã ca trùng: '+r.id);ids.add(r.id);}
      return json(await store.importRecords(actor,records));
    }
    throw new HttpError(404, 'Không tìm thấy chức năng.');
  } catch(error) {
    return json({error:error.status?error.message:'Chưa hoàn tất yêu cầu lưu. Dữ liệu trên máy vẫn được giữ để thử lại.'},error.status || 500);
  }
}


function validateSharedResearch(s){
 if(s===undefined)return;
 if(!s||typeof s!=='object'||Array.isArray(s))throw new HttpError(400,'Dữ liệu nghiên cứu chung không hợp lệ.');
 if(s.patientCode!==undefined&&s.patientCode!==''&&(typeof s.patientCode!=='string'||!/^[A-Za-z0-9][A-Za-z0-9-]{0,47}$/.test(s.patientCode)))throw new HttpError(400,'Mã người bệnh dùng chung chỉ gồm chữ, số và gạch ngang, tối đa 48 ký tự.');
 if(s.sourceEpisodeId!==undefined&&s.sourceEpisodeId!==''&&(typeof s.sourceEpisodeId!=='string'||!/^[A-Za-z0-9][A-Za-z0-9-]{0,47}$/.test(s.sourceEpisodeId)))throw new HttpError(400,'Mã đợt nguồn phải là mã giả danh chữ/số/gạch ngang.');
 if(s.aucScope!==undefined&&!['','candidate','bayesian_only','pending'].includes(s.aucScope))throw new HttpError(400,'Phân luồng AUC không hợp lệ.');
 if(s.otherAdministration!==undefined&&!['','continuous','other'].includes(s.otherAdministration))throw new HttpError(400,'Kiểu truyền bổ sung không hợp lệ.');
 for(const k of ['bayesianUse','rrtDuringEpisode','ecmoDuringEpisode','rrtAtStart','ecmoAtStart','episodeStartReviewed','shiftedDates','firstPairReviewed'])if(s[k]!==undefined&&!FLAGS.has(s[k]))throw new HttpError(400,'Cờ nghiên cứu chung không hợp lệ: '+k);
 for(const k of ['peakMeta','troughMeta','baeReview']){
  if(s[k]!==undefined&&(!s[k]||typeof s[k]!=='object'||Array.isArray(s[k])))throw new HttpError(400,'Thông tin bổ sung '+k+' không hợp lệ.');
 }
 if(s.baeReview){for(const k of ['drugFree','constantPk'])if(s.baeReview[k]!==undefined&&!FLAGS.has(s.baeReview[k]))throw new HttpError(400,'Xác nhận mô hình không hợp lệ.');}
 for(const m of [s.peakMeta,s.troughMeta,...(Array.isArray(s.concentrations)?s.concentrations:[])].filter(Boolean)){
   if(m.resultStatus!==undefined&&!['','final','corrected','cancelled','unknown'].includes(m.resultStatus))throw new HttpError(400,'Trạng thái kết quả không hợp lệ.');
   if(m.timingQuality!==undefined&&!['','actual','estimated','unknown'].includes(m.timingQuality))throw new HttpError(400,'Chất lượng giờ lấy mẫu không hợp lệ.');
   if(m.qualifier!==undefined&&!['','quantified','below_lloq','above_uloq','unknown'].includes(m.qualifier))throw new HttpError(400,'Trạng thái định lượng không hợp lệ.');
 }
 for(const k of ['concentrations','rrtEvents','ecmoEvents','covariates','omittedDoses','wardEvents','unknownDoseEvents','otherObservations']){
  if(s[k]===undefined)continue;
  if(!Array.isArray(s[k])||s[k].length>500||s[k].some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw new HttpError(400,'Bảng bổ sung '+k+' không hợp lệ hoặc quá 500 dòng.');
  for(const row of s[k]){
   for(const key of ['valueMgL','lloq','uloq','bloodFlowMlMin','dialysateMlH','replacementMlH','netUltrafiltrationMlH','effluentMlH','flowLMin','replacementPreMlH','replacementPostMlH','deliveredEffluentMl','filterSurfaceM2','downtimeBeforeMin','weightKg','albuminGL','urineMl24h','fluidBalanceMl24h']){
    const v=row[key];if(v===undefined||v===null||v==='')continue;
    if(typeof v==='boolean'||String(v).trim()===''||!Number.isFinite(Number(v))||(key!=='fluidBalanceMl24h'&&Number(v)<0))throw new HttpError(400,'Giá trị bổ sung không hợp lệ: '+key);
   }
   for(const flag of ['ongoing','ventilation','vasopressors','filterChangeAtStart','circuitChangeAtStart','oxygenatorChangeAtStart'])if(row[flag]!==undefined&&!FLAGS.has(row[flag]))throw new HttpError(400,'Cờ theo dõi không hợp lệ: '+flag);
   if(row.qualifier!==undefined&&!['','quantified','below_lloq','above_uloq','unknown'].includes(row.qualifier))throw new HttpError(400,'Trạng thái mẫu nồng độ không hợp lệ.');
   if(row.type!==undefined&&!['','peak','trough','random','steady','unknown'].includes(row.type))throw new HttpError(400,'Loại mẫu nồng độ không hợp lệ.');
  }
 }
}

function validateBayesianLock(next,previous){
 if(previous&&JSON.stringify(next)!==JSON.stringify(previous))throw new HttpError(409,'Kế hoạch Bayesian đã khóa. Giữ nguyên để không chọn mô hình sau khi mở tập kiểm định; sửa đổi cần phiên bản nghiên cứu mới.');
 if(next===undefined)return;
 if(!next||typeof next!=='object'||next.version!=='bae-preview-1'||next.modelId!=='bae2019_table2_nonrrt_reconstruction_v0.1'||next.windowStart!=='2024-12-01T00:00:00+07:00'||next.cutoff!=='2025-12-01T00:00:00+07:00'||next.windowEnd!=='2026-12-01T00:00:00+07:00'||next.bootstrap!==2000||!Number.isFinite(Date.parse(next.lockedAt))||next.declaredBeforeTest!==true||typeof next.investigator!=='string'||!next.investigator.trim()||typeof next.approvalRef!=='string'||!next.approvalRef.trim()||typeof next.auditRef!=='string'||next.auditRef.trim().length<5)throw new HttpError(400,'Kế hoạch Bayesian chưa đủ xác nhận và tham chiếu nguồn.');
}
