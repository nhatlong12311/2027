// Normalized pilot tables, separate from the Form A 1.0 source files.
export const VERSION='TW-1.4-pilot-1';
export const f=(key,label,type='text',options=[],required=false)=>({key,label,type,options,required});
const id=f('id','Mã dòng đã giả danh','code',[],true),pid=f('patient_id','Mã người bệnh','code',[],true),date=f('date','Ngày','date',[],true),yn=['yes','no','unknown'],setting=['outpatient','emergency','inpatient','discharge','unknown'];
const flag=(k,l)=>f(k,l,'select',yn,true);
export const GROUPS=['ACEI','ARB','DIURETIC','ACEI_DIURETIC','ARB_DIURETIC','NSAID_SYSTEMIC','NSAID_TOPICAL','PARACETAMOL','PARACETAMOL_OPIOID','OPIOID','ASPIRIN_LOW','NSAID_EYE','METAMIZOLE','CCB','SGLT2','BETA_BLOCKER','METFORMIN','ANTICOAGULANT','STEROID','PPI','ALLOPURINOL','NEPHROTOXIC_ABX','OTHER','UNMAPPED'];
export const TABLES={
 patients:{label:'Bệnh nhân',fields:[id,f('birth_year','Năm sinh','number'),f('sex','Giới','select',['male','female','unknown'],true),f('insurance','Loại bảo hiểm'),f('data_from','Dữ liệu từ ngày','date',[],true),f('data_through','Dữ liệu đủ đến ngày','date',[],true),f('last_enc_date','Lượt khám cuối','date'),f('death_date','Tử vong ghi nhận','date')]},
 visits:{label:'Lượt khám',fields:[id,pid,date,f('setting','Loại lượt','select',setting,true),f('clinic','Phòng khám'),f('specialty','Chuyên khoa'),f('prescriber_code','Mã người kê','code'),f('diagnoses','Mã ICD, ngăn bằng ;'),f('sbp','HA tâm thu','number'),f('dbp','HA tâm trương','number'),flag('acute_illness','Bệnh cấp tính loại trừ đã đối chiếu'),f('indication','Chỉ định giảm đau','select',['osteoarthritis','back_pain','gout','injury','headache','other','unknown'])]},
 prescriptions:{label:'Đơn thuốc',fields:[id,pid,date,f('visit_id','Mã lượt khám','code',[],true),f('ingredient','Hoạt chất / tổ hợp đã đối chiếu','text',[],true),f('group','Nhóm đã đối chiếu danh mục','select',GROUPS,true),f('route','Đường dùng','select',['oral','injection','rectal','topical','eye','other','unknown'],true),f('strength','Hàm lượng'),f('daily_dose','Liều ngày'),f('days','Số ngày kê (trống = giả định 30)','number'),f('prescriber_code','Mã người kê đã giả danh','code'),f('diuretic_class','Loại lợi tiểu','select',['thiazide','loop','aldosterone','loop_aldosterone','combination','other','unknown']),f('cox2','Chọn lọc COX-2','select',yn),f('rx_setting','Nơi kê đơn A4','select',['outpatient','emergency','discharge','inpatient','unknown'])]},
 labs:{label:'Xét nghiệm',fields:[id,pid,f('sample_time','Ngày giờ lấy mẫu','datetime',[],true),f('kind','Loại xét nghiệm','select',['creatinine','potassium','proteinuria','hba1c','lipid','tsh','other'],true),f('value','Giá trị','number',[],true),f('unit','Đơn vị','text',[],true),f('setting','Nơi chỉ định','select',setting,true),f('admission_id','Mã nhập viện nếu nội trú','code'),f('source_value','Giá trị gốc'),f('source_unit','Đơn vị gốc'),f('method','Phương pháp đo')]},
 admissions:{label:'Nhập viện',fields:[id,pid,f('admit_time','Ngày giờ vào viện','datetime',[],true),f('discharge_time','Ngày giờ ra viện','datetime'),f('primary_icd','ICD chính'),f('secondary_icd','ICD phụ, ngăn bằng ;'),f('disposition','Tình trạng ra viện','select',['discharged','death','transferred','unknown'])]},
 procedures:{label:'Thủ thuật',fields:[id,pid,date,f('kind','Loại thủ thuật','select',['acute_dialysis','chronic_dialysis','kidney_transplant','contrast','other'],true)]},
 reviews:{label:'Phiếu đối chiếu tiêu chuẩn',fields:[id,pid,f('index_date','Ngày chỉ số','date',[],true),f('part','Phần','select',['A','B'],true),f('age','Tuổi đúng tại ngày chỉ số','number',[],true),f('egfr','eGFR nền','number'),f('egfr_method','Phiên bản CKD-EPI / căn cứ','text',[],true),flag('renal_history_clear','Đã xác nhận không lọc máu chu kỳ / ghép thận'),flag('no_prior_aki','Đã xác nhận không AKI 30 ngày trước'),flag('not_pregnant','Đã xác nhận không mang thai'),flag('verified','Đã đối chiếu nguồn'),f('reviewer','Mã người rà soát','code',[],true)]},
 covariates:{label:'Hiệp biến đã đối chiếu · Phần A',fields:[id,pid,f('index_date','Ngày chỉ số','date',[],true),f('verified','Xác nhận đã đối chiếu toàn bộ nguồn','select',yn,true),f('reviewer','Mã người rà soát','code',[],true),f('potassium','Kali nền mmol/L','number'),f('proteinuria','Protein niệu (phân loại đã chốt)','text'),f('ace_arb','ACEi/ARB','select',['ACEI','ARB','both','unknown']),f('diuretic_class','Loại lợi tiểu','select',['thiazide','loop','aldosterone','loop_aldosterone','combination','other','unknown']),f('ace_arb_dose','Liều nền đã chuẩn hóa theo SAP','number'),f('diuretic_dose','Liều lợi tiểu đã chuẩn hóa theo SAP','number'),f("prior_aki","Tiền sử AKI 12 tháng",'select',yn),f("diabetes","Đái tháo đường",'select',yn),f("heart_failure","Suy tim",'select',yn),f("coronary","Bệnh mạch vành",'select',yn),f("cerebrovascular","Bệnh mạch máu não",'select',yn),f("liver","Bệnh gan mạn",'select',yn),f("copd","COPD",'select',yn),f("gout","Gút",'select',yn),f("cancer","Ung thư",'select',yn),f("sglt2","SGLT2",'select',yn),f("ccb","Chẹn kênh calci",'select',yn),f("beta_blocker","Chẹn beta",'select',yn),f("metformin","Metformin",'select',yn),f("aspirin_low","Aspirin liều thấp",'select',yn),f("anticoagulant","Chống đông",'select',yn),f("steroid","Corticosteroid toàn thân",'select',yn),f("ppi","PPI",'select',yn),f("allopurinol","Allopurinol",'select',yn),f("nephrotoxic_abx","Kháng sinh độc thận",'select',yn),f("contrast7","Cản quang 7 ngày",'select',yn),f("nc_care","Chứng âm lượt khám (ICD đã đối chiếu)",'select',yn),f("pc_gi","Chứng dương xuất huyết tiêu hóa trên (đã đối chiếu)",'select',yn)]},
 validation_outcome:{label:'V1 · Xác thực AKI',fields:[id,pid,f('index_date','Ngày chỉ số','date',[],true),f('algorithm','Thuật toán','select',['positive','negative_with_information','negative_without_reference'],true),f('reference','Chuẩn rà soát','select',['aki','no_aki','indeterminate'],true),f('reviewer','Mã người rà soát','code',[],true),f('review_date','Ngày rà soát','date',[],true)]},
 validation_exposure:{label:'V2 · Khảo sát phơi nhiễm',fields:[id,pid,f('index_date','Ngày chỉ số','date',[],true),f('interview_date','Ngày phỏng vấn','date',[],true),flag('consent','Chấp thuận riêng đã ghi nhận'),f('consent_mode','Hình thức','select',['written','witnessed_phone','unknown'],true),flag('outside_nsaid','NSAID không do cơ sở kê'),flag('unlabelled','Thuốc gói không nhãn'),flag('traditional','Thuốc cổ truyền'),flag('completed','Hoàn tất phỏng vấn'),f('interviewer','Mã người phỏng vấn','code',[],true)]}
};
export const RAW_TABLES=['patients','visits','prescriptions','labs','admissions','procedures'];
export const emptyData=()=>({schema:VERSION,tables:Object.fromEntries(Object.keys(TABLES).map(k=>[k,[]])),settings:{study_start:'',study_end:'',extract_through:'',ethics_ref:'',registration_ref:'',sap_ref:'',dictionary_ref:'',independent_check_ref:'',diagnostic_ref:'',extract_ref:'',extract_sha256:'',derivation_ref:'',form_a_version:'',locked:false}});
export const codeOk=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(x);
export function day(x){if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;const d=Date.parse(x+'T00:00:00Z');return Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===x?d/86400000:null;}
export function stamp(x){if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/.test(x)||day(x.slice(0,10))===null)return null;const d=Date.parse(x.length===10?x+'T00:00:00+07:00':x+'+07:00');return Number.isFinite(d)?d:null;}
export const dOf=x=>day(String(x||'').slice(0,10));
export const num=x=>x!==''&&x!==null&&x!==undefined&&Number.isFinite(Number(x))?Number(x):null;
export function normalizeRow(table,row,{demo=false}={}){
 const def=TABLES[table];if(!def||!row||typeof row!=='object'||Array.isArray(row))throw Error('Bảng hoặc dòng không hợp lệ.');
 if(Object.keys(row).some(k=>!def.fields.some(f=>f.key===k)))throw Error('Có cột ngoài từ điển: '+table);
 const out={};
 for(const field of def.fields){let v=String(row[field.key]??'').trim();if(v.length>300)throw Error(field.label+': quá dài. Không nhập thông tin định danh.');if(field.required&&!v)throw Error(field.label+': bắt buộc.');
  if(v){if(field.type==='code'&&!codeOk(v))throw Error(field.label+': chỉ mã nghiên cứu A-Z, số, _ hoặc -.');if(field.type==='number'&&(num(v)===null||Number(v)<0))throw Error(field.label+': số không âm.');if(field.type==='date'&&day(v)===null)throw Error(field.label+': YYYY-MM-DD hợp lệ.');if(field.type==='datetime'&&stamp(v)===null)throw Error(field.label+': YYYY-MM-DD hoặc YYYY-MM-DDTHH:mm giờ Việt Nam.');if(field.type==='select'&&!field.options.includes(v))throw Error(field.label+': giá trị ngoài danh mục.');}
  out[field.key]=v;
 }
 const patientCode=String(table==='patients'?out.id:out.patient_id);
 if(demo&&!patientCode.startsWith('SIM-'))throw Error('Bản Pages chỉ nhận mã giả lập SIM-. Không nhập hồ sơ thật.');
 if(!demo&&patientCode.startsWith('SIM-'))throw Error('Không nhập mã minh họa SIM- vào kho nghiên cứu.');
 if(table==='prescriptions'){if(out.days&&(!Number.isInteger(Number(out.days))||Number(out.days)<1||Number(out.days)>3650))throw Error('Số ngày kê phải là số nguyên dương.');if(out.group==='NSAID_SYSTEMIC'&&!['oral','injection','rectal'].includes(out.route))throw Error('NSAID toàn thân cần đường uống/tiêm/đặt.');if(out.group==='NSAID_TOPICAL'&&out.route!=='topical')throw Error('NSAID bôi cần đường bôi.');}
 if(table==='labs'&&out.kind==='creatinine'&&(!(Number(out.value)>0)||!['umol/L','µmol/L','mg/dL'].includes(out.unit)))throw Error('Creatinine cần giá trị dương, đơn vị umol/L hoặc mg/dL.');
 if(table==='labs'&&out.kind==='potassium'&&(!(Number(out.value)>0)||out.unit!=='mmol/L'))throw Error('Kali cần giá trị dương, mmol/L.');
 if(table==='admissions'&&out.discharge_time){
  // A6 supplies a discharge date only. Compare hours only when both exist.
  const known=out.discharge_time.length>10&&out.admit_time.length>10;
  const time=known?stamp:dOf;
  if(time(out.discharge_time)<time(out.admit_time))throw Error('Ra viện trước vào viện.');
 }
 if(table==='patients'&&out.last_enc_date&&day(out.last_enc_date)>day(out.data_through))throw Error('Lượt cuối vượt ngày trích.');
 if(table==='patients'&&day(out.data_from)>day(out.data_through))throw Error('Khoảng dữ liệu bị đảo.');
 if(table==='reviews'&&!out.egfr&&Number(out.age)>=18&&out.verified==='yes')throw Error('Chưa có eGFR để xác minh.');
 if(table==='reviews'&&(Number(out.age)>130||Number(out.egfr)>250))throw Error('Tuổi/eGFR ngoài phạm vi rà soát.');
 if(table==='validation_outcome'&&out.algorithm==='negative_without_reference'&&out.reference!=='indeterminate')throw Error('Không có chuẩn tham chiếu: phải ghi không xác định.');
 if(table==='validation_exposure'&&out.completed==='yes'&&(out.consent!=='yes'||!['written','witnessed_phone'].includes(out.consent_mode)||Math.abs(day(out.interview_date)-day(out.index_date)-30)>5))throw Error('Phỏng vấn hoàn tất cần chấp thuận riêng và ngày 30 ± 5.');
 return out;
}
export function validateLedger(old,next){
 const entries=old.deviations||[],added=next.deviations||[];
 if(entries.some((x,i)=>JSON.stringify(x)!==JSON.stringify(added[i])))throw Error('Không sửa hoặc xóa biên bản đã ghi. Hãy thêm dòng đính chính.');
}
export function validateData(data,options={}){
 if(!data||data.schema!==VERSION||!data.tables||Object.keys(data.tables).some(k=>!TABLES[k]))throw Error('Không phải bộ dữ liệu Triple Whammy '+VERSION+'.');
 const out=emptyData(),ids={};
 for(const k of Object.keys(TABLES)){const input=k==='covariates'&&data.tables[k]===undefined?[]:data.tables[k];if(!Array.isArray(input))throw Error('Thiếu bảng '+k);ids[k]=new Set();out.tables[k]=input.map(r=>{const v=normalizeRow(k,r,options);if(ids[k].has(v.id))throw Error('Trùng mã dòng '+k+': '+v.id);ids[k].add(v.id);return v;});}
 const visits=new Map(out.tables.visits.map(x=>[x.id,x])),admissions=new Map(out.tables.admissions.map(x=>[x.id,x])),reviewKeys=new Set(),covKeys=new Set();
 for(const k of Object.keys(TABLES).filter(k=>k!=='patients'))for(const r of out.tables[k]){if(!ids.patients.has(r.patient_id))throw Error(k+': chưa có người bệnh '+r.patient_id);if(k==='prescriptions'&&(!visits.has(r.visit_id)||visits.get(r.visit_id).patient_id!==r.patient_id||visits.get(r.visit_id).date!==r.date))throw Error('Đơn thuốc không khớp lượt khám/ngày: '+r.id);if(k==='labs'&&r.setting==='inpatient'&&(!admissions.has(r.admission_id)||admissions.get(r.admission_id).patient_id!==r.patient_id))throw Error('Xét nghiệm nội trú thiếu liên kết nhập viện: '+r.id);if(k==='labs'&&r.setting==='inpatient'&&dOf(r.sample_time)<dOf(admissions.get(r.admission_id).admit_time))throw Error('Ngày xét nghiệm trước ngày nhập viện.');if(k==='reviews'){const key=[r.patient_id,r.index_date,r.part].join('|');if(reviewKeys.has(key))throw Error('Trùng phiếu đối chiếu '+key);reviewKeys.add(key);}if(k==='covariates'){const key=r.patient_id+'|'+r.index_date;if(covKeys.has(key))throw Error('Trùng phiếu hiệp biến '+key);covKeys.add(key);}}
 for(const key of Object.keys(out.settings)){const v=data.settings?.[key];if(key==='locked')out.settings[key]=v===true;else{out.settings[key]=String(v??'').trim().slice(0,300);if(['study_start','study_end','extract_through'].includes(key)&&out.settings[key]&&day(out.settings[key])===null)throw Error('Ngày cấu hình không hợp lệ.');}}
 if(out.settings.study_start&&out.settings.study_end&&day(out.settings.study_start)>day(out.settings.study_end))throw Error('Giai đoạn nghiên cứu bị đảo.');
 if(data.deviations!==undefined){
  if(!Array.isArray(data.deviations)||data.deviations.length>2000)throw Error('Nhật ký S15 không hợp lệ.');
  if(data.deviations.length)out.deviations=data.deviations.map(x=>{
   if(!x||day(x.date)===null||!['before','after'].includes(x.phase)||!codeOk(x.decider))throw Error('Kiểm tra ngày, thời điểm mở và mã người quyết định.');
   const row={date:x.date,phase:x.phase,decider:x.decider};
   for(const k of ['section','change','reason']){
    const v=typeof x[k]==='string'?x[k].trim():'';
    if(!v||v.length>300||/[\u0000-\u001f]|^[=+@-]/.test(v))throw Error('S15 cần đủ tài liệu, mục, nội dung và lý do. Mỗi ô tối đa 300 ký tự văn bản.');
    row[k]=v;
   }
   return row;
  });
 }
 if(data.quality&&typeof data.quality==='object'&&!Array.isArray(data.quality)){
  const safe=JSON.parse(JSON.stringify(data.quality));
  if(JSON.stringify(safe).length>1000000)throw Error('Báo cáo QC quá lớn.');
  out.quality=safe;
 }
 return out;
}
export function parseCSV(text){
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 text=String(text).replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"'){quoted=false;closed=true;}else cell+=c;}
 else if(c==='"'&&!cell&&!closed)quoted=true;else if(c===','){row.push(cell);cell='';closed=false;}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v!==''))rows.push(row);row=[];cell='';closed=false;}else{if(closed||c==='"')throw Error('CSV có dấu ngoặc kép không hợp lệ.');cell+=c;}}
 if(quoted)throw Error('CSV thiếu dấu ngoặc kép cuối.');if(cell||row.length){row.push(cell);rows.push(row);}return rows;
}
export function csvRows(table,text,options={}){
 const all=parseCSV(text),header=all.shift(),expected=TABLES[table]?.fields.map(f=>f.key);
 if(!expected||!header||new Set(header).size!==header.length||header.some(k=>!expected.includes(k))||TABLES[table].fields.filter(f=>f.required).some(f=>!header.includes(f.key)))throw Error('Tiêu đề CSV '+table+' không khớp mẫu tải từ website.');
 return all.map((row,i)=>{if(row.length!==header.length)throw Error('Số cột sai dòng '+(i+2));return normalizeRow(table,Object.fromEntries(header.map((k,j)=>[k,row[j]])),options);});
}
export function templateCSV(k){return TABLES[k].fields.map(x=>x.key).join(',')+'\r\n';}
export function mergeTables(data,batches,options={}){
 const next=structuredClone(data);
 for(const [k,rows] of Object.entries(batches)){if(!TABLES[k])throw Error('Bảng không hợp lệ.');const seen=new Set(next.tables[k].map(r=>r.id));for(const r of rows){if(seen.has(r.id))throw Error('Mã đã tồn tại: '+k+'/'+r.id+'. Không ghi đè khi nhập CSV.');seen.add(r.id);next.tables[k].push(r);}}
 return validateData(next,options);
}
