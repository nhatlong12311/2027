// Form 1.0 + validation substudy 1.1. Same rules run in the demo and on the internal server.
import {codeOk,day} from './schema.mjs';
export const roles={manager:'Quản lý dữ liệu',abstractor:'Người trích',reviewer:'Bác sĩ thẩm định',arbiter:'Trọng tài',coordinator:'Điều phối V2',interviewer:'Người phỏng vấn',pharmacist:'Dược sĩ'};
const yn='1 Có|0 Không',unk=yn+'|-98 Không rõ',ask=unk+'|-99 Từ chối',units='1 µmol/L|2 mg/dL',cls='1 Chắc chắn AKI|2 Nhiều khả năng AKI|3 Không phải AKI|4 Không đủ thông tin';
const field=(key,name,type='text',required=true)=>({key,name,type,required});
const opt=(k,n,t)=>field(k,n,t,false);
const group=(list,t)=>Object.entries(list).map(([k,v])=>field(k,v,t));
const date=(k,n)=>field(k,n,'date');
const repeat=(key,name,fields)=>({key,name,fields,type:'repeat'});
export const defs={
 B:['manager','B · Giao hồ sơ V1',[date('index_date','Ngày chỉ số'),field('scr_base','Creatinin nền (µmol/L)','positive'),field('batch','Lô','int'),field('order','Thứ tự','int'),field('double_abstract','Trích lặp',yn)]],
 C:['abstractor','C · Trích hồ sơ',[date('abs_date','Ngày trích'),field('chart_found','C1 · Truy xuất','1 Đầy đủ|2 Một phần|3 Không truy xuất được'),
 repeat('scr','C2 · Kết quả creatinin',[date('scr_date','Ngày lấy'),opt('scr_time','Giờ lấy','time'),field('scr_value','Kết quả','positive'),field('scr_unit','Đơn vị',units),field('scr_setting','Nơi lấy','1 Ngoại trú|2 Cấp cứu|3 Nội trú 24 giờ đầu|4 Sau 24 giờ|5 Cơ sở khác'),field('scr_flag','Cờ','0 Không|1 Lặp|2 Nghi sai|3 Quanh lọc máu'),opt('scr_note','Ghi chú đã che thông tin')]),
 repeat('admissions','C3 · Nhập viện và cấp cứu',[field('c3_type','Loại','1 Cấp cứu|2 Nhập viện'),date('c3_adm_date','Ngày vào'),opt('c3_dis_date','Ngày ra','date'),field('c3_reason','Lý do đã che thông tin'),opt('c3_dx_text','Chẩn đoán đã che thông tin'),opt('c3_dx_codes','ICD'),field('c3_aki_noted','Có ghi AKI',unk),field('c3_aki_timing','Thời điểm','1 Trong 24 giờ|2 Sau 24 giờ|-98 Không rõ'),field('c3_oliguria','Thiểu niệu',unk),field('c3_dialysis','Lọc máu',yn),opt('c3_dialysis_date','Ngày lọc','date'),field('c3_outcome','Kết quả','1 Ra viện|2 Chuyển viện|3 Tử vong')]),
 field('c4_any','C4 · Có bằng chứng từ cơ sở khác',yn),repeat('external','Nguồn ngoài',[field('c4_source','Nguồn','1 Giấy ra viện|2 Xét nghiệm|3 Ghi chú|4 Lời kể'),date('c4_date','Ngày'),opt('c4_scr_value','Creatinin','positive'),opt('c4_scr_unit','Đơn vị',units),opt('c4_text','Trích đoạn đã che thông tin')]),
 ...group({c5_infection:'C5 · Nhiễm trùng',c5_volume:'Mất dịch',c5_obstruction:'Tắc nghẽn',c5_contrast:'Cản quang',c5_drug_scr:'Yếu tố thuốc ảnh hưởng creatinin',c5_ckd_prog:'Tiến triển bệnh thận mạn'},unk),
 opt('c5_other','Yếu tố khác'),field('c6_complete','C6 · Mức đầy đủ','1 Đủ|2 Thiếu một phần|3 Không đủ'),opt('c6_missing','Thông tin còn thiếu'),field('c6_unmasked','Vô tình biết nhánh',yn),field('c6_minutes','Số phút','int')]],
 D:['reviewer','D · Thẩm định độc lập',[date('adj_date','Ngày thẩm định'),field('d1_base_ok','D1 · Giá trị nền','1 Phù hợp|2 Cần hiệu chỉnh|3 Không đánh giá được'),opt('d1_base_adj','Nền hiệu chỉnh (µmol/L)','positive'),opt('d1_base_reason','Lý do','1 Bệnh cấp|2 Bệnh thận tiến triển|3 Sai số|4 Khác'),opt('d1_other','Lý do khác'),
 opt('d2_peak','D2 · Đỉnh hợp lệ (µmol/L)','positive'),opt('d2_peak_date','Ngày đỉnh','date'),field('d2_abs48','Tăng trong 48 giờ',yn+'|3 Chưa rõ'),field('d2_recovery','Hồi phục',yn+'|3 Không có mẫu sau đỉnh'),
 ...group({d3_lab_error:'D3 · Lỗi xét nghiệm',d3_nongfr:'Tăng không do giảm lọc',d3_ckd_prog:'Bệnh mạn tiến triển',d3_hospital_acq:'Mắc phải trong viện',d3_outside:'Chỉ có chứng cứ ngoài cơ sở'},yn),
 field('d4_class','D4 · Phân loại',cls),opt('d4_onset_date','Ngày khởi phát','date'),opt('d4_stage','Giai đoạn','1 Giai đoạn 1|2 Giai đoạn 2|3 Giai đoạn 3|-98 Không rõ'),opt('d4_not_reason','Lý do loại','1 Dưới ngưỡng|2 Sai số|3 Không giảm lọc|4 Tiến triển mạn|5 Nội viện|6 Khác'),opt('d4_missing_what','Thiếu thông tin gì')]],
 D5:['arbiter','D5 · Trọng tài',[date('arb_date','Ngày phân xử'),field('d5_class','Phân loại',cls),field('d5_reason','Căn cứ phân xử')]],
 E:['manager','E · Kiểm soát trích lặp',[date('qc_date','Ngày đối chiếu'),field('n_double','Hồ sơ trích lặp','int'),field('n_fields','Số trường so sánh','int'),field('different','Số trường khác nhau','count'),...['Đỉnh creatinin ±5','Nhập viện','Ghi nhận AKI'].flatMap((n,i)=>[opt('k'+i,'Kappa · '+n,'kappa'),opt('p'+i,'Đồng thuận (%) · '+n,'percent')]),field('action','Xử lý')]],
 F:['coordinator','F · Sàng lọc và chấp thuận',[date('index_date','Ngày chỉ số'),field('f_eligible','Đủ điều kiện theo nguồn',yn),
 repeat('attempts','Liên lạc, chỉ lưu mốc và trạng thái',[date('f_try_date','Ngày'),field('f_try_time','Giờ','time'),field('f_try_result','Kết quả','1 Gặp|2 Không nghe|3 Sai số|4 Hẹn lại|5 Từ chối|6 Đã mất hoặc nhập viện')]),
 opt('f_consent','Chấp thuận','1 Lời nói có chứng kiến|2 Văn bản|3 Từ chối'),opt('f_consent_date','Ngày ghi nhận','date'),opt('witness','Mã người chứng kiến','code'),opt('f_refuse_reason','Lý do từ chối'),opt('f_mode','Hình thức','1 Tại cơ sở|2 Điện thoại'),opt('f_respondent','Người trả lời','1 Người bệnh|2 Cùng người chăm sóc|3 Người chăm sóc'),field('f_status','Trạng thái','1 Hoàn tất|2 Một phần|3 Không liên lạc được|4 Từ chối|5 Ngoài cửa sổ')]],
 G:['interviewer','G · Phỏng vấn V2',[date('g12_date','Ngày phỏng vấn'),field('g1_confirm','G1 · Nhớ mốc khám',yn),opt('g1_anchors','Mốc gợi nhớ đã ẩn danh'),
 ...group({g3_joint:'G3 · Đau khớp',g3_back:'Đau lưng hoặc cổ',g3_head:'Đau đầu',g3_tooth:'Đau răng',g3_fever:'Sốt hoặc cúm',g3_gout:'Cơn gút',g3_other:'Đau khác'},ask),
 field('g4_use','G4 · Đơn chỉ số','1 Hết|2 Một phần|3 Không dùng|-98 Không rõ'),opt('g4_days','Số ngày dùng','count'),
 ...group({g5_any:'G5 · Mua thêm',g6_other_clinic:'G6 · Cơ sở khác',g6_leftover:'Còn ở nhà',g6_relative:'Người khác cho',g6_injection:'Tiêm thuốc'},ask),
 ...group(Object.fromEntries(['diclofenac','meloxicam','piroxicam','ibuprofen','celecoxib','etoricoxib','mefenamic','other_nsaid'].map(k=>['g7_'+k,'G7 · '+(k==='other_nsaid'?'NSAID khác':k)])),yn+'|2 Không chắc|-99 Từ chối'),
 field('g8_traditional','G8 · Thuốc cổ truyền',ask),opt('g8_desc','Mô tả'),
 repeat('meds','G9 · Từng sản phẩm ngoài đơn chỉ số',[field('g9_name','Tên thuốc hoặc mô tả'),field('g9_form','Dạng','1 Viên|2 Gói|3 Tiêm|4 Bôi|5 Thuốc tễ|6 Khác'),field('g9_label','Nhãn','1 Có|2 Gói không nhãn|3 Không còn'),field('g9_source','Nguồn','1 Nhà thuốc|2 Cơ sở khác|3 Còn lại|4 Người khác|5 Khác'),field('g9_days','Thời gian','1 1–2 ngày|2 3–7 ngày|3 Trên 7 ngày|-98 Không rõ'),field('g9_last7','7 ngày gần nhất',yn),field('g9_step','Bước nhắc lần đầu','2 Mở|3 Triệu chứng|5 Mua thêm|6 Nguồn khác|7 Thẻ'),field('g9_seen','Căn cứ','1 Trực tiếp|2 Có ảnh|3 Không')]),
 field('g10_any7','G10 · Có dùng thêm trong 7 ngày',ask),field('g11_shown','G11 · Xem thuốc','1 Trực tiếp|2 Ảnh|3 Không còn|4 Từ chối'),field('g12_reliability','G12 · Tin cậy','1 Tốt|2 Chưa chắc|3 Kém'),opt('g12_reason','Lý do'),field('g12_minutes','Số phút','int')]],
 H:['pharmacist','H · Nhận dạng sản phẩm',[date('h_date','Ngày nhận dạng'),repeat('classifications','Đối chiếu theo thứ tự G9',[field('h_ingredient','Hoạt chất hoặc không rõ'),field('h_basis','Căn cứ','1 Vỏ hộp|2 Ảnh|3 Tên|4 Mô tả'),field('h_class','Phân loại','1 NSAID toàn thân|2 NSAID bôi|3 Paracetamol|4 Corticosteroid|5 Không nhận dạng|6 Cổ truyền hoặc không rõ|7 Khác')])]],
 I:['manager','I · Sai khác và thay đổi',[date('change_date','Ngày'),field('field','Biểu mẫu và trường'),field('change','Nội dung thay đổi'),field('reason','Lý do'),field('before_count','Số phiếu đã thu','count'),field('approver','Mã người duyệt','code')]]
};
export function addDate(s,n){return new Date((day(s)+n)*86400000).toISOString().slice(0,10);}
const requireThat=(ok,msg)=>{if(!ok)throw Error(msg);};
function clean(fields,input){
 const out={};
 requireThat(input&&typeof input==='object'&&!Array.isArray(input)&&Object.keys(input).every(k=>fields.some(f=>f.key===k)),'Trường ngoài biểu mẫu.');
 for(const {key,name,type,required,fields:sub} of fields){
  const v=input[key]??'';
  if(type==='repeat'){requireThat(Array.isArray(v)&&v.length<=1000,'Kiểm tra bảng lặp.');out[key]=v.map(r=>clean(sub,r));continue;}
  requireThat(typeof v==='string'&&v.length<=300,'Kiểm tra độ dài dữ liệu.');
  const z=v.trim();if(!z&&!required){out[key]='';continue;}
  const valid=z&&(type.includes('|')?type.split('|').some(a=>a.split(' ')[0]===z):
    type==='code'?codeOk(z):type==='date'?day(z)!==null:type==='time'?/^([01]\d|2[0-3]):[0-5]\d$/.test(z):
    type==='text'?!/(?:\d[. -]?){9}|@/.test(z):type==='int'||type==='count'?/^\d+$/.test(z)&&Number.isSafeInteger(+z)&&+z>=(type==='int'?1:0):
    /^-?\d+(\.\d+)?$/.test(z)&&Number.isFinite(+z)&&(type==='percent'?+z>=0&&+z<=100:type==='kappa'?Math.abs(+z)<=1:+z>0));
  requireThat(valid,'Kiểm tra trường “'+name+'”. Chỉ nhập thông tin đã ẩn danh.');
  out[key]=z;
 }
 return out;
}
export const bucket=c=>['1','2'].includes(c)?'aki':c==='3'?'no_aki':'indeterminate';
export function needsArb(ds){return ds.length===2&&(ds.some(c=>c==='4')||bucket(ds[0])!==bucket(ds[1]));}
export function validateReview(type,values,ctx={}){
 if(!Object.hasOwn(defs,type))throw Error('Phiếu không hợp lệ.');
 const fields=defs[type][2],inWindow=(date,lo=1,hi=30)=>day(date)!==null&&day(date)-day(ctx.index_date)>=lo&&day(date)-day(ctx.index_date)<=hi;
 const v=type==='C'&&values.chart_found==='3'?clean(fields.slice(0,2),{abs_date:values.abs_date,chart_found:'3'}):clean(fields,values);
 const warnings=[];
 if(type==='C'&&v.chart_found!=='3'){
  requireThat(!/ibuprofen|diclofenac|paracetamol|acetaminophen|nsaid|meloxicam|coxib|piroxicam|nhánh điều trị/i.test(JSON.stringify(v)),'Bỏ thông tin phơi nhiễm khỏi phiếu C.');
  for(const x of v.scr){
   requireThat(inWindow(x.scr_date,-365,60),'C2 ngoài cửa sổ −365 đến +60.');
   x.umol=Number((x.scr_value*(x.scr_unit==='2'?88.4:1)).toFixed(6));
   x.relative_day=day(x.scr_date)-day(ctx.index_date);
   if(x.umol<20||x.umol>5000)warnings.push('Kiểm tra lại đơn vị và kết quả creatinin.');
  }
  v.scr_none_fu=!v.scr.some(x=>inWindow(x.scr_date));
  for(const x of v.admissions){
   requireThat(!x.c3_dx_codes||/^[A-Za-z]\d{2}(?:\.[A-Za-z0-9]{1,4})?(?:[ ,;]+[A-Za-z]\d{2}(?:\.[A-Za-z0-9]{1,4})?)*$/.test(x.c3_dx_codes),'C3 chỉ nhận danh sách mã ICD.');
   requireThat(inWindow(x.c3_adm_date)&&(!x.c3_dis_date||day(x.c3_dis_date)>=day(x.c3_adm_date)),'C3 sai ngày vào hoặc ra viện.');
   requireThat(x.c3_dialysis==='1'?day(x.c3_dialysis_date)!==null&&day(x.c3_dialysis_date)>=day(x.c3_adm_date)&&(!x.c3_dis_date||day(x.c3_dialysis_date)<=day(x.c3_dis_date)):!x.c3_dialysis_date,'C3 kiểm tra ngày lọc máu.');
  }
  requireThat((v.c4_any==='1')===(v.external.length>0)&&v.external.every(x=>inWindow(x.c4_date)&&!!x.c4_scr_value===!!x.c4_scr_unit),'Kiểm tra nguồn và đơn vị ở C4.');
  requireThat(v.c6_complete==='1'||v.c6_missing,'C6 cần ghi rõ thông tin còn thiếu.');
 }
 if(type==='D'){
  requireThat(v.d1_base_ok==='2'?v.d1_base_adj&&v.d1_base_reason&&(v.d1_base_reason!=='4'||v.d1_other):!v.d1_base_adj&&!v.d1_base_reason,'Kiểm tra căn cứ và giá trị nền.');
  requireThat(v.d2_peak?inWindow(v.d2_peak_date):!v.d2_peak_date,'D2 cần đủ đỉnh và ngày trong 1–30.');
  const base=v.d1_base_ok==='2'?v.d1_base_adj:v.d1_base_ok==='1'?ctx.scr_base:null;
  v.d2_ratio=v.d2_peak&&base?Number(v.d2_peak)/base:null;
  const pos=bucket(v.d4_class)==='aki';
  requireThat(pos?inWindow(v.d4_onset_date)&&v.d4_stage:!v.d4_onset_date&&!v.d4_stage,'Kiểm tra ngày khởi phát và giai đoạn D4.');
  requireThat((v.d4_class==='3')===!!v.d4_not_reason&&(v.d4_class==='4')===!!v.d4_missing_what,'Kiểm tra lý do phân loại D4.');
 }
 if(type==='E'){
  requireThat(+v.different<=+v.n_fields,'Số trường khác nhau vượt mẫu số.');
  v.error_rate=100*v.different/v.n_fields;
  v.pass=v.error_rate<=5;
  for(let j=0;j<3;j++){const k=v['k'+j],p=v['p'+j];requireThat(k||p,'Cần kappa hoặc % đồng thuận cho từng biến.');v.pass=v.pass&&(+k>=.75||+p>=95);}
 }
 if(type==='F'){
  v.target=addDate(v.index_date,30);
  requireThat(v.attempts.every(a=>day(a.f_try_date)>=day(v.index_date)),'Liên lạc trước ngày chỉ số.');
  const ok=['1','2'].includes(v.f_consent);
  requireThat(!ok||!v.attempts.some(a=>a.f_try_result==='5'),'Người bệnh đã từ chối. Cần rà soát trước khi tiếp tục.');
  requireThat(!ok||v.f_eligible==='1'&&v.f_consent_date&&day(v.f_consent_date)>=day(v.index_date)&&v.f_respondent&&(v.f_consent==='1'?v.f_mode==='2'&&v.witness:v.f_mode==='1'),'Kiểm tra chấp thuận, ngày, hình thức và người chứng kiến.');
  requireThat((v.f_status==='4')===(v.f_consent==='3')&&(!['1','2'].includes(v.f_status)||ok),'Trạng thái F chưa khớp chấp thuận.');
 }
 if(type==='G'){
  requireThat(ctx.consent&&day(v.g12_date)>=day(ctx.consent)&&inWindow(v.g12_date,25,35),'Chưa có chấp thuận hợp lệ hoặc ngoài ngày 25–35.');
  v.f_day=day(v.g12_date)-day(ctx.index_date);
  requireThat(v.g12_reliability!=='3'||v.g12_reason,'G12 cần lý do.');
  requireThat(!['0','1'].includes(v.g10_any7)||(v.g10_any7==='1')===v.meds.some(x=>x.g9_last7==='1'),'Đối chiếu lại G9 và G10.');
  v.meds.forEach((m,i)=>{m.g9_no=i+1;});
 }
 if(type==='H'){
  requireThat(ctx.meds&&ctx.meds.length===v.classifications.length,'Mỗi sản phẩm G9 cần một dòng nhận dạng H.');
  const use=ctx.meds.filter((m,i)=>v.classifications[i].h_class==='1');
  const known=use.filter(m=>m.g9_days!=='-98').sort((a,b)=>b.g9_days-a.g9_days);
  v.v2_nsaid_def=use.length>0;v.v2_nsaid_poss=!use.length&&(!!ctx.uncertain||v.classifications.some(x=>['5','6'].includes(x.h_class)));
  v.v2_cardonly=use.length>0&&use.every(m=>m.g9_step==='7');
  const longest=known.length===use.length?known[0]:null;
  v.v2_days_max=longest?.g9_days??null;
  v.v2_source=longest&&new Set(known.filter(m=>m.g9_days===longest.g9_days).map(m=>m.g9_source)).size===1?longest.g9_source:null;
  v.v2_took_index=ctx.use==='-98'?null:['1','2'].includes(ctx.use);
 }
 return {v,warnings};
}

