import {aucScreeningRecords,duplicateAucPatients,markAucDuplicate} from './shared-research.js';
import { createEmptyRecord, derivePatient, analyzeStudy, DEFAULT_SETTINGS } from './engine.js';
import { buildManuscriptBlocks } from './manuscript-content.js';
import { chartSvg } from './manuscript-charts.js';

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const esc = escapeHtml;
const finite = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
const fmt = (value,digits=1) => finite(value) ? Number(value).toLocaleString('vi-VN',{maximumFractionDigits:digits,minimumFractionDigits:digits}) : 'Chưa có';
const ciText = (value,digits=1) => Array.isArray(value) && value.every(finite) ? `${fmt(value[0],digits)}; ${fmt(value[1],digits)}` : 'Chưa ước tính';
const pText = value => !finite(value)?'Chưa tính':Number(value)<.001?'<0,001':fmt(value,3);
const labelCategory={under:'Dưới đích',target:'Đạt đích',over:'Vượt đích'};
const numericKeys = new Set(['age','weightKg','heightCm','mic','maintenanceDoseMg','intervalH','sequence','amountMg','value','doseSequence','peakMgL','troughMgL','lloq','uloq','hospitalAuc','bayesianAuc']);
const PATIENT_COLUMNS = ['id','status','patient.age','patient.sex','patient.weightKg','patient.heightCm','patient.weightSource','patient.icuAdmission','patient.infection','patient.microbiology','patient.micMethod','patient.mrsa','patient.mic','patient.ventilation','patient.vasopressors','patient.nephrotoxins','eligibility.adultIcu','eligibility.icuAtTdm','eligibility.firstEpisode','eligibility.intermittent','eligibility.priorVancomycin7d','eligibility.dialysis','eligibility.crrt','eligibility.ecmo','eligibility.plasmaExchange','eligibility.pregnant','eligibility.majorBurn','eligibility.majorAmputation','eligibility.doseChangedBeforeTdm','eligibility.missedOrDelayed','regimen.maintenanceDoseMg','regimen.intervalH','regimen.loadingDocumented','regimen.historyComplete','regimen.historyCompleteThrough','tdm.doseSequence','tdm.peakTime','tdm.peakMgL','tdm.troughTime','tdm.troughMgL','tdm.nextDoseStart','tdm.assay','tdm.lloq','tdm.uloq','tdm.hospitalAuc','tdm.bayesianAuc','tdm.bayesianSoftware','tdm.bayesianVersion','tdm.bayesianModel','renalFollowup.creatinineAssay','renalFollowup.treatmentEnd','renalFollowup.observedThrough','renalFollowup.complete','quality.collector','quality.independentReviewer','quality.independentReviewedAt','quality.discrepancyDetected','quality.discrepancyFields','quality.discrepancyResolution','quality.resolutionCompleted','notes','reviewedBy','reviewedAt'];
const DOSE_COLUMNS=['id','sequence','amountMg','start','end','timeSource','note'];
const RENAL_COLUMNS=['id','time','value','unit','assay'];
const LABELS={id:'Mã nghiên cứu đã mã hóa',status:'draft / reviewed / archived','patient.age':'Tuổi (năm)','patient.sex':'Giới: male / female','patient.weightKg':'Cân nặng thực tế (kg)','patient.heightCm':'Chiều cao (cm), có thể thiếu','patient.weightSource':'Cách xác định cân nặng','patient.icuAdmission':'Thời điểm vào ICU','patient.infection':'Vị trí nhiễm khuẩn','patient.mrsa':'MRSA: yes / no / unknown','patient.mic':'MIC (mg/L)','patient.ventilation':'Thở máy: yes / no / unknown','patient.vasopressors':'Vận mạch: yes / no / unknown','patient.nephrotoxins':'Thuốc độc thận, cách nhau bằng |','regimen.maintenanceDoseMg':'Liều duy trì (mg/lần)','regimen.intervalH':'Khoảng cách liều theo y lệnh (giờ)','regimen.loadingDocumented':'Có ghi liều nạp: yes / no / unknown','regimen.historyComplete':'Lịch sử đưa thuốc đầy đủ: yes / no / unknown','regimen.historyCompleteThrough':'Đã xác minh đầy đủ lịch sử đến thời điểm này','tdm.doseSequence':'Cặp TDM sau liều thứ mấy','tdm.peakTime':'Thời điểm lấy đỉnh thực tế','tdm.peakMgL':'Nồng độ đỉnh (mg/L)','tdm.troughTime':'Thời điểm lấy đáy thực tế','tdm.troughMgL':'Nồng độ đáy (mg/L)','tdm.nextDoseStart':'Bắt đầu truyền liều sau mẫu đáy','tdm.assay':'Phương pháp định lượng vancomycin','tdm.lloq':'Giới hạn định lượng dưới (mg/L)','tdm.uloq':'Giới hạn định lượng trên (mg/L)','tdm.hospitalAuc':'AUC trên phiếu bệnh viện (mg·h/L)','tdm.bayesianAuc':'AUC do phần mềm ngoài tính, tùy chọn','tdm.bayesianSoftware':'Tên phần mềm Bayesian đối chiếu','tdm.bayesianVersion':'Phiên bản phần mềm ngoài','tdm.bayesianModel':'Mô hình phần mềm ngoài sử dụng','notes':'Ghi chú không chứa thông tin nhận diện','reviewedBy':'Mã người đối chiếu hồ sơ','reviewedAt':'Thời điểm đối chiếu','sequence':'Thứ tự liều, 1,2,3…','amountMg':'Liều thực truyền (mg)','start':'Bắt đầu truyền thực tế','end':'Kết thúc truyền thực tế','timeSource':'actual / estimated','note':'Ghi chú truyền','time':'Thời điểm lấy máu creatinin','value':'Creatinin, đơn vị ở cột unit','unit':'mg/dL hoặc umol/L'};
const EXCLUSION_LABELS={adultIcu:'Người lớn ICU khi bắt đầu',icuAtTdm:'Còn ở ICU tại TDM',firstEpisode:'Đợt đầu đủ điều kiện của bệnh nhân',intermittent:'Truyền tĩnh mạch ngắt quãng',priorVancomycin7d:'Đã dùng vancomycin IV trong 7 ngày trước',dialysis:'Lọc máu trong cửa sổ loại trừ',crrt:'CRRT trong cửa sổ loại trừ',ecmo:'ECMO trong cửa sổ loại trừ',plasmaExchange:'Thay huyết tương trong cửa sổ loại trừ',pregnant:'Có thai',majorBurn:'Bỏng ≥20% diện tích cơ thể',majorAmputation:'Cắt cụt chi lớn',doseChangedBeforeTdm:'Đổi liều duy trì trước TDM',missedOrDelayed:'Bỏ liều hoặc chậm >2 giờ'};
Object.assign(LABELS,{'patient.microbiology':'Kết quả vi sinh, không chứa thông tin định danh','patient.micMethod':'Phương pháp xác định MIC','assay':'Phương pháp xét nghiệm creatinin của mẫu','renalFollowup.creatinineAssay':'Phương pháp creatinin chung cho đợt','renalFollowup.treatmentEnd':'Thời điểm kết thúc vancomycin','renalFollowup.observedThrough':'Đã đối chiếu creatinin đến thời điểm','renalFollowup.complete':'Đã xác nhận đầy đủ xét nghiệm trong thời gian theo dõi: yes / no / unknown','quality.collector':'Mã người thu thập','quality.independentReviewer':'Mã người kiểm tra độc lập','quality.independentReviewedAt':'Ngày giờ kiểm tra độc lập','quality.discrepancyDetected':'Có sai khác: yes / no / unknown','quality.discrepancyFields':'Tên biến có sai khác','quality.discrepancyResolution':'Cách đối chiếu và giải quyết sai khác','quality.resolutionCompleted':'Đã giải quyết sai khác: yes / no / unknown'});
for(const [key,value] of Object.entries(EXCLUSION_LABELS))LABELS['eligibility.'+key]=value+'; yes / no / unknown';

