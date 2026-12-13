// A single aggregate report model feeds the live view, printed PDF, DOCX and CSV.
// Never serialize source rows, reviewer information, free text or an analysis packet.
import {analyze} from './engine.mjs';
import {OUTPUTS} from './output-catalog.mjs';
const ok=Number.isFinite,na='—',arr=v=>Array.isArray(v)?v:v==null?[]:[v];
const fmt=(v,d=0)=>ok(v)?v.toLocaleString('vi-VN',{minimumFractionDigits:d,maximumFractionDigits:d}):na;
const pct=v=>ok(v)?fmt(100*v,2)+'%':na;
const rate=(a,b)=>ok(a)&&b>0?fmt(a)+'/'+fmt(b)+' ('+pct(a/b)+')':na;
const ci=(v,scale=1,d=2)=>!ok(v?.estimate)?na:fmt(v.estimate*scale,d)+' '+interval(v.ci??[v.lower,v.upper],scale,d);
const interval=(v,scale=1,d=2)=>Array.isArray(v)&&v.length===2&&v.every(ok)?'('+v.map(x=>fmt(x*scale,d)).join(' đến ')+')':'(thiếu KTC)';
const avg=v=>v.length&&v.every(ok)?v.reduce((a,b)=>a+b,0)/v.length:null;
const labels={age75:'Tuổi ≥75',egfr60:'eGFR dưới 60',age:'Tuổi',sex:'Giới',insurance:'Bảo hiểm',clinic:'Phòng khám',specialty:'Chuyên khoa',year:'Năm',egfr:'eGFR nền',potassium:'Kali nền',proteinuria:'Protein niệu',prior_aki:'Tiền sử AKI',diabetes:'Đái tháo đường',heart_failure:'Suy tim',coronary:'Bệnh mạch vành',cerebrovascular:'Bệnh mạch não',liver:'Bệnh gan',copd:'COPD',gout:'Gút',cancer:'Ung thư',sbp:'Huyết áp tâm thu',ace_arb:'ACEi/ARB',diuretic_class:'Loại lợi tiểu',visits365:'Lượt khám ngoại trú',scr365:'Số ngày đo creatinine',admissions365:'Số lần nhập viện',indication:'Chỉ định',contrast7:'Cản quang',aki_creat:'AKI theo creatinine',aki_stage2:'AKI giai đoạn ≥ 2',hospital_aki:'Nhập viện có mã AKI',primary_admission:'AKI là chẩn đoán chính',acute_dialysis:'Lọc máu cấp',hyperkalemia:'Tăng kali máu',aki14:'AKI 14 ngày',aki90:'AKI 90 ngày',nc_lab:'Xét nghiệm khác',nc_care:'Hành vi tìm chăm sóc',nc_prior:'Tăng creatinine trước chỉ số',pc_gi:'Xuất huyết tiêu hóa trên',complete_cases:'Đủ hiệp biến',tested_only:'Có xét nghiệm',exclude_day1_2:'Loại AKI ngày 1–2',testing_weighted:'Trọng số xét nghiệm',systemic:'NSAID toàn thân',topical:'NSAID bôi',paracetamol:'Paracetamol',death_inhosp30:'Tử vong ghi nhận trong viện'};
const name=k=>Object.hasOwn(labels,k)?labels[k]:k;
const refs=[
 ['Lapi và cs. (BMJ, 2013)','30 ngày đầu dùng phối hợp ba thuốc. Tỷ số tốc độ 1,82 (KTC 95% 1,35 đến 2,46).','PMID 23299844'],
 ['Dreischulte và cs. (Kidney International, 2015)','AKI với creatinine tăng ít nhất 50% so với nền. Tỷ số tốc độ hiệu chỉnh của phối hợp ba thuốc 1,64 (1,25 đến 2,14).','PMID 25874600'],
 ['Calvo và cs. (Pharmacoepidemiology and Drug Safety, 2023)','Nhập viện do AKI. Định nghĩa phơi nhiễm gồm cả metamizole. OR hiệu chỉnh 1,36 (1,32 đến 1,40).','PMID 36960493']
];
const hold={dictionary:'Cần từ điển mã và xác nhận của cơ sở',deviation:'Cần nhật ký sai khác đã duyệt',interaction:'Thiếu ba quần thể đối chiếu và mô hình tương tác',nested:'Chờ tập nguy cơ B1–B3 được kiểm tra độc lập',bBaseline:'Chờ số liệu các bộ bắt cặp',bDuration:'Chờ thời gian dùng và phân tầng phơi nhiễm',qba:'Cần phân phối V1/V2 đã duyệt',tipping:'Chưa có tham số điểm lật',validationFlow:'Chờ sổ lấy mẫu, mời và xác thực',subgroups:'Chưa đủ mô hình từng tầng',main:'Thiếu mô hình ước lượng được',topical:'Cần đủ hai nhánh và mô hình riêng'};
const effHeaders=['Kết cục','Toàn thân n/N','Chứng n/N','Nguy cơ 1','Nguy cơ 0','RR (KTC 95%)','RD/1.000 (KTC 95%)'];
const eff=(title,e)=>[title,rate(e?.events1,e?.n1),rate(e?.events0,e?.n0),pct(e?.risk1),pct(e?.risk0),ci(e?.rr),ci(e?.rd,1000,1)];
function allowed(r,s,version){
 if(!r||r.schema!=='TW-analysis-1'||r.source_version!==version||!s.sap_ref||!s.registration_ref||r.sap_ref!==s.sap_ref||r.registration_ref!==s.registration_ref||!r.source_hash||!r.config_hash||!r.implementation_hash)return 0;
 if(r.stage==='diagnostics'&&r.release_stage===3)return 3;
 if(r.stage==='final'&&s.locked===true&&s.diagnostic_ref&&['pass','moderate','fail'].includes(r.diagnostic_grade)&&[4,5].includes(r.release_stage))return r.release_stage;
 return 0;
}
function controlReadout(c){
 const neg=['nc_lab','nc_care','nc_prior'].map(k=>c?.[k]?.rr);
 const pos=['hyperkalemia','pc_gi'].map(k=>c?.[k]?.rr);
 const outside=neg.filter(x=>ok(x?.estimate)&&(x.estimate<.8||x.estimate>1.2)).length;
 const broad=neg.filter(x=>x?.upper>1.5).length;
 const adverse=outside>1||pos.some(x=>ok(x?.estimate)&&x.estimate<1);
 const incomplete=[...neg,...pos].some(x=>![x?.estimate,x?.lower,x?.upper].every(ok))||pos.some(x=>x?.estimate===1);
 const line=adverse?'Nhiều miền chứng âm lệch hoặc có chứng dương ngược chiều. Chỉ nên dùng kết quả để hình thành giả thuyết.':outside?'Một miền chứng âm nằm ngoài khoảng 0,8–1,2. Cần rà soát theo mục 7 của đề cương và chạy lại bước 1–3.':incomplete?'Chưa đủ ước lượng và độ chính xác để đánh giá các chứng.':'Các chứng âm nằm trong khoảng 0,8–1,2 và các chứng dương cùng chiều dự kiến.';
 return {clear:!adverse&&!incomplete&&!outside,line:line+(broad?' Có '+broad+' chứng âm với cận trên KTC vượt 1,5, chưa đủ chính xác để loại trừ sai lệch.':'')};
}
function interpret(main,boot,disc){
 const {rr,rd}=main;
 if(![rr?.estimate,rr?.lower,rr?.upper,rd?.estimate,rd?.lower,rd?.upper].every(ok)){
  disc.push('Chưa ước lượng được đầy đủ RR, RD và khoảng tin cậy. Kiểm tra số biến cố ở cả hai nhóm và độ ổn định của mô hình.');return;
 }
 let lo=rr.lower,hi=rr.upper,dl=rd.lower,du=rd.upper;
 const valid=boot?.status==='available'&&[boot.rr_ci,boot.rd_ci].every(a=>Array.isArray(a)&&a.length===2&&a.every(ok));
 if(valid){
  const compare=(a,b,q)=>Math.abs(q[1]-q[0]-(b-a))>.1*(b-a);
  const rrDiff=compare(lo,hi,boot.rr_ci),rdDiff=compare(dl,du,boot.rd_ci);
  if(rrDiff||rdDiff)disc.push('Hai cách tính KTC chênh quá 10% về độ rộng ở '+[rrDiff?'RR':'',rdDiff?'RD':''].filter(Boolean).join(' và ')+'. Đoạn diễn giải dùng khoảng rộng hơn cho chỉ số liên quan.');
  if(rrDiff&&boot.rr_ci[1]-boot.rr_ci[0]>hi-lo)[lo,hi]=boot.rr_ci;
  if(rdDiff&&boot.rd_ci[1]-boot.rd_ci[0]>du-dl)[dl,du]=boot.rd_ci;
 }else disc.push('Chưa có khoảng bootstrap đạt điều kiện đối chiếu. Ước lượng còn chờ kiểm tra độ ổn định.');
 const result=lo>1&&dl>0?'Hai thang đo đều gợi ý nguy cơ AKI ghi nhận cao hơn ở nhóm NSAID toàn thân.':hi<1&&du<0?'Hai thang đo đều gợi ý nguy cơ AKI ghi nhận thấp hơn ở nhóm NSAID toàn thân. Cần xem xét khả năng bác sĩ tránh dùng NSAID cho người có nguy cơ nền cao.':'Các khoảng tin cậy chưa cùng xác định một hướng khác biệt. Dữ liệu chưa chứng minh hai chiến lược tương đương.';
 disc.push(result+' RR '+fmt(rr.estimate,2)+' '+interval([lo,hi])+'. Mức chênh ước tính là '+fmt(rd.estimate*1000,1)+' ca trên 1.000 người '+interval([dl,du],1000,1)+'. Mối liên quan này áp dụng cho quần thể có đặc điểm chồng lấp, với paracetamol là nhóm chứng hoạt tính.');
 if(dl>0&&rd.lower>0&&rd.estimate>0&&valid)disc.push('Nghịch đảo chênh lệch nguy cơ tương ứng khoảng '+fmt(1/rd.estimate,1)+' người cho mỗi ca AKI ghi nhận tăng thêm trong 30 ngày. Diễn giải NNH theo nghĩa nhân quả đòi hỏi các giả định về nhiễu và đo lường.');
}
export function studyReport(data,{version=0,result=null,demo=false,at=''}={}){
 const a=analyze(data,{demo}),s=data.settings,stage=demo?0:allowed(result,s,version),r=stage?result:null;
 const notes=[],discussion=[],tables=[],coverage=new Map(),todo=[];
 const add=(id,title,cols,rows,caption='',graph='')=>{
  if(!rows.length)return;
  tables.push({id,title,cols,rows,caption,graph});
  for(const code of id.split(' · '))coverage.set(code,'Có số liệu hoặc mô tả, cần đối chiếu');
 };
 const populated=a.patients>0,ready=populated&&a.configured;
 if(!populated)notes.push('Sổ đang trống. Chưa có người bệnh để phân tích.');
 else notes.push('Sổ có '+fmt(a.patients)+' người bệnh, '+fmt(a.rows.visits)+' lượt khám, '+fmt(a.rows.prescriptions)+' dòng thuốc và '+fmt(a.rows.labs)+' kết quả xét nghiệm.');
 if(!populated)todo.push('Thêm người bệnh hoặc nhập bộ HIS ở mục Nhập từ HIS.');
 if(!a.configured)todo.push('Điền ngày bắt đầu, ngày kết thúc và ngày dữ liệu đã đủ trong Thiết lập.');
 if(result&&!stage)todo.push('Kết quả không khớp phiên bản hoặc thiếu điều kiện mở. Đã loại khỏi bản thảo.');
 const q=a.readiness;
 if(ready){
  notes.push('Từ '+s.study_start+' đến '+s.study_end+', có '+fmt(a.candidates)+' đợt ứng viên ở '+fmt(q.peopleWithCandidate)+' người. Sau sàng lọc, '+fmt(a.selected)+' người có đợt đầu đủ tiêu chuẩn. Trong đó '+fmt(a.primary)+' người thuộc so sánh chính.');
  if(a.complete)notes.push('Trong '+fmt(a.complete)+' người đánh giá được ở hai nhóm chính, ghi nhận '+fmt(a.events)+' trường hợp AKI trong 30 ngày ('+pct(a.events/a.complete)+' gộp). Có '+rate(a.tests,a.complete)+' người có xét nghiệm creatinine đủ điều kiện trong ngày 1–30.');
  else notes.push('Chưa có người đủ điều kiện đánh giá AKI 30 ngày. Tỷ lệ AKI hiện chưa tính được.');
  if(a.pending)todo.push('Đối chiếu '+fmt(a.pending)+' đợt còn chờ xét tiêu chuẩn.');
  if(q.unreviewed)todo.push('Xác minh phiếu A và hiệp biến tại ngày chỉ số cho '+fmt(q.unreviewed)+' người trong so sánh chính.');
  if(a.followupPending)todo.push('Kiểm tra ngày dữ liệu đủ và bổ sung thời gian theo dõi cho '+fmt(a.followupPending)+' người trong so sánh chính.');
  if(a.outcomePending)todo.push('Rà giờ lấy mẫu, thời điểm nhập viện và nơi xét nghiệm cho '+fmt(a.outcomePending)+' người chưa xác định kết cục.');
  if(!a.candidates)todo.push('Đối chiếu ngày kê và phân nhóm thuốc giảm đau. Chưa có đợt ứng viên trong kỳ.');
  if(!a.counts.systemic||!a.counts.paracetamol)todo.push('Chưa có đủ người ở cả hai nhóm NSAID toàn thân và paracetamol đơn thuần.');
  add('Hình 2','Sàng lọc đợt kê đơn',['Bước','Số lượng'],[['Đợt ứng viên',a.candidates],['Loại theo lý do đầu tiên',a.excluded],['Còn chờ',a.pending],['Đợt đủ điều kiện sau đợt đầu',a.later],['Đợt đầu đủ tiêu chuẩn',a.selected],['Thuộc so sánh chính',a.primary],['Đánh giá được kết cục',a.complete]],'Đếm theo đợt đến bước chọn đợt đầu tiên, sau đó đếm theo người. Số sơ bộ từ sổ đã lưu.','bars');
  add('Sàng lọc','Lý do loại hoặc chờ',['Trạng thái','Lý do đầu tiên','Số đợt'],[...Object.entries(a.exclusions).map(([k,v])=>['Loại',k,v]),...Object.entries(a.pendingReasons).map(([k,v])=>['Chờ',k,v])]);
  add('Phân bổ','Đợt đầu được chọn',['Chiến lược','Số người'],[['NSAID toàn thân',a.counts.systemic],['Paracetamol đơn thuần',a.counts.paracetamol],['NSAID bôi đơn thuần',a.counts.topical],['Paracetamol và NSAID bôi',a.counts.combined_topical_para]],'Phân bổ ban đầu, chưa dùng để suy ra nguy cơ theo chiến lược.');
  add('Bảng S14','Thiếu creatinine nền',['Tiêu chí','Số đợt'],[['Thiếu nền trong mọi đợt ứng viên',q.missingBaseline],['Thiếu nền là lý do loại đầu tiên',a.exclusions['Thiếu creatinine nền']||0]],'Đợt có thể vi phạm nhiều tiêu chuẩn. Chưa so sánh đặc điểm giữa các nhóm bị loại.');
  if(q.missingBaseline)discussion.push('Có '+rate(q.missingBaseline,a.candidates)+' đợt thiếu creatinine nền. Yêu cầu phải có xét nghiệm nền có thể làm tăng tỷ trọng người được theo dõi thường xuyên, hạn chế khả năng khái quát cho toàn bộ người bệnh ngoại trú.');
  if(a.complete){
   if(a.noRecorded)discussion.push('Ở '+rate(a.noRecorded,a.complete)+' người, hệ thống không ghi nhận xét nghiệm creatinine đủ điều kiện hay nhập viện có mã AKI trong cửa sổ theo dõi. Quy ước xếp các trường hợp này vào nhóm không ghi nhận AKI có thể bỏ sót biến cố, đặc biệt nếu người bệnh đi khám ở cơ sở khác.');
   if(!a.events)discussion.push('Chưa ghi nhận biến cố ở những người đã đánh giá được. Số đếm bằng 0 chưa đủ để kết luận an toàn.');
   if(a.events<215)discussion.push('Còn thiếu '+fmt(215-a.events)+' biến cố so với mốc 215 trong kịch bản phân bổ 1:2 của đề cương. Cần xem xét kéo dài kỳ trích trước khi mở kết cục, hoặc nêu rõ hạn chế về lực mẫu nếu không thể kéo dài.');
   else discussion.push('Số biến cố gộp đã đạt mốc 215 của kịch bản phân bổ 1:2. Cần xem thêm phân bổ thực tế, cỡ mẫu hiệu dụng và độ rộng khoảng tin cậy.');
  }
 }
 if(populated){
  add('Kiểm tra','Dữ liệu cần đối chiếu',['Nội dung','Số lượng'],[['Người chưa có lượt khám',q.noVisit],['Người chưa có dòng thuốc',q.noRx],['Dòng thuốc chưa phân nhóm',a.unknownDrugs],['Dòng thuốc thiếu số ngày',a.assumedDays],['Creatinine nội trú thiếu giờ',a.inpatientTimeUnclear]],'Các dòng thiếu số ngày kê đang được quy ước 30 ngày khi xét độ phủ.');
  if(a.unknownDrugs||a.assumedDays)discussion.push('Có '+fmt(a.unknownDrugs)+' dòng thuốc chưa phân nhóm và '+fmt(a.assumedDays)+' dòng thiếu số ngày kê. Cần kiểm tra độ phủ thuốc nền và khoảng rửa trôi vì sai lệch ở hai bước này có thể thay đổi đoàn hệ.');
 }
 const d=r?.primary?.diagnostics;
 if(!stage&&ready)todo.push('Để phân tích hiệu chỉnh, chuyển đúng sổ đã lưu cho người phụ trách phân tích tại cơ sở, kèm cấu hình SAP đã duyệt.');
 if(stage===3)todo.push('Thống kê viên rà soát cân bằng, xét nghiệm và các chứng trước khi xác nhận khóa phiên bản này.');
 if(stage<4&&ready)discussion.push('Số liệu gộp chỉ phản ánh tính khả thi và khả năng ghi nhận biến cố. Chưa thể so sánh nguy cơ giữa hai chiến lược kê đơn.');
 if(d)diagnostics(d,r,add,discussion);
 if(stage>=4)effects(r,add,notes,discussion,todo);
 if(stage===5)late(r,add,discussion);
 if(ready)discussion.push('Mức độ đau, mất nước, sử dụng thuốc ngoài đơn và lựa chọn kê đơn theo chức năng thận có thể khác nhau giữa các nhóm. Cần đối chiếu các yếu tố này với hồ sơ nguồn trước khi giải thích mối liên quan.');
 if(stage>=4&&ok(r.primary?.main?.rr?.estimate)){
  const rr=r.primary.main.rr.estimate;
  discussion.push((rr>1?'Ước lượng điểm của nghiên cứu cùng hướng với tín hiệu tăng trong phân tích 30 ngày đầu của Lapi và cộng sự.':rr<1?'Ước lượng điểm có chiều ngược với tín hiệu tăng trong phân tích 30 ngày đầu của Lapi và cộng sự.':'Ước lượng điểm bằng 1, trong khi Lapi và cộng sự ghi nhận tỷ số tốc độ trên 1.')+' Nghiên cứu hiện tại so sánh trực tiếp với paracetamol, còn Lapi sử dụng thiết kế bệnh–chứng lồng. Khác biệt nhóm đối chứng và thước đo khiến việc so sánh độ lớn trực tiếp không phù hợp. Kết cục dựa vào creatinine của Dreischulte và nhập viện của Calvo là hai nguồn đối chiếu riêng cho từng thành phần AKI.');
 }
 add('Hình 1','Cửa sổ theo ngày kê đơn chỉ số',['Nội dung','Ngày'],[['Bệnh nền','−365 đến 0'],['Creatinine dự phòng','−365 đến −91'],['Thuốc nền ổn định','−180 đến 0'],['Rửa trôi','−90 đến −1'],['Creatinine ưu tiên','−90 đến −8'],['AKI hiện hữu','−7 đến 0'],['Khởi trị','0'],['Theo dõi chính','1 đến 30']]);
 add('Bảng S4','Thiết kế đoàn hệ',['Thành phần','Cách thực hiện'],[['Đối tượng','Người lớn điều trị ngoại trú dùng ổn định ACEi hoặc ARB kèm lợi tiểu'],['Thời điểm 0','Đợt khởi trị đủ tiêu chuẩn đầu tiên'],['So sánh chính','NSAID toàn thân so với paracetamol đơn thuần'],['Kết cục','AKI theo creatinine hoặc mã nhập viện trong ngày 1–30'],['Ước lượng dự kiến','Nguy cơ, tỷ số nguy cơ và hiệu số nguy cơ sau trọng số chồng lấp']]);
 add('Hình S3','Thiết kế bệnh–chứng lồng',['Trình tự','Quy tắc'],[['Đoàn hệ nguồn','Tách khỏi so sánh chính phần A'],['Xác định ca','B1 kết hợp, B2 nhập viện, B3 creatinine'],['Chọn chứng','Lấy từ tập còn nguy cơ tại từng ngày chỉ số'],['Mô hình','Logistic có điều kiện theo bộ bắt cặp']],'Sơ đồ phương pháp, chờ xác minh độc lập tập nguy cơ.');
 if(s.dictionary_ref)add('Bảng S5','Nhóm thuốc trong dữ liệu nguồn',['Mã nhóm đã ánh xạ','Số dòng kê'],Object.entries(data.tables.prescriptions.reduce((m,row)=>{m[row.group]=(m[row.group]||0)+1;return m;},{})),'Số đếm theo nhóm. Đối chiếu mã và phiên bản từ điển tại cơ sở trước khi sử dụng.');
 const catalogue=OUTPUTS.map(([id,title,required,key])=>[id,title,required,coverage.get(id)||(stage<required?'Chờ giai đoạn '+required:hold[key]||'Chưa có đủ đầu vào hoặc ước lượng hợp lệ')]);
 return {version,at,stage,demo,populated,ready,title:'Khởi trị NSAID toàn thân và tổn thương thận cấp trong 30 ngày ở người bệnh ngoại trú',notes,discussion,todo,tables,catalogue,refs,
 method:'Đoàn hệ hồi cứu người mới dùng thuốc tại Bệnh viện Đa khoa Đồng Nai. Đề cương 1.4, SAP 1.2. Mỗi người đóng góp đợt đầu đủ tiêu chuẩn. Creatinine nền lấy trung vị trong ngày −90 đến −8, dự phòng ngày −365 đến −91. '+(d?'Phân tích với trọng số chồng lấp. Số bộ dữ liệu phân tích là '+fmt(d.imputations)+'.':'Các số đếm hiện thời chưa hiệu chỉnh.'),
 provenance:r?[['Thời điểm chạy',r.generated_at],['Dữ liệu',r.source_hash],['Cấu hình',r.config_hash],['Mã phân tích',r.implementation_hash],['Nguồn bổ sung',r.additional_inputs_hash]].filter(row=>row[1]):[],
 status:!populated?'Chưa có hồ sơ':!ready?'Chờ thiết lập':stage===0?'Khả thi · Số liệu gộp':stage===3?'Chẩn đoán sai lệch':stage===4?'Phân tích chính':'Phân tích mở rộng'};
}
function diagnostics(d,r,add,disc){
 const checks=controlReadout(d.controls),t=d.testing||{},b=arr(d.balance);
 const group=arr(d.baseline);
 const describe=v=>Array.isArray(v)&&v.length===3?fmt(v[1],1)+' ('+fmt(v[0],1)+'–'+fmt(v[2],1)+')':pct(v);
 add('Bảng 1','Đặc điểm người bệnh trước và sau trọng số',['Đặc điểm','Toàn thân','Paracetamol','SMD','Toàn thân OW','Paracetamol OW'],
 group.map(v=>[name(v.variable)+(v.level?' · '+v.level:''),describe(v.raw1),describe(v.raw0),fmt(v.smd,3),describe(v.ow1),describe(v.ow0)]),'Trung vị (Q1–Q3) hoặc tỷ lệ. OW là trọng số chồng lấp. Giá trị mô tả lấy trung bình qua các bộ điền khuyết.');
 add('Bảng S1','Cỡ mẫu hiệu dụng theo bộ dữ liệu',['Tập','Bộ','Toàn thân','Chứng'],[['A chính',b],['A bôi',arr(r.topical?.diagnostics?.balance)]].flatMap(([k,bs])=>bs.map((x,i)=>[k,i+1,fmt(x.ess1,1),fmt(x.ess0,1)])));
 add('Bảng S2','Thiếu dữ liệu trước điền khuyết',['Biến','Toàn thân','Paracetamol'],arr(d.missingness).map(x=>[name(x.variable),pct(x.systemic),pct(x.control)]));
 const ps=b[0]?.ps_hist;
 if(ps?.breaks)add('Hình S1','Phân bố điểm xu hướng',['Khoảng','Toàn thân','Paracetamol'],ps.breaks.slice(1).map((x,i)=>[fmt(ps.breaks[i],1)+' – '+fmt(x,1),fmt(avg(b.map(k=>k.ps_hist.systemic[i])),1),fmt(avg(b.map(k=>k.ps_hist.control[i])),1)]),'Số người trung bình trong mỗi khoảng qua các bộ điền khuyết.');
 const max=vs=>vs.length&&vs.every(ok)?Math.max(...vs):null;
 add('Hình S2','Cân bằng ngoài mô hình',['Số hạng','Trước |SMD|','Sau |SMD|','Lớn nhất sau'],Object.keys(b[0]?.balance||{}).map(k=>{
  const abs=j=>b.map(v=>{const x=v.balance[k]?.[j]?.smd;return ok(x)?Math.abs(x):null;});
  return [k,fmt(avg(abs('before')),3),fmt(avg(abs('after')),3),fmt(max(abs('after')),3)];
 }),'Giá trị trung bình và tối đa qua các bộ dữ liệu.');
 if(t.weighted){
  add('Bảng 2','Khả năng ghi nhận xét nghiệm',['Chỉ số','Toàn thân','Paracetamol','RR (KTC 95%)','Chênh điểm % (KTC 95%)'],[['Ngày 1–30 thô',pct(t.unweighted_systemic),pct(t.unweighted_control),na,na],...[[t.weighted,'Ngày 1–30 OW'],[t.tested14,'Ngày 1–14 OW'],[t.any_info,'Có thông tin theo dõi OW']].map(([z,n])=>[n,pct(z?.risk1),pct(z?.risk0),ci(z?.rr),ci(z?.rd,100,2)])]);
  const delta=t.weighted.rd?.estimate,ratio=t.weighted.rr?.estimate;
  disc.push('Sau trọng số, tỷ lệ xét nghiệm creatinine từ ngày 1 đến 30 là '+pct(t.weighted.risk1)+' ở nhóm NSAID toàn thân và '+pct(t.weighted.risk0)+' ở nhóm paracetamol. '+(!ok(delta)||!ok(ratio)?'Chưa đủ căn cứ đánh giá chênh lệch xét nghiệm.':Math.abs(delta)>.05||ratio<.8||ratio>1.25?'Chênh lệch vượt ngưỡng theo SAP. Cần đặt kết quả nhập viện và kịch bản trọng số xét nghiệm cạnh ước lượng chính để đánh giá sai lệch phát hiện.':'Chưa vượt ngưỡng cảnh báo của SAP. Triệu chứng có thể vẫn ảnh hưởng đến quyết định chỉ định xét nghiệm.'));
 }
 add('Hình S4','Ngày xét nghiệm creatinine đầu tiên',['Ngày','Toàn thân','Paracetamol'],arr(d.test_days).map(v=>[v.day,v.systemic,v.control]),'Số người được xét nghiệm lần đầu trong mỗi ngày. Không tính những người không có xét nghiệm.');
 add('Bảng 5','Chứng âm và chứng dương',effHeaders,['nc_lab','nc_care','nc_prior','hyperkalemia','pc_gi'].map(k=>eff(name(k),d.controls?.[k])),'Chứng âm ở ba dòng đầu. Hai dòng cuối là chứng dương. Nhóm chứng là paracetamol.');
 disc.push(checks.line);
 if(arr(d.residual_imbalance).length)disc.push('Còn '+arr(d.residual_imbalance).length+' số hạng ngoài mô hình chưa đạt tiêu chí cân bằng. Cần đánh giá nhiễu còn dư và đối chiếu các vòng điều chỉnh.');
}
function effects(r,add,notes,disc,todo){
 const p=r.primary||{},m=p.main,d=p.diagnostics||{},boot=p.bootstrap;
 if(!m){todo.push('Mô hình chính chưa trả kết quả. Đối chiếu số người, hiệp biến và độ chồng lấp của hai nhóm.');return;}
 const primary=p.confirmatory===true&&r.diagnostic_grade==='pass'&&controlReadout(d.controls).clear&&!arr(d.residual_imbalance).length&&boot?.status==='available'&&[m.rr?.estimate,m.rr?.lower,m.rr?.upper,m.rd?.estimate,m.rd?.lower,m.rd?.upper].every(ok);
 notes.push('Tỷ lệ AKI 30 ngày sau trọng số là '+pct(m.risk1)+' ở nhóm NSAID toàn thân và '+pct(m.risk0)+' ở nhóm paracetamol. RR '+ci(m.rr)+'. RD '+ci(m.rd,1000,1)+' ca trên 1.000 người. Khoảng trong ngoặc là KTC 95%.');
 if(!primary)disc.push('Kết quả chính chỉ dùng để thăm dò hoặc đang chờ đối chiếu. Kiểm tra mức đánh giá chứng, cân bằng hiệp biến và độ ổn định bootstrap trước khi kết luận.');
 interpret(m,boot,disc);
 add('Bảng 3','AKI và kết cục phụ',effHeaders,[eff('AKI 30 ngày',m),...Object.entries(p.secondary||{}).map(([k,v])=>eff(name(k),v))],'n/N là số liệu thô. Nguy cơ và các hiệu ứng dùng trọng số. Nhóm 1 dùng NSAID toàn thân, nhóm 0 dùng paracetamol. '+(primary?'Chỉ dòng đầu là phân tích khẳng định theo SAP.':'Phân tích chính cần rà soát.')+' Kết cục phụ mang tính thăm dò. Dấu gạch ngang chỉ số chưa ước lượng được.');
 if(boot)add('Độ chính xác','Đối chiếu hai cách tính KTC 95%',['Chỉ số','Ước lượng và KTC sandwich','KTC bootstrap'],[['RR',ci(m.rr),interval(boot.rr_ci)],['RD trên 1.000',ci(m.rd,1000,1),interval(boot.rd_ci,1000,1)]],'Số lần lặp thành công '+rate(boot.successful,boot.requested)+'.');
 const f=p.followup;
 if(f){
  for(const [type,k] of [['điều trị ban đầu',f.curve],['theo phác đồ',f.per_protocol?.curve]])if(arr(k).length)add('Hình 3','Tần suất tích lũy AKI theo '+type,['Ngày','Toàn thân','Paracetamol'],k.map(z=>[z.day,pct(z.systemic),pct(z.control)]),'Nguy cơ tích lũy có trọng số.','curve');
  if(f.per_protocol?.rr||ok(f.cox?.estimate))add('Theo dõi','Phân tích bổ sung',['Phương pháp','Ước lượng (KTC 95%)'],[['HR từ Cox',ci(f.cox)],['RR theo phác đồ',ci(f.per_protocol?.rr)],['RD theo phác đồ trên 1.000',ci(f.per_protocol?.rd,1000,1)]],'HR và RR là hai thước đo khác nhau.');
 }
 if(r.topical?.main)add('Bảng S7','So sánh thăm dò với NSAID bôi',effHeaders,[eff('AKI 30 ngày',r.topical.main)],'Nhóm 0 trong bảng này dùng NSAID bôi.');
 const groups=arr(p.groups);
 add('Bảng S9','Phân nhóm thăm dò',effHeaders,groups.map(x=>x.effect?eff(x.label,x.effect):[x.label,rate(x.e1,x.n1),rate(x.e0,x.n0),na,na,na,na]),'Tầng có dưới 10 biến cố mỗi nhánh hoặc chưa có mô hình phù hợp chỉ trình bày mô tả. Các tương tác cần đối chiếu độc lập.');
 add('Bảng S9','Tương tác trên hai thang đo',['Tầng','Tham chiếu','Tỷ số hai RR (KTC 95%)','Chênh RD/1.000 (KTC 95%)'],groups.filter(x=>x.interaction).map(x=>[x.label,x.interaction.reference,ci(x.interaction.ratio),ci(x.interaction.difference,1000,1)]),'Các tầng độc lập có nhóm tham chiếu trong cấu hình SAP. Không áp dụng cho nhóm dùng chung chứng.');
 forest('Hình 4','Phân nhóm',groups.filter(g=>g.effect).map(g=>[g.label,g.effect]),add);
 if(p.followup_counts)add('Bảng S6','Theo dõi đến 30 ngày',['Chỉ số','Toàn thân','Paracetamol'],arr(p.followup_counts).map(x=>[x.label,x.systemic,x.control]),'Số đếm theo chỉ báo. Có thể trùng người giữa các hàng.');
}
function forest(id,title,rows,add){
 const set=rows.filter(([,e])=>e?.rr?.lower>0&&ok(e.rr.upper)&&e.rr.estimate>0);
 if(!set.length)return;
 add(id,title,['Tập','N','Biến cố','RR','Cận dưới','Cận trên'],set.map(([k,e])=>[k,fmt(e.n1+e.n0),fmt(e.events1+e.events0),fmt(e.rr.estimate,2),fmt(e.rr.lower,2),fmt(e.rr.upper,2)]),'KTC 95% trên thang log. RR trên 1 nghiêng về nguy cơ cao hơn ở nhóm NSAID toàn thân.',{forest:set.map(([k,e])=>[k,e.rr.estimate,e.rr.lower,e.rr.upper])});
}
function late(r,add,disc){
 const p=r.primary||{},s=p.sensitivity||{};
 const list=['complete_cases','tested_only','exclude_day1_2','aki90'].filter(k=>s[k]).map(k=>[name(k),s[k]]);
 const tw=s.testing_weighted;
 if(tw)list.push([name('testing_weighted'),{rr:{estimate:tw.rr,ci:tw.rr_ci},rd:{estimate:tw.rd,ci:tw.rd_ci}}]);
 add('Bảng 4','Kịch bản độ nhạy',effHeaders,list.map(([k,e])=>eff(k,e)),'Kịch bản thăm dò. Các thông số không ước lượng được để trống bằng dấu gạch ngang.');
 forest('Hình S5','Độ nhạy của tỷ số nguy cơ',[['Chính',p.main],...list],add);
 const a=arr(r.validation?.arms);
 const wilson=x=>x?rate(x.k,x.n)+' '+interval([x.lower,x.upper],100,1):na;
 if(a.some(z=>z.positiveReviewed+z.negativeReviewed+z.noReference>0))add('Bảng S12','Đối chiếu V1',['Nhánh','PPV','AKI trong âm có thông tin','Thiếu chuẩn'],a.map(z=>[name(z.arm),wilson(z.ppv),wilson(z.reviewedNegativeAkiFraction),z.noReference]),'KTC Wilson theo %. Chỉ áp dụng cho mẫu được xác minh, chưa suy ra độ nhạy toàn quần thể.');
 if(a.some(z=>z.interviews>0))add('Bảng S13','Phơi nhiễm ngoài đơn V2',['Nhánh','Hoàn tất','NSAID ngoài đơn','Chưa rõ'],a.map(z=>[name(z.arm),z.interviews,wilson(z.outsideNsaid),z.outsideNsaidUnknown]),'KTC Wilson theo %. Mẫu số của tỷ lệ chỉ gồm câu trả lời xác định.');
 if(r.validation?.issues?.length||r.validation?.unlinkedV1||r.validation?.unlinkedV2)disc.push('Còn phiếu xác thực trùng hoặc không ghép được nhánh. Cần kiểm tra sổ lấy mẫu trước khi diễn giải V1/V2.');
 const q=r.qba;
 const sims=[['Sai phân loại AKI',q?.predictive_values],...Object.entries(q?.otc||{}).map(([key,v])=>['Ngoài đơn · '+key,v])].filter(([,z])=>z?.interval);
 add('Bảng S3','Sai lệch định lượng',['Kịch bản','Trung vị RR','Khoảng mô phỏng 95%','Tỷ lệ loại'],sims.map(([k,z])=>[k,fmt(z.interval[1],2),interval([z.interval[0],z.interval[2]]),pct(z.discarded)]),'Mô phỏng phụ thuộc đầu vào V1/V2 và các giả định đã chọn.');
 if(sims.some(([,z])=>z.discarded>.1))disc.push('Có kịch bản loại trên 10% lượt mô phỏng. Cần xem lại phân phối đầu vào và báo cáo cả hai phiên bản.');
 const k=q?.predictive_values?.tipping_kappa;
 if(Array.isArray(k))add('Hình S6','Tham số điểm lật',['2,5%','Trung vị','97,5%'],[k.map(v=>fmt(v,2))],'Tóm tắt mô phỏng hệ số κ theo kịch bản đầu vào.');
 const reg=r.validation?.registry;
 add('Hình S7','Quy trình xác thực theo sổ riêng',['Nhánh','S3','Có thông tin 60 ngày ở S3','V2 sàng lọc','Đủ tiêu chuẩn','Đã phân loại'],arr(reg?.by_arm).map(v=>[name(v.arm),v.s3,v.s3_observed60,v.v2_screened,v.v2_eligible,v.v2_classified]),'Nguồn sổ phân công. Không cộng vào bảng tổng hợp nhập tay.');
 add('Bảng S12','V1 theo tầng trong sổ phân công',['Nhánh','Tầng','AKI','Không AKI','Chưa rõ','Chờ','Phân xử'],arr(reg?.strata).map(v=>[name(v.arm),v.stratum+' · '+(v.component||na),v.aki,v.no_aki,v.indeterminate,v.pending,v.arbitrations]),'Mẫu đã đối chiếu trong sổ riêng, chưa hiệu chỉnh xác suất xác minh.');
 const b=arr(r.nested?.results);
 const qi=v=>Array.isArray(v)?fmt(v[1],1)+' ('+fmt(v[0],1)+'–'+fmt(v[2],1)+')':na;
 add('Bảng S10','Đặc điểm các tập bắt cặp',['Bộ ca','Nhóm','Lượt','Người','Tuổi','eGFR','Dùng đồng thời ba thuốc'],arr(r.nested?.baseline).flatMap(row=>[['Ca',row.cases],['Chứng',row.controls]].map(([k,x])=>[row.definition,k,x.n,x.people,qi(x.age),qi(x.egfr),rate(x.current_both,x.n)])),'Số lượt chọn chứng có thể vượt số người duy nhất. Tuổi và eGFR là trung vị (Q1–Q3) của giá trị có dữ liệu.');
 add('Bảng S11','Phơi nhiễm chứng âm',['Bộ ca','NSAID trong quá khứ','Tỷ số tốc độ (KTC 95%)'],b.flatMap(x=>arr(x.combined?.estimates).filter(v=>v.term==='expoboth_past').map(v=>[x.definition,'Dùng cả hai thuốc nền',ci({...v,estimate:v.or})])),'Trích từ mô hình chung theo bộ ca. Cần đối chiếu cửa sổ 91–365 ngày và các phân tầng thời gian, hoạt chất còn thiếu.');

 add('Bảng 6','Bệnh–chứng lồng',['Bộ ca','Phơi nhiễm','Số bộ bắt cặp','Tỷ số tốc độ (KTC 95%)'],b.flatMap(x=>arr(x.combined?.estimates).map(v=>[x.definition,v.term,x.combined.sets,ci({...v,estimate:v.or})])),'Tham chiếu là dùng cả hai thuốc nền và không dùng NSAID. Diễn giải theo lấy mẫu tập nguy cơ, tách riêng với RR 30 ngày.');
}
const esc=x=>String(x??na).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function chart(t){
 if(!t.graph)return '';
 const bars=t.graph==='bars',curve=t.graph==='curve',forest=t.graph.forest;
 let body='',height=218;
 const control='#9b5816',active='#126954';
 const line=(x,y,x2,y2,c='#a8b5b1',w=1)=>'<line x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'" stroke-width="'+w+'"/>';
 const txt=(x,y,v)=>'<text x="'+x+'" y="'+y+'" fill="#29413a" font-size="13">'+esc(v)+'</text>';
 if(bars){
  const max=Math.max(1,...t.rows.map(row=>row[1]));
  body=t.rows.map(([k,v],i)=>txt(4,i*30+19,k)+line(267,i*30+14,267+v/max*345,i*30+14,active,13)+txt(625,i*30+19,fmt(v))).join('');
 }else if(curve){
  const data=t.rows.map(([x,...vs])=>[x,...vs.map(v=>parseFloat(v.replace(',','.')))]);
  if(!data.flat().every(ok))return '';
  const max=Math.max(.01,...data.flatMap(row=>row.slice(1)));
  body=line(64,18,64,175)+line(64,175,665,175)+txt(3,21,fmt(max,2)+'%')+txt(27,177,'0%');
  for(const d of [0,7,14,21,30])body+=txt(60+d*20,196,d);
  for(const [i,c,n] of [[1,active,'NSAID toàn thân'],[2,control,'Paracetamol']]){
   const x=220+190*(i-1);
   body+=line(x,14,x+25,14,c,3)+txt(x+32,18,n)+'<path fill="none" stroke="'+c+'" stroke-width="2.5" d="M64 175'+data.map(row=>'H'+(64+row[0]*20)+'V'+(175-row[i]/max*147)).join('')+'"/>';
  }
 }else if(forest){
  height=forest.length*30+45;
  const lim=Math.max(.1,...forest.flatMap(row=>row.slice(1).map(v=>Math.abs(Math.log(v)))));
  const X=v=>450+170*Math.log(v)/lim;
  body=line(450,3,450,height-28)+txt(427,height-9,'RR = 1');
  forest.forEach(([k,x,l,h],i)=>{const y=i*30+17;body+=txt(4,y+4,k)+line(X(l),y,X(h),y,active,2)+'<circle cx="'+X(x)+'" cy="'+y+'" r="5" fill="'+active+'"/>'+txt(635,y+4,fmt(x,2));});
 }
 return '<svg viewBox="0 0 720 '+height+'" role="img" aria-label="'+esc(t.title)+'" style="max-width:820px;width:100%;display:block;margin:15px auto">'+body+'</svg>';
}
function allTables(m){
 return [...m.tables,{id:'Y văn',title:'Đối chiếu nghiên cứu trước',cols:['Nghiên cứu','Thiết kế và phát hiện đã công bố','PubMed'],rows:m.refs,caption:'Đây là số liệu y văn. Quần thể, chiến lược so sánh và cách nhận diện AKI khác nhau.'},
 {id:'Phụ lục',title:'Theo dõi 32 đầu ra',cols:['Mã','Đầu ra','Mốc','Tình trạng'],rows:m.catalogue,caption:'Mốc là giai đoạn được phép trình bày sớm nhất. Số đếm khả thi và bảng mô tả từng phần chưa thay thế đầu ra đã thẩm định.'},
 ...(m.provenance.length?[{id:'Phiên bản',title:'Nguồn tính toán',cols:['Nguồn','Giá trị'],rows:m.provenance}]:[])];
}
const stamp=m=>(m.demo?'MINH HỌA · ':'')+'BẢN THẢO NỘI BỘ · v'+m.version+' · Giai đoạn '+m.stage+(m.at?' · '+m.at:'');
const caution='Chỉ phục vụ nhóm nghiên cứu. Rà soát ô có ít người, tính chính xác và quyền chia sẻ trước khi phổ biến. Không dùng bản nháp để quyết định điều trị.';
function paragraphs(m){
 return [['Kết quả',m.notes],['Bàn luận',m.discussion.length?m.discussion:['Chưa đủ dữ liệu để bàn luận về nguy cơ AKI.']],['Việc cần đối chiếu',m.todo],['Phương pháp',[m.method]]].filter(([,lines])=>lines.length);
}
export function reportHtml(m,expand=false){
 return '<article class="tw-paper"><small>'+esc(stamp(m))+'</small><h1>'+esc(m.title)+'</h1><p><b>'+esc(m.status)+'</b></p>'+
 paragraphs(m).map(([title,lines])=>'<section><h2>'+title+'</h2>'+lines.map(x=>'<p>'+esc(x)+'</p>').join('')+'</section>').join('')+
 '<h2>Bảng và hình</h2>'+allTables(m).map(t=>{
 const label=esc(t.id+' · '+t.title),table=chart(t)+'<div class="scroll"><table><thead><tr>'+t.cols.map(v=>'<th>'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+t.rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="fine">'+esc(t.caption||'')+'</p>';
 return expand?'<section><h3>'+label+'</h3>'+table+'</section>':'<details '+(['Hình 2','Bảng 3'].includes(t.id)?'open':'')+'><summary>'+label+'</summary>'+table+'</details>';
 }).join('')+'<p class="fine">'+caution+'</p></article>';
}
export function csvReport(m){
 const cell=x=>{const text=String(x??na);return '"'+(/^\s*[=+@\-\t\r]/.test(text)&&!/^-\d/.test(text)?"'":'')+text.replaceAll('"','""')+'"';};
 return Object.fromEntries(allTables(m).map((t,i)=>['Bang-'+String(i+1).padStart(2,'0')+'.csv','\uFEFF'+[[stamp(m)],[t.id,t.title],t.cols,...t.rows,[t.caption||'']].map(row=>row.map(cell).join(',')).join('\r\n')]));
}
// OOXML with real, editable Word tables. Visuals are also available in the print layout.
export function wordReport(m){
 const ns='http'+'://schemas.openxmlformats.org/';
 const p=(s,size=22,b=false,color='223F38')=>'<w:p><w:pPr><w:spacing w:after="'+(size>20?110:45)+'"/>'+(b&&size>=22?'<w:keepNext/>':'')+'</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>'+(b?'<w:b/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+esc(s)+'</w:t></w:r></w:p>';
 const title=s=>p(s,27,true,'126954');
 let body=p(stamp(m),18,true)+p(m.title,34,true)+p(m.status,23,true,'126954');
 for(const [k,lines] of paragraphs(m))body+=title(k)+lines.map(s=>p(s)).join('');
 for(const t of allTables(m)){
  const n=t.cols.length,w=Math.floor(9700/n);
  body+=title(t.id+' · '+t.title)+'<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+('<w:gridCol w:w="'+w+'"/>').repeat(n)+'</w:tblGrid>'+
  [t.cols,...t.rows].map((row,i)=>'<w:tr>'+(i?'':'<w:trPr><w:tblHeader/></w:trPr>')+row.map(v=>'<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/><w:shd w:fill="'+(i?(i%2?'EFF5F2':'FFFFFF'):'155B4D')+'"/></w:tcPr>'+p(v,n>5?16:18,!i,i?'163831':'FFFFFF')+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>'+p(t.caption||'',18);
 }
 body+=p(caution,19);
 return {'[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 '_rels/.rels':'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
 'word/document.xml':'<w:document xmlns:w="'+ns+'wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1050" w:left="1100" w:right="1100" w:bottom="1050"/></w:sectPr></w:body></w:document>'};
}