// Separate append-only research forms. The hospital code key never enters these records.
export const newRegistry=()=>({version:0,entries:[]});
const copies=(registry,key,type)=>registry.entries.filter(a=>a.key===key&&a.type===type);
function contextFor(registry,key,type,actor){
 if(!Object.hasOwn(defs,type))return null;
 const rows=t=>registry.byKey?(registry.byKey.get(key)?.[t]||[]):copies(registry,key,t),first=t=>rows(t)[0]?.v,b=first('B'),f=first('F'),g=first('G');
 const prior=rows(type);
 if(type==='C'&&rows('B')[0]?.actor===actor)return null;
 if(!['E','I'].includes(type)&&prior.some(a=>a.actor===actor))return null;
 if(type==='B'||type==='F')return prior.length?null:{};
 if(type==='E'||type==='I')return {};
 if(type==='C'&&b&&prior.length<(b.double_abstract==='1'?2:1))
  return {batch:b.batch,order:b.order,index_date:b.index_date,scr_base:b.scr_base,start:addDate(b.index_date,-365),end:addDate(b.index_date,60)};
 if(type==='D'||type==='D5'){
  const cs=rows('C'),ds=rows('D');
  if(!b||cs.length!==(b.double_abstract==='1'?2:1)||cs.some(c=>c.actor===actor)||ds.some(d=>d.actor===actor))return null;
  if(type==='D'?ds.length>=2:!needsArb(ds.map(d=>d.v.d4_class))||prior.length)return null;
  // The adjudicator only receives a projected copy. Free text is not forwarded.
  const redact=x=>JSON.parse(JSON.stringify(x,(k,v)=>['scr_note','c3_reason','c3_dx_text','c4_text','c5_other','c6_missing','abs_date','c6_minutes','c6_unmasked'].includes(k)?undefined:v));
  return {batch:b.batch,order:b.order,index_date:b.index_date,scr_base:b.scr_base,abstracts:cs.map(c=>redact(c.v)),
   ...(type==='D5'?{ratings:ds.map(d=>d.v.d4_class)}:{})};
 }
 if(type==='G'&&!prior.length&&rows('F')[0]?.actor!==actor&&f?.f_eligible==='1'&&['1','2'].includes(f.f_status)&&['1','2'].includes(f.f_consent))
   return {index_date:f.index_date,consent:f.f_consent_date,start:addDate(f.index_date,25),end:addDate(f.index_date,35)};
 if(type==='H'&&!prior.length&&g&&rows('G')[0].actor!==actor)
  return {meds:g.meds,uncertain:Object.entries(g).some(([k,x])=>k.startsWith('g7_')&&x==='2'),use:g.g4_use};
 return null;
}
export function worklist(registry,role,actor){
 const tasks=[],blanks=[],byKey=new Map();
 for(const x of registry.entries){
  if(!byKey.has(x.key))byKey.set(x.key,Object.create(null));
  (byKey.get(x.key)[x.type]??=[]).push(x);
 }
 for(const [type,[owner]] of Object.entries(defs)){
  if(owner!==role)continue;
  if(['B','F','E','I'].includes(type)){blanks.push(type);continue;}
  const parent={C:'B',D:'B',D5:'B',G:'F',H:'G'}[type];
  for(const {key} of registry.entries.filter(x=>x.type===parent)){
   const context=contextFor({...registry,byKey},key,type,actor);
   if(context){
    // H only receives the product lines. Derive the remaining flags on submission.
    tasks.push({key,type,context:type==='H'?{meds:context.meds}:context});
   }
  }
 }
 const own=registry.entries.filter(x=>x.actor===actor).slice(-30).reverse().map(x=>({type:x.type,key:x.key,at:x.at,
    note:x.type==='E'?(x.v.pass?'Đạt ngưỡng':'Tập huấn và trích lại lô'):x.type==='F'?'Ngày hẹn '+x.v.target:x.type==='D'&&x.v.d2_ratio?'Tỷ số '+x.v.d2_ratio.toFixed(2):''}));
 return {role,actor,tasks,blanks,own};
}
export function appendReview(registry,role,actor,cmd,demo=false){
 const {type,key,values,ack}=cmd;
 requireThat(typeof type==='string'&&codeOk(actor)&&Object.hasOwn(defs,type)&&defs[type][0]===role,'Không có quyền nhập phiếu này.');
 requireThat(codeOk(key)&&key.startsWith(demo?'SIM-':'')&&(demo||!key.startsWith('SIM-')),'Sai mã phiếu hoặc sai kho.');
 const prefix=demo?key.slice(4):key;
 if(['B','C','D','D5','F','G','H'].includes(type))
  requireThat(new RegExp('^'+(['B','C','D','D5'].includes(type)?'V1':'V2')+'-[a-zA-Z0-9_-]{4,36}$').test(prefix),'Cần mã ngẫu nhiên V1- hoặc V2- và ít nhất 4 ký tự.');
 const ctx=contextFor(registry,key,type,actor);
 requireThat(ctx,'Phiếu chưa đủ điều kiện, đã ghi hoặc cần thành viên độc lập.');
 const {v,warnings}=validateReview(type,values,ctx);
 if(warnings.length&&ack!==true)throw Error(warnings.join(' ')+' Đánh dấu đã kiểm tra để lưu.');
 const entry={type,key,v,actor,at:new Date().toISOString(),version:registry.version+1,confirmed:warnings.length>0};
 return {version:entry.version,entries:[...registry.entries,entry]};
}