function getPath(object,path){return path.split('.').reduce((v,k)=>v?.[k],object);}
function setPath(object,path,value){const parts=path.split('.');if(parts.some(p=>['__proto__','constructor','prototype'].includes(p)))throw new Error('Tên cột không hợp lệ.');let target=object;for(const p of parts.slice(0,-1))target=target[p] ||= {};target[parts.at(-1)]=value;}
function csvCell(value){if(value===undefined||value===null)return '';if(Array.isArray(value))value=value.join('|');let text=String(value);if(typeof value==='string'&&/^[\s]*[=+\-@]/.test(text))text="'"+text;return /[",\r\n]/.test(text)?'"'+text.replaceAll('"','""')+'"':text;}
export function toCsv(headers,rows){return '\uFEFF'+[headers.map(csvCell).join(','),...rows.map(row=>headers.map(h=>csvCell(row[h])).join(','))].join('\r\n')+'\r\n';}
export function parseCsv(text){
  text=String(text).replace(/^\uFEFF/,'');const first=text.split(/\r?\n/)[0],delimiter=first.includes(';')&&!first.includes(',')?';':first.includes('\t')&&!first.includes(',')?'\t':',';
  const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"'){if(cell)throw new Error('CSV có dấu ngoặc kép sai vị trí.');quoted=true;}else if(c===delimiter){row.push(cell);cell='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}else cell+=c;}
  if(quoted)throw new Error('CSV thiếu dấu đóng ngoặc kép.');if(cell||row.length){row.push(cell);if(row.some(x=>x.trim()))rows.push(row);}
  if(!rows.length)return [];const headers=rows.shift().map(h=>h.trim());if(new Set(headers).size!==headers.length)throw new Error('CSV có cột trùng tên.');
  return rows.map((values,index)=>{if(values.length!==headers.length)throw new Error(`Dòng ${index+2} có ${values.length} ô, cần ${headers.length} ô.`);return Object.fromEntries(headers.map((h,i)=>[h,values[i].trim()]));});
}

export async function importCsvBundle(files,existingRecords=[]){
  const records=[],errors=[],warnings=[],byId=new Map();
  const all=Array.from(files), texts=await Promise.all(all.map(async f=>({name:f.name.toLowerCase(),text:await f.text()})));
  const find=name=>texts.find(f=>f.name===name || f.name.endsWith('-'+name));
  const patientFile=find('patients.csv');
  if(!patientFile)return {records,errors:['Cần tệp patients.csv trong bộ nhập.'],warnings};
  const read=(file)=>{try{return file?parseCsv(file.text):[];}catch(e){errors.push(`${file?.name}: ${e.message}`);return [];}};
  for(const [i,row] of read(patientFile).entries()){
    if(!/^AUC-[A-Za-z0-9-]{1,32}$/.test(row.id||'')){errors.push(`patients.csv dòng ${i+2}: mã ca không hợp lệ.`);continue;}
    if(byId.has(row.id)){errors.push(`patients.csv: mã trùng ${row.id}.`);continue;}
    if(row.id.startsWith('AUC-DEMO-')){errors.push('Không nhập mã minh họa vào dữ liệu thật.');continue;}
    const unknown=Object.keys(row).filter(k=>!PATIENT_COLUMNS.includes(k));if(unknown.length){errors.push('Cột chưa hỗ trợ trong patients.csv: '+unknown.join(', '));continue;}
    const r=createEmptyRecord(row.id);r.doses=[];r.creatinines=[];
    for(const [key,raw]of Object.entries(row)){if(key==='id')continue;let value=raw;if(key==='status'&&!raw)value='draft';if(key==='patient.nephrotoxins')value=raw?raw.split('|').map(v=>v.trim()).filter(Boolean):[];if(numericKeys.has(key.split('.').at(-1))&&raw!==''){value=Number(raw.replace(',','.'));if(!Number.isFinite(value)){errors.push(`${row.id}: ${key} không phải số.`);continue;}}setPath(r,key,value);}
    records.push(r);byId.set(r.id,r);
  }
  for(const [fileName,columns,target]of [['doses.csv',DOSE_COLUMNS,'doses'],['creatinines.csv',RENAL_COLUMNS,'creatinines']]){
    const file=find(fileName);if(!file){warnings.push(`Chưa có ${fileName}; những ca thiếu bảng này sẽ được lưu nháp.`);continue;}
    for(const [i,row]of read(file).entries()){
      if(!byId.has(row.id)){errors.push(`${fileName} dòng ${i+2}: ${row.id||'thiếu mã'} không có trong patients.csv.`);continue;}
      if(Object.keys(row).some(k=>!columns.includes(k))){errors.push(`${fileName}: có cột chưa được hỗ trợ.`);continue;}
      const item={};for(const k of columns.filter(k=>k!=='id')){item[k]=row[k]??'';if(numericKeys.has(k)&&item[k]!==''){item[k]=Number(item[k].replace(',','.'));if(!Number.isFinite(item[k]))errors.push(`${fileName} dòng ${i+2}: ${k} không phải số.`);}}
      byId.get(row.id)[target].push(item);
    }
  }
  const existing=new Set(existingRecords.map(r=>r.id));const duplicate=records.filter(r=>existing.has(r.id));if(duplicate.length)warnings.push(`${duplicate.length} mã đã có sẽ được bỏ qua, không ghi đè.`);
  return {records,errors,warnings};
}

const encoder=new TextEncoder();
const crcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function put16(view,offset,value){view.setUint16(offset,value,true);}function put32(view,offset,value){view.setUint32(offset,value,true);}
function concatenate(chunks){const result=new Uint8Array(chunks.reduce((s,c)=>s+c.length,0));let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length;}return result;}
export function makeZip(files){
  const parts=[],central=[];let offset=0;
  for(const [path,source]of Object.entries(files)){const name=encoder.encode(path),data=typeof source==='string'?encoder.encode(source):source,crc=crc32(data),header=new Uint8Array(30+name.length),view=new DataView(header.buffer);put32(view,0,0x04034b50);put16(view,4,20);put16(view,6,0x800);put16(view,10,0);put16(view,12,33);put32(view,14,crc);put32(view,18,data.length);put32(view,22,data.length);put16(view,26,name.length);header.set(name,30);parts.push(header,data);const c=new Uint8Array(46+name.length),cv=new DataView(c.buffer);put32(cv,0,0x02014b50);put16(cv,4,20);put16(cv,6,20);put16(cv,8,0x800);put16(cv,14,33);put32(cv,16,crc);put32(cv,20,data.length);put32(cv,24,data.length);put16(cv,28,name.length);put32(cv,42,offset);c.set(name,46);central.push(c);offset+=header.length+data.length;}
  const directory=concatenate(central),end=new Uint8Array(22),v=new DataView(end.buffer);put32(v,0,0x06054b50);put16(v,8,central.length);put16(v,10,central.length);put32(v,12,directory.length);put32(v,16,offset);return concatenate([...parts,directory,end]);
}
export function download(bytes,name,type){const url=URL.createObjectURL(new Blob([bytes],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);}
function dictionaryCsv(){return toCsv(['table','variable','description','missing'],[['patients',PATIENT_COLUMNS],['doses',DOSE_COLUMNS],['creatinines',RENAL_COLUMNS]].flatMap(([table,keys])=>keys.map(k=>({table,variable:k,description:LABELS[k]||k,missing:'Để trống nếu chưa biết. Không dùng 0 thay cho thiếu.'}))));}
const csvHelp=`BỘ BIỂU MẪU VANCOMYCIN AUC ICU\n\n1. patients.csv: mỗi ca một dòng, mã AUC-001, AUC-002…\n2. doses.csv: mỗi lần truyền một dòng, cùng mã ca. Ghi đủ liều từ đầu đợt đến sau mẫu đáy.\n3. creatinines.csv: mỗi lần xét nghiệm một dòng, gồm mẫu trước liều đầu và gần TDM.\n\nGiữ nguyên tên cột. Từ điển biến: data-dictionary.csv. Thời điểm: YYYY-MM-DDTHH:mm, giờ Việt Nam (UTC+07:00). Số thập phân dùng dấu chấm. Nếu nhập CSV phân cách chấm phẩy, số có thể dùng dấu phẩy thập phân. Giá trị yes/no/unknown ở biến sàng lọc. Để trống khi chưa có; không tự điền no. Không ghi tên hoặc mã bệnh án. Lịch sử đủ cần xác nhận historyComplete=yes và historyCompleteThrough.\n\nNhập đồng thời ba tệp vào ứng dụng. Mã đã có sẽ bị bỏ qua; sửa ca hiện có bằng biểu mẫu để bảo vệ phiên bản. Dữ liệu minh họa không nhập vào nghiên cứu thật.\n`;
export function templateFiles(){return {'patients.csv':toCsv(PATIENT_COLUMNS,[]),'doses.csv':toCsv(DOSE_COLUMNS,[]),'creatinines.csv':toCsv(RENAL_COLUMNS,[]),'data-dictionary.csv':dictionaryCsv(),'HUONG-DAN.txt':csvHelp};}
export function downloadTemplates(){download(makeZip(templateFiles()),'bieu-mau-vancomycin-auc-2027.zip','application/zip');}

function stableString(value){if(Array.isArray(value))return '['+value.map(stableString).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stableString(value[k])).join(',')+'}';return JSON.stringify(value);}
export async function sha256(value){const bytes=encoder.encode(typeof value==='string'?value:stableString(value));const digest=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');}
export async function buildDatasetFiles(records,settings,analysis){
  const demoMode=settings.isDemo===true,isDemo=r=>r.isDemo===true||/^AUC-DEMO(?:-|$)/i.test(r.id||'');
  const real=aucScreeningRecords(records).filter(r=>demoMode?isDemo(r):!isDemo(r)).map(({earlyStop,...r})=>r);
  const sorted=[...real].sort((a,b)=>a.id.localeCompare(b.id));
  const duplicates=duplicateAucPatients(real);
  const derived=real.map(r=>markAucDuplicate(derivePatient(r,settings),duplicates));
  const expectedIds=real.map(r=>r.id).sort(),cachedIds=[...(analysis?.reproducibility?.sourceRecordIds||[])].sort();
  const comparableSettings=s=>{const x={...DEFAULT_SETTINGS,...s};delete x.isDemo;delete x._provenance;return x;};
  const byId=rows=>[...rows].sort((a,b)=>a.id.localeCompare(b.id));
  const reusable=analysis&&analysis.isDemo===demoMode&&JSON.stringify(expectedIds)===JSON.stringify(cachedIds)
    &&stableString(byId(analysis.records||[]))===stableString(byId(derived))
    &&stableString(comparableSettings(analysis.settings))===stableString(comparableSettings(settings))
    &&analysis.reproducibility?.bootstrapReplicates===Number(settings.bootstrapReplicates??DEFAULT_SETTINGS.bootstrapReplicates);
  const result=reusable?analysis:analyzeStudy(real,settings,{includeDemo:demoMode});
  const baseHeaders=['id','eligibleMain','eligibleSensitivity','categoryTdm','categorySs','peakMgL','troughMgL','ke','halfLife','cmax','cmin','vd','vdKg','cl','aucTdm','aucSs','auc024','auc2448','nearSteadyState','peakDelayH','troughLeadH','actualIntervalH','bmi','bsa','ibw','adjustedWeight','crcl','crclNormalized','sensitivityCrcl','crclGroup','scrBaseline','scrNearTdm','renalStable','akiStatus','akiObserved','akiAssessmentComplete','dailyDoseMg','dailyDoseMgKg','maintenanceDoseMg','intervalH','firstDoseMg','firstDoseMgKg','infusionH','timeToTdmH','loading','loadingCategory','hospitalAuc','missingFields','exclusionReasons'];
  const predictionHeaders=['rodvold','llopis','goti'].flatMap(m=>['Cl','Auc','Pe','PeTdm','Category','WeightAdjustedCl','WeightAdjustedAuc'].map(k=>m+k));
  const summaryHeaders=[...baseHeaders,...predictionHeaders,'rodvoldBsaCl','rodvoldBsaAuc'];
  const rows=result.records.map(r=>{const row={id:r.id,eligibleMain:r.eligibleMain,eligibleSensitivity:r.eligibleSensitivity,categoryTdm:r.categoryTdm,categorySs:r.categorySs,peakMgL:r.peakMgL,troughMgL:r.troughMgL,...r.pk,vdKg:r.pk?.vd&&r.patient?.weightKg?r.pk.vd/r.patient.weightKg:null,...r.renal,renalStable:r.renal?.stable,akiStatus:r.renal?.aki?.status,akiObserved:r.renal?.aki?.observed,akiAssessmentComplete:r.renal?.aki?.assessmentComplete,...r.dosing,hospitalAuc:r.hospitalAuc,missingFields:(r.missingFields||[]).join('; '),exclusionReasons:(r.exclusionReasons||[]).join('; ')};for(const m of ['rodvold','llopis','goti']){const v=r.predictions?.[m]||{},w=r.alternatePredictions?.weightAdjusted?.[m]||{};Object.assign(row,{[m+'Cl']:v.cl,[m+'Auc']:v.auc,[m+'Pe']:v.pe,[m+'PeTdm']:v.peTdm,[m+'Category']:v.category,[m+'WeightAdjustedCl']:w.cl,[m+'WeightAdjustedAuc']:w.auc});}row.rodvoldBsaCl=r.alternatePredictions?.rodvoldBsa?.rodvold?.cl;row.rodvoldBsaAuc=r.alternatePredictions?.rodvoldBsa?.rodvold?.auc;return row;});
  const manifest={schemaVersion:1,isDemo:demoMode,purpose:demoMode?'DỮ LIỆU GIẢ LẬP MINH HỌA — KHÔNG PHẢI KẾT QUẢ NGHIÊN CỨU':'Dữ liệu nghiên cứu đã mã hóa',exportedAt:new Date().toISOString(),recordCount:real.length,datasetSha256:await sha256(sorted),settingsSha256:await sha256(settings),protocolVersion:settings.protocolVersion,analysisVersion:result.version||settings.analysisVersion,bootstrapReplicates:settings.bootstrapReplicates,seed:settings.seed,timezone:'Asia/Ho_Chi_Minh',reference:'AUC24,ss cá thể bằng nguyên lý chồng chất',codeRepository:'https://github.com/nhatlong12311/2027/tree/main/auc-research',note:'Hash nhận diện chính xác dữ liệu và cấu hình xuất; không phải chứng nhận thẩm định lâm sàng.'};
  const files={'patients.csv':toCsv(PATIENT_COLUMNS,real.map(r=>Object.fromEntries(PATIENT_COLUMNS.map(k=>[k,getPath(r,k)])))),'doses.csv':toCsv(DOSE_COLUMNS,real.flatMap(r=>r.doses.map(d=>({id:r.id,...d})))),'creatinines.csv':toCsv(RENAL_COLUMNS,real.flatMap(r=>r.creatinines.map(c=>({id:r.id,...c})))),'derived-results.csv':toCsv(summaryHeaders,rows),'analysis.json':JSON.stringify(result,null,2),'backup.json':JSON.stringify({schemaVersion:1,records:real,settings},null,2),'manifest.json':JSON.stringify(manifest,null,2),'data-dictionary.csv':dictionaryCsv(),'HUONG-DAN.txt':csvHelp};
  const tableManifest=[];
  const reportSettings={...settings,_provenance:{datasetSha256:manifest.datasetSha256,settingsSha256:manifest.settingsSha256}};
  for(const [index,block]of buildManuscriptBlocks(result,reportSettings).entries()){
    if(block.type==='table'){
      const path='tables/'+(block.id||String(index)).replace(/[^A-Za-z0-9-]/g,'-')+'.csv';
      files[path]=toCsv(block.headers,block.rows.map(row=>Object.fromEntries(block.headers.map((h,i)=>[h,row[i]]))));
      tableManifest.push({path,title:block.title,rows:block.rows.length,columns:block.headers});
    }else if(block.type==='chart')files['figures/'+block.id+'.svg']=chartSvg(block);
  }
  if(demoMode)files['HUONG-DAN.txt']='DỮ LIỆU GIẢ LẬP MINH HỌA — KHÔNG PHẢI KẾT QUẢ NGHIÊN CỨU. Không nhập bộ dữ liệu này vào kho hồ sơ thật.\n\n'+files['HUONG-DAN.txt'];
  files['tables/index.json']=JSON.stringify(tableManifest,null,2);
  files['bao-cao-nghien-cuu.html']=htmlDocument(result,reportSettings);
  manifest.outputTables=tableManifest.length;
  manifest.blandAltmanMethod=result.models?.[0]?.blandAltman?.ciMethod||'Chưa có cặp hợp lệ';
  manifest.blandAltmanScope=result.models?.[0]?.blandAltman?.carkeet?.scope||null;
  files['manifest.json']=JSON.stringify(manifest,null,2);
  return files;
}
export async function exportDataset(records,settings,analysis){download(makeZip(await buildDatasetFiles(records,settings,analysis)),`${settings.isDemo===true?'MINH-HOA-':''}ket-qua-vancomycin-auc-2027.zip`,'application/zip');}

export { REFERENCES } from './manuscript-content.js';
export { categorySvg } from './manuscript-charts.js';
function renderBlocks(blocks){return blocks.map(b=>{if(b.type==='title')return `<h1>${esc(b.text)}</h1>`;if(b.type==='h')return `<h${Math.min(b.level+1,4)}>${esc(b.text)}</h${Math.min(b.level+1,4)}>`;if(b.type==='caption')return `<p class="report-caption">${esc(b.text)}</p>`;if(b.type==='table')return `<div class="report-table-wrap"><table data-table-id="${esc(b.id||'')}"><thead><tr>${b.headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(row=>`<tr>${row.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;if(b.type==='reference')return `<p class="reference">${esc(b.text)}${b.url?` <a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.url)}</a>`:''}</p>`;if(b.type==='chart')return `<figure>${chartSvg(b)}<figcaption>${esc(b.caption||b.title)}</figcaption></figure>`;return `<p>${esc(b.text)}</p>`;}).join('\n');}
const blocksFor=buildManuscriptBlocks;
export function renderManuscript(analysis,settings){return `<article class="manuscript-document">${renderBlocks(blocksFor(analysis,settings))}</article>`;}
function htmlDocument(analysis,settings){return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Bản thảo nghiên cứu vancomycin AUC</title><style>body{font:12pt/1.5 "Times New Roman",serif;color:#111;max-width:190mm;margin:18mm auto;padding:0 10mm}h1{font-size:18pt}h2{font-size:15pt;margin-top:22pt}h3{font-size:13pt}h4{font-size:12pt}.report-caption{font-weight:bold;break-after:avoid}p{margin:0 0 8pt}table{border-collapse:collapse;width:100%;font-size:10pt;margin:10pt 0 16pt}th,td{border:1px solid #bbb;padding:6pt;vertical-align:top}th{background:#edf2f6;text-align:left}tr{break-inside:avoid}thead{display:table-header-group}h1,h2,h3{break-after:avoid}a{overflow-wrap:anywhere;color:#174c67}svg{max-width:100%;height:auto}figure{margin:14pt 0;break-inside:avoid}figcaption{font-size:10pt}@media print{body{margin:0;padding:0}@page{size:A4;margin:20mm}}</style></head><body>${renderManuscript(analysis,settings)}</body></html>`;}

const xmlEsc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
function run(text,bold=false){return `<w:r>${bold?'<w:rPr><w:b/></w:rPr>':''}<w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r>`;}
function paragraph(text,style='Normal'){return `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${run(text)}</w:p>`;}
function tableXml(headers,rows){const width=9638,cols=headers.length;const widths=headers.map((_,i)=>Math.floor(width*(i===0?.29:.71/(cols-1))));return `<w:tbl><w:tblPr><w:tblW w:w="${width}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(k=>`<w:${k} w:val="single" w:sz="4" w:color="D9D9D9"/>`).join('')}</w:tblBorders><w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:left w:w="95" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="95" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${[headers,...rows].map((row,index)=>`<w:tr><w:trPr>${index===0?'<w:tblHeader/>':''}<w:cantSplit/></w:trPr>${row.map((cell,i)=>`<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/>${index===0?'<w:shd w:fill="E9EFF4"/>':''}</w:tcPr><w:p><w:pPr><w:pStyle w:val="TableText"/>${index===0?'<w:keepNext/>':''}</w:pPr>${run(cell,index===0)}</w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>${paragraph('')}`;}
async function svgPng(svg){
  if(typeof document==='undefined'||typeof Image==='undefined')return null;
  return new Promise(resolve=>{const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'})),img=new Image();
    img.onload=()=>{const canvas=document.createElement('canvas'),w=Number(svg.match(/<svg[^>]*\bwidth="([0-9.]+)"/)?.[1])||760,h=Number(svg.match(/<svg[^>]*\bheight="([0-9.]+)"/)?.[1])||380;canvas.width=w*2;canvas.height=h*2;const ctx=canvas.getContext('2d');if(!ctx){URL.revokeObjectURL(url);resolve(null);return;}ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);canvas.toBlob(async blob=>{URL.revokeObjectURL(url);resolve(blob?new Uint8Array(await blob.arrayBuffer()):null);},'image/png');};img.onerror=()=>{URL.revokeObjectURL(url);resolve(null);};img.src=url;});
}
function drawingXml(id,name,relationship,cx,cy){return `<w:p><w:pPr><w:keepNext/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${xmlEsc(name)}" descr="${xmlEsc(name)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${xmlEsc(name)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${relationship}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;}
export async function buildDocx(analysis,settings,options={}){
  const blocks=blocksFor(analysis,settings),rels=[{id:'rIdStyles',type:'styles',target:'styles.xml'},{id:'rIdFooter',type:'footer',target:'footer1.xml'}],files={};let body='',refIndex=0,chartIndex=0;
  for(const b of blocks){
    if(b.type==='title')body+=paragraph(b.text,'Title');
    else if(b.type==='h')body+=paragraph(b.text,b.chapter?'Chapter':b.level===1?'Heading1':b.level===2?'Heading2':'Heading3');
    else if(b.type==='caption')body+=paragraph(b.text,'Caption');
    else if(b.type==='table')body+=tableXml(b.headers,b.rows);
    else if(b.type==='reference'){
      if(b.url){const id='rIdRef'+(++refIndex);rels.push({id,type:'hyperlink',target:b.url,external:true});body+=`<w:p><w:pPr><w:pStyle w:val="Reference"/></w:pPr>${run(b.text+' ')}<w:hyperlink r:id="${id}"><w:r><w:rPr><w:rStyle w:val="Hyperlink"/></w:rPr><w:t>${xmlEsc(b.url)}</w:t></w:r></w:hyperlink></w:p>`;}else body+=paragraph(b.text,'Reference');
    }else if(b.type==='chart'){
      if(b.empty){body+=paragraph(b.caption||b.title,'Caption')+paragraph('Chưa có dữ liệu hợp lệ để vẽ biểu đồ.');continue;}
      const svg=chartSvg(b),png=options.rasterizeSvg?await options.rasterizeSvg(svg,b):await svgPng(svg),index=++chartIndex,extension=png?'png':'svg',filename=`figure-${b.id||index}.${extension}`,relationship='rIdChart'+index,w=Number(svg.match(/<svg[^>]*\bwidth="([0-9.]+)"/)?.[1])||760,h=Number(svg.match(/<svg[^>]*\bheight="([0-9.]+)"/)?.[1])||380;
      files['word/media/'+filename]=png||encoder.encode(svg);rels.push({id:relationship,type:'image',target:'media/'+filename});const ratio=Math.min(6100000/w,7000000/h);body+=drawingXml(index,b.title,relationship,Math.round(w*ratio),Math.round(h*ratio))+paragraph(b.caption||b.title,'FigureCaption');
    }else body+=paragraph(b.text);
  }
  const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  files['word/document.xml']=xml+`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567"/></w:sectPr></w:body></w:document>`;
  const heading=(id,name,size,level,chapter=false)=>`<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/>${chapter?'<w:pageBreakBefore/>':''}<w:spacing w:before="${chapter?0:220}" w:after="120"/><w:outlineLvl w:val="${level}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;
  files['word/styles.xml']=xml+`<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:lang w:val="vi-VN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:widowControl/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:after="240"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>${heading('Chapter','Chapter',30,0,true)}${heading('Heading1','heading 1',30,0)}${heading('Heading2','heading 2',26,1)}${heading('Heading3','heading 3',24,2)}<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="Caption"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:b/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="FigureCaption"><w:name w:val="Figure Caption"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="center"/><w:spacing w:after="160"/></w:pPr><w:rPr><w:i/><w:sz w:val="21"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Reference"><w:name w:val="Reference"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="100" w:line="250"/></w:pPr><w:rPr><w:sz w:val="22"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="TableText"><w:name w:val="Table Text"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="30" w:line="240"/></w:pPr><w:rPr><w:sz w:val="20"/></w:rPr></w:style><w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="185B78"/><w:u w:val="single"/></w:rPr></w:style></w:styles>`;
  files['word/footer1.xml']=xml+'<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>';
  files['word/_rels/document.xml.rels']=xml+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.map(r=>`<Relationship Id="${r.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${r.type}" Target="${xmlEsc(r.target)}"${r.external?' TargetMode="External"':''}/>`).join('')}</Relationships>`;
  files['_rels/.rels']=xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  files['[Content_Types].xml']=xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="svg" ContentType="image/svg+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>';
  return makeZip(files);
}

export async function downloadReport(analysis,settings,records=[],options={}){
  const provenance={datasetSha256:await sha256([...records].sort((a,b)=>a.id.localeCompare(b.id))),settingsSha256:await sha256(settings)};
  const s={...settings,_provenance:provenance},demo=analysis.isDemo?'MINH-HOA-':'';
  if(options.format==='html')download(htmlDocument(analysis,s),`${demo}ban-thao-vancomycin-auc-2027.html`,'text/html; charset=utf-8');
  else download(await buildDocx(analysis,s),`${demo}ban-thao-vancomycin-auc-2027.docx`,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}
