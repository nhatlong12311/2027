// A single aggregate report model feeds the live view, printed PDF, DOCX and CSV.
// No individual records. S15 is a separate, explicitly entered decision log.
import {analyze} from './engine.mjs';
import {OUTPUTS,FRAME,TARGET} from './output-catalog.mjs';
const ok=Number.isFinite,na='—',arr=v=>Array.isArray(v)?v:v==null?[]:[v];
const fmt=(v,d=0)=>ok(v)?v.toLocaleString('vi-VN',{minimumFractionDigits:d,maximumFractionDigits:d}):na;
const pct=v=>ok(v)?fmt(100*v,2)+'%':na;
const rate=(a,b)=>ok(a)&&b>0?fmt(a)+'/'+fmt(b)+' ('+pct(a/b)+')':na;
const ci=(v,scale=1,d=2)=>!ok(v?.estimate)?na:fmt(v.estimate*scale,d)+' '+interval(v.ci??[v.lower,v.upper],scale,d);
const interval=(v,scale=1,d=2)=>Array.isArray(v)&&v.length===2&&v.every(ok)?'('+v.map(x=>fmt(x*scale,d)).join(' đến ')+')':'(thiếu KTC)';
const avg=v=>v.length&&v.every(ok)?v.reduce((a,b)=>a+b,0)/v.length:null;
const labels={any:'Có ít nhất một biến thiếu',missing_rx_days:'Số ngày kê (đơn thuốc nền)',female:'Nữ',scr_base:'Creatinine nền, µmol/L',base90:'Creatinine nền lấy từ cửa sổ −90 đến −8',egfr_group:'Nhóm eGFR',sglt2:'Ức chế SGLT2',ccb:'Chẹn kênh canxi',beta_blocker:'Chẹn beta',metformin:'Metformin',aspirin_low:'Aspirin liều thấp',anticoagulant:'Chống đông',steroid:'Corticosteroid toàn thân',ppi:'Ức chế bơm proton',allopurinol:'Allopurinol',nephrotoxic_abx:'Kháng sinh độc thận',arm:'Nhánh',age75:'Tuổi ≥75',egfr60:'eGFR dưới 60',age:'Tuổi',sex:'Giới',insurance:'Bảo hiểm',clinic:'Phòng khám',specialty:'Chuyên khoa',year:'Năm',egfr:'eGFR nền',potassium:'Kali nền',proteinuria:'Protein niệu',prior_aki:'Tiền sử AKI',diabetes:'Đái tháo đường',heart_failure:'Suy tim',coronary:'Bệnh mạch vành',cerebrovascular:'Bệnh mạch não',liver:'Bệnh gan',copd:'COPD',gout:'Gút',cancer:'Ung thư',sbp:'Huyết áp tâm thu',ace_arb:'ACEi/ARB',diuretic_class:'Loại lợi tiểu',visits365:'Lượt khám ngoại trú',scr365:'Số ngày đo creatinine',admissions365:'Số lần nhập viện',indication:'Chỉ định',contrast7:'Cản quang',aki_creat:'AKI theo creatinine',aki_stage2:'AKI giai đoạn ≥ 2',hospital_aki:'Nhập viện có mã AKI',primary_admission:'AKI là chẩn đoán chính',acute_dialysis:'Lọc máu cấp',hyperkalemia:'Tăng kali máu',aki14:'AKI 14 ngày',aki90:'AKI 90 ngày',nc_lab:'Xét nghiệm khác',nc_care:'Hành vi tìm chăm sóc',nc_prior:'Tăng creatinine trước chỉ số',pc_gi:'Xuất huyết tiêu hóa trên',complete_cases:'Đủ hiệp biến',tested_only:'Có xét nghiệm',exclude_day1_2:'Loại AKI ngày 1–2',testing_weighted:'Trọng số xét nghiệm',systemic:'NSAID toàn thân',topical:'NSAID bôi',paracetamol:'Paracetamol',death_inhosp30:'Tử vong ghi nhận trong viện'};
const name=k=>Object.hasOwn(labels,k)?labels[k]:k;
const refs=[
 ['Lapi và cs. (BMJ, 2013)','30 ngày đầu dùng phối hợp ba thuốc. Tỷ số tốc độ 1,82 (KTC 95% 1,35 đến 2,46).','PMID 23299844'],
 ['Dreischulte và cs. (Kidney International, 2015)','AKI với creatinine tăng ít nhất 50% so với nền. Tỷ số tốc độ hiệu chỉnh của phối hợp ba thuốc 1,64 (1,25 đến 2,14).','PMID 25874600'],
 ['Calvo và cs. (Pharmacoepidemiology and Drug Safety, 2023)','Nhập viện do AKI. Định nghĩa phơi nhiễm gồm cả metamizole. OR hiệu chỉnh 1,36 (1,32 đến 1,40).','PMID 36960493']
];
const hold={dictionary:'Cần từ điển mã và xác nhận của cơ sở',deviation:'Cần nhật ký sai khác đã duyệt',interaction:'Thiếu ba quần thể đối chiếu và mô hình tương tác',nested:'Chờ tập nguy cơ B1–B3 được kiểm tra độc lập',bBaseline:'Chờ số liệu các bộ bắt cặp',bDuration:'Chờ thời gian dùng và phân tầng phơi nhiễm',qba:'Cần phân phối V1/V2 đã duyệt',tipping:'Chưa có tham số điểm lật',validationFlow:'Chờ sổ lấy mẫu, mời và xác thực',subgroups:'Chưa đủ mô hình từng tầng',main:'Thiếu mô hình ước lượng được',topical:'Cần đủ hai nhánh và mô hình riêng'};
const pair=(n,d)=>ok(n)&&d>0?fmt(n)+' / '+fmt(d):na;
const countPct=(v,n)=>ok(v)&&n>0?fmt(v)+(ok(v)?' ('+pct(v/n)+')':''):na;
const byFraction=(v,n)=>ok(v)&&n>0?fmt(v*n,Math.abs(v*n-Math.round(v*n))>.001?1:0)+' ('+pct(v)+')':na;
const qtext=z=>Array.isArray(z)&&z.length===3&&z.every(ok)?fmt(z[1],1)+' ('+fmt(z[0],1)+'–'+fmt(z[2],1)+')':na;
const blank=n=>Array(n).fill(na);
const ids=Object.fromEntries(OUTPUTS.map(([id,title])=>[id,title]));
const ordered=(k,fields)=>FRAME[k].names.map((label,i)=>[...(Array.isArray(label)?label:[label]),...(fields[i]||blank(FRAME[k].cols.length-(Array.isArray(label)?label.length:1)))]);
const codeLabel={yes:'Có',no:'Không',positive:'Có',negative:'Không',not_measured:'Không đo',loop:'Quai',thiazide:'Thiazide',aldosterone:'Kháng aldosterone',combination:'Phối hợp',osteoarthritis:'Thoái hóa khớp',back_pain:'Đau lưng',gout:'Gút',injury:'Chấn thương',headache:'Đau đầu',other:'Khác'};
const level=v=>Object.hasOwn(codeLabel,v)?codeLabel[v]:name(v);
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
  if(rows.some(row=>row.length!==cols.length))throw Error('Sai số cột '+id);
  const first=!coverage.has(id);
  tables.push({id,title:first&&ids[id]?ids[id]:title,cols,rows,caption,graph});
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
  const flow=[['Đợt ứng viên',a.candidates],['Người có đơn',q.peopleWithCandidate]];
  const ex=Object.entries(a.exclusions);
  const ranked=[['Dưới 18 tuổi',/Tuổi dưới/],['Chưa đủ thuốc nền ổn định',/Chưa đủ đơn/],['Dưới 12 tháng dữ liệu',/Thiếu 365/],['Thiếu creatinine nền',/Thiếu creatinine/],['Có thuốc trong 90 ngày trước',/rửa trôi/],['eGFR dưới 15, lọc máu hoặc ghép thận',/eGFR dưới|Lọc máu/],['AKI hoặc xuất viện gần đây',/Xuất viện|Mã AKI|AKI 30/],['AKI hiện hữu',/AKI hiện hữu/],['Bệnh cấp tính',/Bệnh cấp/],['Đơn ngoài ngoại trú',/Đơn không/],['Mang thai',/Mang thai/],['Đơn có opioid',/Opioid/],['Ngoài các nhánh',/Không thuộc/]];
  for(const [label,re] of ranked)flow.push([label,ex.reduce((n,[k,v])=>n+(re.test(k)?v:0),0)]);
  flow.push(['Chờ rà soát',a.pending],['Đợt sau đợt đầu',a.later],['Đủ tiêu chuẩn',a.selected],...Object.entries(a.counts).map(([k,v])=>[k==='combined_topical_para'?'Paracetamol và NSAID bôi':name(k),v]),['Tập A-chính',a.primary],['Tập A-bôi',a.counts.systemic+a.counts.topical]);
  const tests=r?.primary?.diagnostics?.test_stats;
  if(tests)flow.push(['A-xét nghiệm · toàn thân',tests.systemic.tested],['A-xét nghiệm · paracetamol',tests.control.tested]);
  if(stage>=4&&r.primary?.followup_counts?.[7])flow.push(['A-phác đồ · kiểm duyệt',r.primary.followup_counts[7].control]);
  add('Hình 2','',['Bước','Số lượng'],flow,'Từ '+s.study_start+' đến '+s.study_end+'. Mỗi đợt chỉ bị loại ở lý do đầu tiên. Các tập phân tích có thể dùng chung người.','flow');
  add('Sàng lọc','Lý do chờ đối chiếu',['Lý do','Số đợt'],Object.entries(a.pendingReasons));
  if(!r?.screen)add('Sàng lọc','Thiếu creatinine nền',['Tiêu chí','Số đợt'],[['Thiếu nền trong mọi đợt ứng viên',q.missingBaseline],['Thiếu nền là lý do loại đầu tiên',a.exclusions['Thiếu creatinine nền']||0]],'Số đợt sơ bộ. Xem đặc điểm theo người tại Bảng S14 sau chẩn đoán.');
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
 if(stage===5)late(r,add,discussion,todo);
 if(ready)discussion.push('Mức độ đau, mất nước, sử dụng thuốc ngoài đơn và lựa chọn kê đơn theo chức năng thận có thể khác nhau giữa các nhóm. Cần đối chiếu các yếu tố này với hồ sơ nguồn trước khi giải thích mối liên quan.');
 if(stage>=4&&ok(r.primary?.main?.rr?.estimate)){
  const rr=r.primary.main.rr.estimate;
  discussion.push((rr>1?'Ước lượng điểm của nghiên cứu cùng hướng với tín hiệu tăng trong phân tích 30 ngày đầu của Lapi và cộng sự.':rr<1?'Ước lượng điểm có chiều ngược với tín hiệu tăng trong phân tích 30 ngày đầu của Lapi và cộng sự.':'Ước lượng điểm bằng 1, trong khi Lapi và cộng sự ghi nhận tỷ số tốc độ trên 1.')+' Nghiên cứu hiện tại so sánh trực tiếp với paracetamol, còn Lapi sử dụng thiết kế bệnh–chứng lồng. Khác biệt nhóm đối chứng và thước đo khiến việc so sánh độ lớn trực tiếp không phù hợp. Kết cục dựa vào creatinine của Dreischulte và nhập viện của Calvo là hai nguồn đối chiếu riêng cho từng thành phần AKI.');
 }
 const timeline=(id,rows,caption)=>add(id,'',['Cửa sổ','Từ ngày','Đến ngày'],rows,caption,'timeline');
 timeline('Hình 1',[['Dữ liệu tối thiểu',-365,-1],['Bệnh nền',-365,0],['Creatinine dự phòng',-365,-91],['Dùng ổn định ACEi/ARB và lợi tiểu',-180,0],['Rửa trôi',-90,-1],['Thuốc dùng kèm',-90,0],['Creatinine ưu tiên',-90,-8],['Loại AKI hoặc xuất viện gần đây',-30,-1],['Loại AKI hiện hữu',-7,0],['Cản quang',-7,0],['Theo dõi chính',1,30],['Kết cục thăm dò',1,90]],'Ngày 0 là ngày kê đơn chỉ số. Khi đủ theo dõi 30 ngày, không ghi nhận creatinine và không nhập viện do AKI thì xếp không ghi nhận AKI.');
 timeline('Hình S3',[['Hiệp biến',-365,-1],['NSAID quá khứ',-365,-91],['NSAID gần đây',-90,-31],['NSAID đang dùng',-30,0],['Thuốc nền',0,0]],'Vào đoàn hệ ở đơn ACEi/ARB hoặc lợi tiểu đầu tiên đủ điều kiện. Ngày 0 là ngày AKI của ca, dùng cùng ngày cho chứng trong tập nguy cơ.');
 add('Bảng S4','',TARGET[0],TARGET.slice(1),'Theo mục 5.1 của đề cương. Mục 5.6 còn có tiêu chuẩn tăng tuyệt đối khi đủ hai thời điểm đo trong 48 giờ. Cần thống nhất với mô tả tóm tắt trước khi ký.');
 add('Bảng S5','',FRAME[88].cols,FRAME[88].body,'Danh mục tham chiếu tại cơ sở '+(s.dictionary_ref||'chưa xác nhận')+'. Đối chiếu toàn bộ A8 trước khi công bố.');
 if(s.dictionary_ref)add('Bảng S5','Nhóm thuốc trong dữ liệu nguồn',['Mã nhóm đã ánh xạ','Số dòng kê'],Object.entries(data.tables.prescriptions.reduce((m,row)=>{m[row.group]=(m[row.group]||0)+1;return m;},{})));
 add('Bảng S15','',FRAME[132].cols,(data.deviations||[]).map((v,i)=>[i+1,v.date,v.section,v.change,v.reason,v.phase==='before'?'Trước':'Sau',v.decider]),'Do nhóm nghiên cứu ghi trong Nhật ký. Cần đối chiếu biên bản gốc.');
 const catalogue=OUTPUTS.map(([id,title,required,key])=>[id,title,required,coverage.get(id)||(stage<required?'Chờ giai đoạn '+required:hold[key]||'Chưa có đủ đầu vào hoặc ước lượng hợp lệ')]);
 const frameIds={1:30,2:34,3:39,4:55,5:59,6:65,S1:74,S2:78,S3:82,S6:92,S7:39,S8:98,S9:103,S10:107,S11:113,S12:118,S13:125,S14:129,S15:132};
 for(const [id,title,,why] of catalogue)if(!coverage.has(id)){
  const f=FRAME[frameIds[id.slice(5)]];
  const cols=f?.cols.map(x=>x.replaceAll('xx',na))||['Tình trạng'];
  const rows=f?ordered(frameIds[id.slice(5)],[]):[];
  if(id==='Bảng S7')cols.forEach((v,j)=>cols[j]=v.replace('Paracetamol','NSAID bôi'));
  tables.push({id,title,cols,rows:id==='Bảng S7'?[0,1,2,3,6].map(i=>rows[i]):rows,caption:why,placeholder:true});
 }
 const s7=tables.filter(t=>t.id==='Bảng S7');
 if(s7.length===2){s7[0].title='Đặc điểm nền · NSAID bôi';s7[1].title=ids['Bảng S7'];}
 const order=new Map(OUTPUTS.map(([id],i)=>[id,i]));
 tables.sort((x,y)=>(order.get(x.id)??100)-(order.get(y.id)??100)||(x.id===y.id&&x.id==='Bảng S7'?s7.indexOf(y)-s7.indexOf(x):0));
 return {version,at,stage,demo,populated,ready,title:'Khởi trị NSAID toàn thân và tổn thương thận cấp trong 30 ngày ở người bệnh ngoại trú',notes,discussion,todo,tables,catalogue,refs,
 method:'Đoàn hệ hồi cứu người mới dùng thuốc tại Bệnh viện Đa khoa Đồng Nai. Đề cương 1.4, SAP 1.2. Mỗi người đóng góp đợt đầu đủ tiêu chuẩn. Creatinine nền lấy trung vị trong ngày −90 đến −8, dự phòng ngày −365 đến −91. '+(d?'Phân tích với trọng số chồng lấp. Số bộ dữ liệu phân tích là '+fmt(d.imputations)+'.':'Các số đếm hiện thời chưa hiệu chỉnh.'),
 provenance:r?[['Thời điểm chạy',r.generated_at],['Dữ liệu',r.source_hash],['Cấu hình',r.config_hash],['Mã phân tích',r.implementation_hash],['Nguồn bổ sung',r.additional_inputs_hash]].filter(row=>row[1]):[],
 status:!populated?'Chưa có hồ sơ':!ready?'Chờ thiết lập':stage===0?'Khả thi · Số liệu gộp':stage===3?'Chẩn đoán sai lệch':stage===4?'Phân tích chính':'Phân tích mở rộng'};
}
function baselineRows(d){
 const fields={2:'age',3:'age75',4:'sex',5:'insurance',6:'specialty',7:'year',9:'scr_base',10:'egfr',11:'egfr_group',12:'base90',13:'potassium',14:'proteinuria',15:'prior_aki',17:'diabetes heart_failure coronary cerebrovascular liver copd gout cancer',18:'sbp',20:'ace_arb',21:'diuretic_class',23:'sglt2 ccb beta_blocker metformin aspirin_low anticoagulant steroid ppi allopurinol nephrotoxic_abx contrast7',25:'indication',27:'visits365',28:'scr365',29:'admissions365'};
 const rows=[];
 FRAME[30].names.forEach((label,i)=>{
  if(i===30){for(const z of arr(d.index_drugs))rows.push([z.label,countPct(z.count,z.n),...blank(4)]);return;}
  if(!fields[i+1]){rows.push([label,...Array(5).fill('')]);return;}
  for(const key of fields[i+1].split(' ')){
   const group=arr(d.baseline).filter(v=>v.variable===key);
   const smds=group.map(z=>z.smd).filter(ok).map(Math.abs);
   if(!group.length){rows.push([name(key),...blank(5)]);continue;}
   for(const [j,z] of group.entries()){
    if(['sex','ace_arb'].includes(key)&&j>0)continue;
    const invert=(key==='sex'&&z.level==='male'||key==='ace_arb'&&z.level==='ARB')&&group.length===1;
    const only=['sex','ace_arb'].includes(key);
    const source=only?group.find(x=>x.level===(key==='sex'?'female':'ACEI'))||z:z;
    const desc=(val,n)=>Array.isArray(val)?qtext(val):ok(val)?(n?byFraction(invert?1-val:val,n):pct(invert?1-val:val)):na;
    const title=only?label:fields[i+1].includes(' ')?name(key):z.level?name(key)+' · '+level(z.level):label;
    rows.push([title,desc(source.raw1,source.n1),desc(source.raw0,source.n0),j===0&&smds.length?fmt(Math.max(...smds),3):na,desc(source.ow1),desc(source.ow0)]);
   }
  }
 });
 return rows;
}
function diagnostics(d,r,add,disc){
 const checks=controlReadout(d.controls),t=d.testing||{},b=arr(d.balance),td=r.topical?.diagnostics||{};
 const header=(key,alt=false)=>FRAME[30].cols.map((s,i)=>s.replace('xx',fmt(i===1?key.n1:key.n0)).replace('Paracetamol',alt?'NSAID bôi':'Paracetamol'));
 if(d.baseline)add('Bảng 1','',header(b[0]||{}),baselineRows(d),'Biến phân loại hiển thị n (%), biến liên tục hiển thị trung vị (Q1–Q3). Trung bình qua các bộ điền khuyết, số đếm có thể là số thập phân. SMD dùng độ lệch chuẩn trước trọng số và lấy trị tuyệt đối lớn nhất qua các mức. Số lần nhập viện là biến phụ trợ. Xem thiếu dữ liệu tại S2.');
 if(td.baseline&&r.release_stage>=4)add('Bảng S7','Đặc điểm nền',header(arr(td.balance)[0]||{},true),baselineRows(td).filter(z=>!z[0].startsWith('Đơn chỉ số')),'Mẫu so sánh NSAID bôi, mô hình riêng. Thăm dò.');
 const ess=[];
 for(const [label,bs] of [['Paracetamol',b],['NSAID bôi',arr(td.balance)]]){
  if(!bs.length)continue;
  for(const a of [1,0]){
   const n=bs[0]['n'+a],es=bs.map(z=>z['ess'+a]),mean=avg(es);
   ess.push(['NSAID toàn thân với '+label,a?'NSAID toàn thân':label,fmt(n),fmt(avg(bs.map(z=>z['sum'+a])),1),fmt(mean,1)+' / '+fmt(Math.min(...es),1),n&&ok(mean)?pct(mean/n):na]);
  }
  const ps=bs[0].ps_hist;
  if(ps?.breaks){
   const hist=ps.breaks.slice(1).map((x,i)=>[fmt(ps.breaks[i],1)+' – '+fmt(x,1),avg(bs.map(k=>k.ps_hist.systemic[i])),avg(bs.map(k=>k.ps_hist.control[i]))]);
   add('Hình S1','Phân bố với '+label,['Khoảng','Toàn thân',label],hist.map(([k,v,w])=>[k,fmt(v,1),fmt(w,1)]),'Tần số trung bình mỗi khoảng trước trọng số. Tỷ lệ có PS dưới 0,05 hoặc trên 0,95 lần lượt là '+pct(avg(bs.map(z=>z.extreme?.systemic)))+' và '+pct(avg(bs.map(z=>z.extreme?.control)))+'.',{hist});
  }
 }
 add('Bảng S1','',FRAME[74].cols,ess,'Cỡ mẫu hiệu dụng bằng bình phương tổng trọng số chia tổng bình phương trọng số. Cột này ghi trung bình / nhỏ nhất qua các bộ điền khuyết.');
 const miss=arr(d.missingness).filter(Boolean),other=arr(td.missingness).filter(Boolean);
 add('Bảng S2','',FRAME[78].cols,miss.map(x=>{
  const z=other.find(v=>v.variable===x.variable);
  return [name(x.variable),countPct(x.miss1,x.n1),countPct(x.miss0,x.n0),countPct(z?.miss0,z?.n0),x.variable==='missing_rx_days'?'Giả định 30 ngày':x.variable==='proteinuria'?'Không đo là một mức riêng':x.variable==='any'?na:'Đa điền khuyết nếu thiếu'];
 }),'Số bộ phân tích '+fmt(d.imputations)+'. Điền riêng theo nhánh với hiệp biến mô hình, AKI và số lần nhập viện. Dòng cuối xét các biến trong mô hình điền khuyết.');
 const max=vs=>vs.length&&vs.every(ok)?Math.max(...vs):null;
 const smds=Object.keys(b[0]?.balance||{}).map(k=>{
  const abs=j=>b.map(v=>{const x=v.balance[k]?.[j]?.smd;return ok(x)?Math.abs(x):null;});
  return [k,max(abs('before')),max(abs('after'))];
 });
 add('Hình S2','',['Số hạng','Trước |SMD|','Sau |SMD|'],smds.map(([k,x,y])=>[k,fmt(x,3),fmt(y,3)]),'Lớn nhất qua các bộ điền khuyết. Vòng rỗng trước trọng số, chấm đặc sau trọng số. Đường tham chiếu tại 0,1.',{smds});
 add('Hình S2','Tỷ số phương sai',['Biến','Nhỏ nhất','Lớn nhất'],Object.keys(b[0]?.variance_ratios||{}).map(k=>{
  const x=b.map(z=>z.variance_ratios[k]).filter(ok);
  return [name(k),fmt(Math.min(...x),2),fmt(Math.max(...x),2)];
 }),'Khoảng tham chiếu 0,80–1,25.');
 if(t.weighted){
  const stats=d.test_stats||{},clinics=arr(d.clinic_testing);
  const tw=z=>[pct(z?.risk1),pct(z?.risk0),ci(z?.rd,100,2),ci(z?.rr)];
  const both=fn=>[...['systemic','control'].map(k=>fn(stats[k]||{},k)),na,na];
  const raw=both(z=>countPct(z.tested,z.n));
  if([t.unweighted_systemic,t.unweighted_control].every(ok)){
   raw[2]=fmt((t.unweighted_systemic-t.unweighted_control)*100,2);
   raw[3]=t.unweighted_control>0?fmt(t.unweighted_systemic/t.unweighted_control,2):na;
  }
  const range=(_,k)=>{const f=clinics.filter(v=>v[k]?.n).map(v=>v[k].tests/v[k].n);return f.length?pct(Math.min(...f))+'–'+pct(Math.max(...f)):na;};
  add('Bảng 2','',FRAME[34].cols,ordered(34,[raw,tw(t.weighted),tw(t.tested14),both(z=>qtext(z.day)),both(z=>qtext(z.count)),both(z=>z.where?.map(pct).join(' / ')||na),tw(t.any_info),both(range)]),'Chênh quá 5 điểm phần trăm hoặc tỷ số ngoài 0,8–1,25 thì trình bày ngang hàng Bảng 3 với A1 và A3–A5 của Bảng 4. Tỷ lệ có thông tin lâm sàng là phần ngoài S3.');
  add('Bảng 2','Từng phòng khám',['Phòng khám','Toàn thân n/N','Paracetamol n/N','Toàn thân OW','Paracetamol OW'],clinics.map(v=>[v.clinic,rate(v.systemic.tests,v.systemic.n),rate(v.control.tests,v.control.n),pct(v.systemic.ow),pct(v.control.ow)]),'Theo nhóm phòng khám của mô hình trước điền khuyết. OW là trọng số chồng lấp.');
  const delta=t.weighted.rd?.estimate,ratio=t.weighted.rr?.estimate;
  disc.push('Sau trọng số, tỷ lệ xét nghiệm creatinine từ ngày 1 đến 30 là '+pct(t.weighted.risk1)+' ở nhóm NSAID toàn thân và '+pct(t.weighted.risk0)+' ở nhóm paracetamol. '+(!ok(delta)||!ok(ratio)?'Chưa đủ căn cứ đánh giá chênh lệch xét nghiệm.':Math.abs(delta)>.05||ratio<.8||ratio>1.25?'Chênh lệch vượt ngưỡng theo SAP. Đối chiếu nguy cơ nhập viện, AKI giai đoạn ≥ 2, lọc máu cấp và trọng số xét nghiệm.':'Chưa vượt ngưỡng cảnh báo của SAP. Triệu chứng có thể vẫn ảnh hưởng đến quyết định chỉ định xét nghiệm.'));
 }
 add('Hình S4','',['Ngày','Toàn thân','Paracetamol'],arr(d.test_curve).map(v=>[v.day,pct(v.systemic),pct(v.control)]),'Tỷ lệ tích lũy có trọng số chồng lấp, mẫu số gồm cả người không được xét nghiệm.',{curve:d.test_curve});
 if(d.controls){
  const items=[t.weighted,...['nc_lab','nc_care','nc_prior','hyperkalemia','pc_gi'].map(k=>d.controls[k])];
  add('Bảng 5','',FRAME[59].cols,ordered(59,items.map((z,i)=>{
   const rr=z?.rr?.estimate,hi=z?.rr?.upper;
   return [ok(z?.events1)?fmt(z.events1)+' / '+fmt(z.events0):na,ci(z?.rr),ok(rr)?(i>3?rr>1?'Đúng chiều':'Chưa đúng chiều':rr>=.8&&rr<=1.2?'Có':'Không'):na,i>0&&i<4&&ok(hi)?hi>1.5?'Có':'Không':na,i===0?t.flag?'Quan ngại':'Xem Bảng 2':i<4&&hi>1.5?'Không đủ chính xác để trấn an':'Chờ đối chiếu'];
  })),'Mô hình tiền sử AKI bỏ biến prior_aki. Mức đánh giá chung cần nhóm xác nhận trước khi mở Bảng 3.');
  disc.push(checks.line);
 }
 if(arr(d.residual_imbalance).length)disc.push('Còn '+arr(d.residual_imbalance).length+' số hạng ngoài mô hình vượt ngưỡng cân bằng. Cần đánh giá nhiễu còn dư và đối chiếu các vòng điều chỉnh.');
 const sc=r.screen;
 if(sc){
  const desc=(z,v)=>v.continuous?qtext(z.quartiles):countPct(z.count,z.n);
  add('Bảng S14','',FRAME[129].cols.map((h,i)=>h.replace('xx',fmt(i===1?sc.n1:sc.n0))),arr(sc.rows).map(z=>[name(z.variable)+(z.level?' · '+level(z.level):''),desc(z.kept,z),desc(z.excluded,z),fmt(z.smd,3)]),'Mỗi người tính một lần. Nhóm bị loại lấy đợt đầu có lý do loại đầu tiên là thiếu nền và không có đợt được chọn. Chỉ mô tả giá trị đã biết.');
 }
}
function effects(r,add,notes,disc,todo){
 const p=r.primary||{},m=p.main,d=p.diagnostics||{},boot=p.bootstrap;
 if(!m){todo.push('Mô hình chính chưa trả kết quả. Đối chiếu số người, hiệp biến và độ chồng lấp của hai nhóm.');return;}
 const primary=p.confirmatory===true&&r.diagnostic_grade==='pass'&&controlReadout(d.controls).clear&&!arr(d.residual_imbalance).length&&boot?.status==='available'&&[m.rr?.estimate,m.rr?.lower,m.rr?.upper,m.rd?.estimate,m.rd?.lower,m.rd?.upper].every(ok);
 notes.push('Tỷ lệ AKI 30 ngày sau trọng số là '+pct(m.risk1)+' ở nhóm NSAID toàn thân và '+pct(m.risk0)+' ở nhóm paracetamol. RR '+ci(m.rr)+'. RD '+ci(m.rd,1000,1)+' ca trên 1.000 người. Khoảng trong ngoặc là KTC 95%.');
 if(!primary)disc.push('Kết quả chính chỉ dùng để thăm dò hoặc đang chờ đối chiếu. Kiểm tra mức đánh giá chứng, cân bằng hiệp biến và độ ổn định bootstrap trước khi kết luận.');
 interpret(m,boot,disc);
 const f=p.followup||{},sec=p.secondary||{},pp=f.per_protocol;
 const ppEffect=(z,curve)=>({...z,risk1:curve?.at(-1)?.systemic,risk0:curve?.at(-1)?.control});
 const row=(z,i,confirm=false)=>[FRAME[39].names[i],pair(z?.events1,z?.n1),pct(z?.risk1),pair(z?.events0,z?.n0),pct(z?.risk0),ci(z?.rd,1000,1),ci(z?.rr),i===10?'Mô tả':confirm?'Khẳng định':'Thăm dò'];
 const outcomes=[m,sec.aki_creat,sec.hospital_aki,sec.aki_stage2,sec.primary_admission,sec.acute_dialysis,sec.hyperkalemia,sec.aki90,ppEffect(pp,pp?.curve),{rr:f.cox},p.deaths];
 const terms=arr(d.missingness).filter(x=>x&&!['any','admissions365','missing_rx_days'].includes(x.variable)).map(x=>name(x.variable)).join(', ');
 const nnh=m.rd?.lower>0&&m.rd?.estimate>0&&boot?.status==='available'&&boot.rd_ci?.[0]>0?' NNH '+fmt(1/m.rd.estimate,1)+'.':'';
 add('Bảng 3','',FRAME[39].cols,outcomes.map((v,i)=>row(v,i,i===0&&primary)),'Số đếm thô, nguy cơ sau trọng số. Gộp theo Rubin, KTC sandwich có xét ước lượng điểm xu hướng. Theo phác đồ và HR dùng bootstrap. Không xét nghiệm và không nhập viện có mã AKI được xếp không ghi nhận AKI. E-value cho điểm '+fmt(m.evalue?.point,2)+' và cận gần 1 nhất '+fmt(m.evalue?.bound,2)+'.'+nnh+' Dấu gạch ngang chỉ giá trị chưa đủ căn cứ hoặc không áp dụng.'+(terms?' Hiệp biến gồm '+terms+'.':''));
 if(boot)add('Bảng 3','Đối chiếu hai cách tính KTC 95%',['Chỉ số','Ước lượng và KTC sandwich','KTC bootstrap'],[['RR',ci(m.rr),interval(boot.rr_ci)],['RD trên 1.000',ci(m.rd,1000,1),interval(boot.rd_ci,1000,1)]],'Số lần lặp thành công '+rate(boot.successful,boot.requested)+'.');
 const max=Math.max(0,...[...arr(f.curve),...arr(pp?.curve)].flatMap(z=>[z.control_high,z.systemic_high,z.control,z.systemic]).filter(ok));
 for(const [type,k,z] of [['Điều trị khởi đầu',f.curve,m],['Theo phác đồ',pp?.curve,pp]])if(arr(k).length){
  const values=k.map(v=>[v.day,pct(v.systemic),pct(v.control),pct(v.systemic_low)+' – '+pct(v.systemic_high),pct(v.control_low)+' – '+pct(v.control_high),[0,7,14,21,30].includes(v.day)?fmt(v.systemic_risk,1)+' / '+fmt(v.control_risk,1):na]);
  add('Hình 3',type,['Ngày','Toàn thân','Paracetamol','KTC toàn thân','KTC paracetamol','Còn nguy cơ OW'],values,type+'. Ngày 30 có RD/1.000 '+ci(z.rd,1000,1)+', RR '+ci(z.rr)+'. Đường cong phản ánh cả thời điểm trở lại xét nghiệm và thời điểm khởi phát AKI.',{curve:k,max});
 }
 if(!pp?.curve)todo.push('Hình 3b chờ xác nhận mô hình theo phác đồ và ước lượng kiểm duyệt.');
 if(r.topical?.main){
  const t=r.topical.secondary||{};
  add('Bảng S7','So sánh thăm dò với NSAID bôi',FRAME[39].cols.map(v=>v.replace('Paracetamol','NSAID bôi')),[r.topical.main,t.aki_creat,t.hospital_aki,t.aki_stage2,t.hyperkalemia].map((z,i)=>row(z,[0,1,2,3,6][i])),'Nhóm chứng dùng NSAID bôi đơn thuần. Tất cả các dòng đều thăm dò.');
 }
 const groups=arr(p.groups);
 const gr=groups.map(x=>{
  const v=x.effect;
  return [x.label,pair(x.e0,x.n0)+' · '+pct(v?.risk0),pair(x.e1,x.n1)+' · '+pct(v?.risk1),ci(v?.rr),ci(v?.rd,1000,1)];
 });
 for(const x of groups.filter(z=>z.interaction)){
  const label=x.label+' so với '+x.interaction.reference;
  gr.push([FRAME[103].names[2]+' · '+label,na,na,ci(x.interaction.ratio),na],[FRAME[103].names[3]+' · '+label,na,na,na,ci(x.interaction.difference,1000,1)]);
 }
 add('Bảng S9','',FRAME[103].cols,gr,'Ước lượng lại mô hình theo tầng. Dưới 10 biến cố ở một nhánh chỉ mô tả. Tương tác cần tầng tham chiếu đã chốt và hai tập độc lập. Các tầng đơn NSAID dùng chung nhóm chứng.');
 const fig=[['Toàn bộ',m],...groups.map(g=>[g.label,g.effect||{events1:g.e1,events0:g.e0,n1:g.n1,n0:g.n0}])];
 add('Hình 4','',['Tầng','NSAID biến cố / N','Paracetamol biến cố / N','RD/1.000 (KTC 95%)','RR (KTC 95%)'],fig.map(([l,v])=>[l,pair(v.events1,v.n1),pair(v.events0,v.n0),ci(v.rd,1000,1),ci(v.rr)]),'Bên trái có nguy cơ cao hơn với paracetamol, bên phải có nguy cơ cao hơn với NSAID toàn thân. Tầng thưa chỉ báo cáo số đếm.',{forest:forestValues(fig)});
 const x=arr(p.followup_counts),arm=k=>{const z=i=>x[i]?.[k],n=z(0);return [fmt(z(1)),countPct(z(2),n),countPct(z(3),n),na,na,countPct(z(4),n),na,countPct(z(11),z(12))];};
 if(x.length>=13){
  const cols=[arm('systemic'),arm('control')];
  for(const a of ['systemic','control']){
   const z=i=>x[i]?.[a],n=z(0);
   cols.push(pp?.curve?[fmt(z(6)),countPct(z(9),n),countPct(z(10),n),a==='control'?countPct(z(7),n):na,fmt(z(8),1),na,a==='control'&&pp.weights?pp.weights.map(v=>fmt(v,2)).join(' / '):na,na]:blank(8));
  }
  add('Bảng S6','',FRAME[92].cols,ordered(92,FRAME[92].names.map((_,i)=>cols.map(c=>c[i]))),'Không tính ngày kiểm duyệt trong người-ngày theo phác đồ. Tử vong được mô tả riêng. Lượt khám muộn chỉ xét người có dữ liệu đủ 180 ngày.');
 }
 const s8=arr(r.s8).filter(v=>v.population);
 if(s8.length){
  const rows=[{fit:m},...['ace_only','diuretic_only','ccb_only'].map(k=>s8.find(z=>z.population===k))];
  add('Bảng S8','',FRAME[98].cols,ordered(98,rows.map((v,i)=>{
   const z=v?.fit;
   return [ok(z?.n1)&&ok(z?.n0)?fmt(z.n1)+' / '+fmt(z.n0):na,ok(z?.events1)?fmt(z.events1)+' / '+fmt(z.events0):na,ci(z?.rd,1000,1),ci(z?.rr),i?ci(v?.interaction?.ratio):'1',i?ci(v?.interaction?.difference,1000,1):'0'];
  })),'Mỗi quần thể có mô hình riêng. Cộng hai phương sai cho các tập độc lập. Chỉ mô tả tầng thưa.');
  for(const [i,z] of rows.entries())if(i&&!ok(z?.fit?.rr?.estimate))todo.push('Bảng S8 · '+FRAME[98].names[i]+' · '+reason(z?.fit));
 }else todo.push(r.s8?.status==='overlap_review_required'?'S8 có người trùng giữa các quần thể. Chưa tính tương tác độc lập.':'S8 chờ xác nhận cách nhận diện ba quần thể đối chiếu.');
}
const reason=v=>({pending:'Còn đợt chưa xác minh',missing_codes:'Chưa chốt mã tăng huyết áp',missing_arms:'Thiếu một hoặc cả hai nhánh',descriptive_only:'Dưới 10 biến cố ở một nhánh',needs_cluster_imputation_plan:'Chưa chốt cách điền khuyết cho đợt lặp',review_model:'Cần rà mô hình hoặc mức thưa',not_estimable:'Chưa ước lượng được'}[v?.status]||'Thiếu dữ liệu, cấu hình hoặc ước lượng hợp lệ');
const forestValues=rows=>rows.filter(([,e])=>[e?.rr?.estimate,e?.rr?.lower,e?.rr?.upper].every(v=>ok(v)&&v>0)).map(([k,e])=>[k,e.rr.estimate,e.rr.lower,e.rr.upper]);
function late(r,add,disc,todo){
 const p=r.primary||{},s=p.sensitivity||{},m=p.main,sec=p.secondary||{},pp=p.followup?.per_protocol_sensitivity,tw=s.testing_weighted;
 const boot=p.bootstrap;
 const result={0:m,A1:tw?{...s.tested_only,rr:{estimate:tw.rr,ci:tw.rr_ci},rd:{estimate:tw.rd,ci:tw.rd_ci}}:null,A2:s.tested_only,A3:sec.hospital_aki,A4:sec.aki_stage2,A5:sec.acute_dialysis,A6:sec.aki14,A7:s.baseline90,A8:s.exclude_day1_2,A9:s.inpatient_all,A10:s.add_n19,
 B1:s.wash180,B2:s.include_acute,B3:s.para_opioid,B4:s.episodes,B5:s.days14,B6:s.metamizole,C1:s.iptw,C2:s.no_clinic,C3:s.complete_cases,C4:s.missing_flags,C5:boot?{...m,rr:{estimate:m?.rr?.estimate,ci:boot.rr_ci},rd:{estimate:m?.rd?.estimate,ci:boot.rd_ci}}:null,C6:pp?.uncapped,C7:pp?.p95};
 const list=[],missing=[];
 const rows=FRAME[55].names.map(([id,label])=>{
  if(!Object.hasOwn(result,id))return [id,label,'','','',''];
  const z=result[id],rr=z?.rr;
  if(!ok(rr?.estimate))missing.push(id+' · '+(id==='B6'&&!z?'Chưa có metamizole hoặc quy tắc đối chiếu':reason(z)));
  else list.push([id,{...z,rr:{...rr,lower:rr.lower??rr.ci?.[0],upper:rr.upper??rr.ci?.[1]}}]);
  return [id,label,ok(z?.n1)&&ok(z?.n0)?fmt(z.n1+z.n0):na,ok(z?.events1)?fmt(z.events1)+' / '+fmt(z.events0):na,ci(z?.rd,1000,1),ci(rr)];
 });
 add('Bảng 4','',FRAME[55].cols,rows,'Thăm dò. Dòng 0 là tham chiếu. A1 giả định xét nghiệm chỉ phụ thuộc biến đã đo. A2 có thể bị lệch chọn lựa. Xem Bảng S3 và Hình S5. '+missing.join('. '));
 for(const [key,v] of Object.entries(result))if(v?.status==='residual_imbalance')todo.push('Bảng 4 · '+key+' vẫn còn mất cân bằng, cần đối chiếu mô hình.');
 const valid=list.filter(([id])=>id!=='0'&&id!=='C5'&&id!=='B6');
 if(valid.length&&ok(m?.rr?.estimate)){
  const reverse=valid.filter(([,v])=>(v.rr.estimate-1)*(m.rr.estimate-1)<0).map(([id])=>id);
  disc.push('Trong '+valid.length+' kịch bản có RR đối chiếu được ở Bảng 4, '+(reverse.length?'ước lượng điểm đổi hướng so với dòng chính ở '+reverse.join(', ')+'. Cần xem lại định nghĩa, mẫu số và khoảng tin cậy của từng dòng.':'chưa thấy ước lượng điểm chuyển sang phía đối diện của 1. Các kịch bản dùng chung dữ liệu nên không phải các lần xác nhận độc lập.'));
 }
 if(p.diagnostics?.testing?.flag)add('Bảng 3','Đối chiếu khi vượt ngưỡng xét nghiệm',FRAME[55].cols,rows.filter(v=>['0','A1','A3','A4','A5'].includes(v[0])),'Trình bày ngang hàng theo quy tắc định trước tại mục 5.10.');
 const a=arr(r.validation?.arms),reg=r.validation?.registry,q=r.qba,b=arr(r.nested?.results);
 const wilson=x=>x?rate(x.k,x.n)+' '+interval([x.lower,x.upper],100,1):na;
 const sims=[['Q1',q?.fixed_kappa],['Q2',q?.predictive_values],['Q3',q?.records],['Q4',q?.sensitivity],['Q4b',q?.separate_specificity],['Q6',q?.otc?.main],['Q7',q?.otc?.half_effect],['Q8',q?.otc?.possible],['Q9',q?.otc?.recall80],['Q9b',q?.otc?.recall60]].filter(([,z])=>z?.interval);
 const k=q?.predictive_values?.tipping_kappa;
 const scenarios=FRAME[82].names.flatMap(([id,label])=>{
  if(id==='Q0')return [[id,label,na,fmt(m?.rr?.estimate,2),interval([m?.rr?.lower,m?.rr?.upper]),na]];
  if(id==='Q5')return [[id,label,Array.isArray(k)?'RR = 1 tại '+fmt(k[1],2)+', cận dưới = 1 tại '+fmt(k[0],2):na,...blank(3)]];
  const entries=sims.filter(([code])=>code===id||code===id+'b');
  if(!entries.length)return [[id,label,id==='Q3'&&q?.records?.status==='requires_review_of_overlap'?'Chờ quy tắc khi S2a và S2b giao nhau':id==='Q3'&&q?.records?.status==='requires_review_of_imputation'?'Chờ quy tắc điền khuyết dưới phân loại lại':'Chưa đủ đầu vào hoặc mô hình',...blank(3)]];
  return entries.map(([code,z])=>[id,label,code==='Q1'?'Beta S1, S2 và κ = 1':code==='Q2'?'Beta và κ hình thang '+(q?.prior||[]).join(' / '):code==='Q4'?'Đặc hiệu chung':code==='Q4b'?'Đặc hiệu riêng':code==='Q3'?'Mức bản ghi':'Beta V2, k = '+fmt(z.k,1)+', độ nhạy '+fmt(z.self_report_se,1),fmt(z.interval[1],2),interval([z.interval[0],z.interval[2]]),pct(z.discarded)]);
 });
 if(m)add('Bảng S3','',FRAME[82].cols,scenarios,'Q0 dùng KTC. Các dòng mô phỏng dùng 100.000 lượt, phụ thuộc vào đầu vào đã duyệt. Khoảng mô phỏng không thay thế KTC hoặc khoảng khả tín. κ là tiên nghiệm.');
 if(sims.some(([,z])=>z.discarded>.1))disc.push('Có kịch bản loại trên 10% lượt mô phỏng. Cần xem lại phân phối đầu vào và báo cáo cả hai phiên bản.');
 const forestRows=forestValues(list);
 for(const [label,z] of sims)if(z.interval.every(v=>ok(v)&&v>0))forestRows.push([label,z.interval[1],z.interval[0],z.interval[2]]);
 add('Hình S5','',['Dòng','N','Biến cố','RR','Cận dưới','Cận trên','Khoảng'],forestRows.map(([id,x,l,h])=>{
  const z=result[id];
  return [id,fmt(z?.n1+z?.n0),fmt(z?.events1+z?.events0),fmt(x,2),fmt(l,2),fmt(h,2),id.startsWith('Q')?'Mô phỏng':'KTC'];
 }),'Chấm tròn chỉ ước lượng và KTC. Hình thoi chỉ trung vị và khoảng mô phỏng. RR trên 1 nghiêng về nguy cơ cao hơn với NSAID.',{forest:forestRows});
 if(Array.isArray(k)&&k.every(v=>ok(v)&&v>0)){
  const path=Array.from({length:61},(_,i)=>{const x=.8+i*.02;return [x,k[1]/x,k[0]/x,k[2]/x];});
  add('Hình S6','Điểm lật κ',['κ₁/κ₀','Trung vị','Cận dưới','Cận trên'],path.map(row=>row.map(v=>fmt(v,2))),'RR = 1 khi κ₁/κ₀ = '+fmt(k[1],2)+'. Cận dưới bằng 1 khi κ₁/κ₀ = '+fmt(k[0],2)+'.',{path,prior:q.prior,markers:[k[1],k[0]],log:true});
 }
 if(q?.otc&&ok(m?.rr?.estimate)){
  const rr=m.rr.estimate;
  const path=Array.from({length:51},(_,i)=>{const p=i/100;return [p,...[1,.5].map(k=>p*k*rr<1?rr*(1-p*k)/(1-p*k*rr):null)];});
  add('Hình S6','Nhiễm phơi nhiễm ở nhánh chứng',['p','k = 1','k = 0,5'],path.map(row=>row.map(v=>fmt(v,2))),'Chỉ vẽ khi mẫu số dương. Màu xanh cho k = 1, màu nâu cho k = 0,5.',{path,markers:q.v2_interval||[]});
 }
 if(reg?.by_arm){
  const arms=arr(reg.by_arm);
  const strata=arr(reg.strata);
  for(const arm of ['systemic','paracetamol']){
   const match=strata.filter(z=>z.arm===arm),g=arms.find(z=>z.arm===arm);
   if(!match.length)continue;
   const fields=['S1','creatinine','admission','both','S2a','S2b','S2c','S2','S3','late'];
   const rows=fields.map(key=>{
    const vals=match.filter(v=>key==='S2'?v.stratum.startsWith('S2'):v.stratum===key||v.component===key);
    const sum=k=>vals.reduce((n,v)=>n+(v[k]||0),0);
    if(key==='S3'||key==='late')return [key==='S3'?g?.s3:g?.s3_late,key==='S3'?0:na,...blank(5),key==='S3'?'Không ước lượng':'Mô tả'];
    const pos=sum('aki'),neg=sum('no_aki');
    return [g?.frame?.[key]??na,pos+neg+sum('indeterminate')+sum('pending'),vals.length?sum('unavailable'):na,vals.length&&!sum('mixed')?sum('definite'):na,vals.length&&!sum('mixed')?sum('probable'):na,neg,sum('indeterminate'),key==='S2'?pct(g?.q2):wilson(wilsonCI(pos,pos+neg))];
   });
   add('Bảng S12','V1 · '+name(arm),FRAME[118].cols,ordered(118,rows),name(arm)+'. KTC Wilson trên hồ sơ đã thẩm định, gộp chắc chắn và nhiều khả năng. Loại không đủ thông tin. S2 gộp theo tỷ trọng từng tầng khi đã đủ kết quả. Chưa có KTC cho tỷ lệ gộp.');
  }
  if(reg.kappa){
   const v=reg.kappa;
   add('Bảng S12','Độ tin cậy',FRAME[121].cols,[['Giữa hai bác sĩ','AKI so với không AKI',v.n,pct(v.agreement),ci(v),pct(v.positive)+' / '+pct(v.negative)]],'Trước trọng tài, bỏ cặp chưa đủ thông tin. KTC kappa xấp xỉ theo phương pháp delta. Khi hai bác sĩ cùng xếp AKI nhưng khác mức chắc chắn, chỉ tính gộp, chưa tự chia hai mức.');
  }
  const v2=['paracetamol','topical','systemic'].map(k=>arms.find(v=>v.arm===k));
  if(v2.some(v=>v?.v2_screened))add('Bảng S13','',FRAME[125].cols,ordered(125,FRAME[125].names.map((_,i)=>v2.map(v=>v?[v.invited,v.contact_summary,pct(v.invited?v.v2_completed/v.invited:null),qtext(v.interview_days),wilson(wilsonCI(v.definite,v.v2_classified)),countPct(v.possible,v.v2_classified),v.days,v.sources,v.cards,v.traditional,v.adherence,v.stratified,pct(v.standardized)][i]??na:na))),'Mẫu V2 tiến cứu riêng. Phân loại bởi dược sĩ. Bốn tầng theo tuổi dưới 65 rồi từ 65, trong mỗi tầng lần lượt eGFR từ 60 rồi dưới 60. Chỉ chuẩn hóa khi đủ tầng trong quần thể đích.');
  add('Bảng S13','Đối chiếu đáp ứng',['Nhánh','Nhóm','N','Tuổi','Nữ','eGFR','Chỉ định'],v2.flatMap(v=>[[v?.respondents,'Hoàn tất'],[v?.others,'Chưa hoàn tất']].filter(([z])=>z?.n).map(([z,k])=>[name(v.arm),k,z.n,qtext(z.age),rate(z.women,z.knownSex),qtext(z.egfr),Object.entries(z.indication||{}).map(([l,n])=>level(l)+' '+fmt(n)).join(', ')||na])),'Theo danh sách V2 đã duyệt, giới hạn ở người đủ tiêu chuẩn đã mời.');
  add('Hình S7','',['Nhánh','V1 lấy mẫu','Đã trích','Đã thẩm định','Trọng tài','V2 sàng lọc','Đủ tiêu chuẩn','Đã phân loại'],arms.map(v=>[name(v.arm),v.sampled??na,v.abstracted??na,v.rated??na,v.arbitrated??na,v.v2_screened,v.v2_eligible,v.v2_classified]),'Nguồn sổ phân công. Không cộng dồn với các bảng tổng hợp nhập tay.','validation');
 }
 if(a.some(z=>z.positiveReviewed+z.negativeReviewed+z.noReference>0))add('Đối chiếu V1','Tổng hợp phiếu một máy',['Nhánh','PPV','AKI trong âm có thông tin','Thiếu chuẩn'],a.map(z=>[name(z.arm),wilson(z.ppv),wilson(z.reviewedNegativeAkiFraction),z.noReference]),'KTC Wilson. Số liệu tổng hợp này không thay thế lấy mẫu V1 theo tầng.');
 if(a.some(z=>z.interviews>0))add('Đối chiếu V2','Tổng hợp phiếu một máy',['Nhánh','Hoàn tất','NSAID ngoài đơn','Chưa rõ'],a.map(z=>[name(z.arm),z.interviews,wilson(z.outsideNsaid),z.outsideNsaidUnknown]),'KTC Wilson. Mẫu số chỉ gồm câu trả lời xác định.');
 if(r.validation?.issues?.length||r.validation?.unlinkedV1||r.validation?.unlinkedV2)disc.push('Còn phiếu xác thực trùng hoặc không ghép được nhánh. Kiểm tra sổ lấy mẫu trước khi diễn giải V1/V2.');
 if(!b.length)todo.push(r.nested?.reason||(r.nested?.status==='no_cases'?'Chưa ghi nhận ca đủ điều kiện trong phần B.':'Bảng 6 và S10–S11 cần tập nguy cơ B1–B3 đã kiểm tra và dung sai thời gian theo dõi.'));
 else nestedTables(r.nested,add);
}
function wilsonCI(k,n){
 if(!ok(k)||!ok(n)||!n||k<0||k>n)return null;
 const z=1.95996398454,p=k/n,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;
 return {k,n,lower:Math.max(0,c-h),upper:Math.min(1,c+h)};
}
function nestedTables(nested,add){
 const b=arr(nested.results);
 const or=v=>ci({...v,estimate:v?.or});
 const estimate=(fit,term)=>or(arr(fit?.estimates).find(v=>v.term==='expo'+term));
 for(const x of b){
  const counts=arr(x.counts);
  if(!counts.length)continue;
  const rows=counts.map(v=>{
   const term=v.background+'_'+v.exposure,ref=term==='both_none';
   return [{both:'ACEi/ARB + lợi tiểu',ace_only:'Chỉ ACEi/ARB',diuretic_only:'Chỉ lợi tiểu'}[v.background],{current:'Đang dùng',recent:'Gần đây',past:'Quá khứ',none:'Không dùng'}[v.exposure],countPct(v.cases,v.ncases),countPct(v.controls,v.ncontrols),ref?'1':estimate(x.crude,term),ref?'1':estimate(x.combined,term),v.exposure==='none'?'1':or(arr(x.combined?.within).find(z=>z.term===term))];
  });
  add('Bảng 6',x.definition,FRAME[65].cols,rows,x.definition+' · Logistic có điều kiện theo tập bắt cặp. Tỷ số chênh ước lượng tỷ số tốc độ. Tham chiếu chung là cả hai thuốc nền và không dùng NSAID trong 365 ngày. '+(x.combined?.method||'')+' '+(x.combined?.reason||''));
  if(x.secondary)add('Bảng S11',x.definition,FRAME[65].cols,arr(x.secondary).map(v=>[x.definition+' · cả hai',v.label,countPct(v.cases,v.ncases),countPct(v.controls,v.ncontrols),or(v.crude),or(v.adjusted),or(v.adjusted)]),'So sánh với không dùng NSAID. Mức thưa chờ mô hình có hiệu chỉnh và đối chiếu độc lập.');
 }
 const reference=[['Lapi 2013 (Anh)','Mã nhập viện','1,31 (1,12–1,53)','1,82 (1,35–2,46)',na],['Dreischulte 2015 (Scotland)','Creatinine tăng ≥ 50%','1,64 (1,25–2,14)',na,na],['Calvo 2023 (Tây Ban Nha)','Nhập viện vì AKI','1,36 (1,32–1,40)','1,60 (chờ KTC)',na]];
 for(const def of ['B2','B3']){
  const v=b.find(z=>z.definition===def);
  if(!v?.counts)continue;
  const dual=['ace_only_current','diuretic_only_current'].map(k=>or(arr(v.combined?.within).find(y=>y.term===k)));
  reference.push(['Nghiên cứu này, '+def,def==='B2'?'Nhập viện':'Creatinine ≥ 1,5 lần nền',estimate(v.combined,'both_current'),or(arr(v.secondary).find(z=>z.label==='≤ 30 ngày')?.adjusted),dual.join(' / ')]);
 }
 if(reference.length>3)add('Bảng 6','Đối chiếu y văn',FRAME[68].cols,reference,'Các dòng y văn theo khung cung cấp, cần đối chiếu toàn văn và phụ lục trước khi in. Calvo gộp metamizole. Cột phối hợp đôi lần lượt là ACEi/ARB và lợi tiểu.');
 const arms=['B1','B2','B3'].flatMap(def=>['cases','controls'].map(k=>arr(nested.baseline).find(x=>x.definition===def)?.[k]));
 const keys=['age','female','entry_year','followup','egfr','diabetes','heart_failure','coronary','cerebrovascular','liver','copd','sglt2','ccb','beta_blocker','metformin','aspirin_low','anticoagulant','steroid','ppi','allopurinol','nephrotoxic_abx','contrast7','paracetamol','visits','tests','creat30'];
 const labels={entry_year:'Năm vào đoàn hệ',followup:'Số ngày trong đoàn hệ',visits:'Lượt khám trong 12 tháng',tests:'Xét nghiệm creatinine trong 12 tháng',creat30:'Creatinine trong 30 ngày quanh chỉ số'};
 add('Bảng S10','',FRAME[107].cols.map((s,i)=>s.replace('xx',fmt(arms[i-1]?.n))),keys.map(k=>[labels[k]||name(k),...arms.map(a=>Array.isArray(a?.[k])?qtext(a[k]):countPct(a?.[k],a?.n))]),'Số ca không có chứng '+fmt(nested.sets_without_controls)+'. '+arr(nested.baseline).map(v=>v.definition+' có '+fmt(v.controls.n/v.cases.n,1)+' chứng/ca, '+fmt(v.repeated)+' người được chọn lặp, '+fmt(v.future_cases)+' chứng về sau thành ca.').join(' '));
}
const esc=x=>String(x??na).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function chart(t){
 if(!t.graph)return '';
 const curve=t.graph==='curve',forest=t.graph.forest;
 let body='',height=218;
 const control='#9b5816',active='#126954';
 const line=(x,y,x2,y2,c='#a8b5b1',w=1)=>'<line x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'" stroke-width="'+w+'"/>';
 const txt=(x,y,v)=>'<text x="'+x+'" y="'+y+'" fill="#29413a" font-size="13">'+esc(v)+'</text>';
 const dot=(x,y,c,fill=c)=>'<circle cx="'+x+'" cy="'+y+'" r="4" stroke-width="1.75" stroke="'+c+'" fill="'+fill+'"/>';
 const box=(x,y,w,h,c,opacity=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" opacity="'+opacity+'" rx="3"/>';
 const path=(coords,color,fill='none',opacity=1)=>coords.length?'<path d="M'+coords.join(' L')+'" stroke="'+color+'" stroke-width="2" fill="'+fill+'" opacity="'+opacity+'"/>':'';
 if(t.graph==='timeline'){
  height=t.rows.length*29+50;
  const X=x=>260+(x+365)*.79;
  body=line(X(0),20,X(0),height-6,control,1.5)+txt(X(0)-24,15,'Ngày 0');
  t.rows.forEach(([k,a,b],i)=>{const y=i*29+35;
   body+=txt(0,y+4,k)+box(X(a),y-6,Math.max(3,X(b)-X(a)),12,a>0?control:active,.85)+txt(628,y+4,a+' → '+b);
  });
 }else if(t.graph==='flow'){
  height=t.rows.length*26+18;
  t.rows.forEach(([label,v],i)=>{
   const root=i<2||label==='Đủ tiêu chuẩn'||label.startsWith('Tập');
   const y=8+i*26,offset=root?12:58;
   if(i)body+=line(24,y-12,24,y+12,active,1.5)+line(24,y+12,offset,y+12,active,1.5);
   body+=box(offset,y,644-offset,23,root?'#c8e7de':'#eff5f2')+txt(offset+20,y+16,label)+txt(565,y+16,fmt(v));
  });
 }else if(t.graph==='validation'){
  height=t.rows.length*90+15;
  t.rows.forEach(([name,...row],i)=>{
   const y=i*90+10;body+=txt(4,y+14,name);
   row.forEach((v,j)=>{const x=6+j*101;body+=box(x,y+22,98,52,j<4?'#daeee8':'#f5e7d7')+txt(x+5,y+39,['V1 lấy mẫu','Trích','Thẩm định','Trọng tài','V2 sàng lọc','Đủ chuẩn','Phân loại'][j])+txt(x+6,y+63,v);});
  });
 }else if(t.graph.hist){
  const h=t.graph.hist,share=a=>h.map(v=>v[a]/h.reduce((sum,row)=>sum+row[a],0));
  const a=share(1),b=share(2),max=Math.max(...a,...b);
  if(!ok(max)||!max)return '';
  body=txt(0,24,pct(max))+line(70,175,675,175)+txt(0,178,'0%');
  for(const [values,c,k] of [[a,active,1],[b,control,2]]){
   body+=txt(275*k-75,15,t.cols[k])+line(275*k-110,11,275*k-85,11,c,4);
   values.forEach((v,i)=>{const w=600/values.length,h=v*145/max;body+=box(72+i*w,175-h,w-2,h,c,.5);});
  }
  for(let i=0;i<=10;i++)body+=txt(66+60*i,196,fmt(i/10,1));
 }else if(t.graph.smds){
  const rows=t.graph.smds.filter(v=>v.slice(1).some(ok));
  if(!rows.length)return '';
  height=rows.length*23+48;
  const max=Math.max(.3,...rows.flatMap(v=>v.slice(1)).filter(ok)),X=v=>338+350*v/max;
  body=line(X(.1),20,X(.1),height-8,control)+txt(335,14,'0')+txt(X(.1)-5,14,'0,1')+txt(672,14,fmt(max,2));
  rows.forEach(([k,x,y],i)=>{const p=32+23*i;body+=txt(2,p+4,k.slice(0,46))+line(338,p,688,p,'#e1e9e7')+(ok(x)?dot(X(x),p,control,'white'):'')+(ok(y)?dot(X(y),p,active):'');});
 }else if(t.graph.path){
  const rows=t.graph.path,log=t.graph.log,T=x=>log?Math.log(x):x;
  const values=rows.flatMap(v=>v.slice(1)).filter(ok).map(T);
  const max=Math.max(...values,T(1)),min=Math.min(...values,T(1));
  const X=v=>70+590*(v-rows[0][0])/(rows.at(-1)[0]-rows[0][0]),Y=v=>173-(T(v)-min)/(max-min||1)*150;
  const prior=t.graph.prior;
  if(prior?.length===4){const a=Math.max(70,X(prior[1])),b=Math.min(660,X(prior[2]));if(b>a)body+=box(a,22,b-a,151,control,.12);}
  body+=line(70,175,660,175)+line(70,Y(1),660,Y(1),control)+txt(15,16,'RR')+txt(3,40,fmt(log?Math.exp(max):max,2))+txt(3,174,fmt(log?Math.exp(min):min,2));
  for(const v of t.graph.markers.filter(ok))if(X(v)>=70&&X(v)<=660)body+=line(X(v),20,X(v),174,'#9ba6a4');
  for(let i=0;i<rows.length;i+=10)body+=txt(X(rows[i][0])-9,198,fmt(rows[i][0],2));
  const pts=j=>rows.filter(r=>ok(r[j])).map(v=>X(v[0])+','+Y(v[j]));
  if(log)body+=path([...pts(2),...pts(3).reverse()],'none',active,.12);else body+=path(pts(2),control);
  body+=path(pts(1),active);
 }else if(curve||t.graph.curve){
  const points=t.graph.curve||t.rows.map(([day,a,b])=>({day,systemic:parseFloat(a.replace(',','.'))/100,control:parseFloat(b.replace(',','.'))/100}));
  if(!points.every(v=>[v.day,v.systemic,v.control].every(ok)))return '';
  const max=Math.max(.0001,t.graph.max||0,...points.flatMap(v=>[v.systemic,v.control]));
  const X=v=>74+v*20,Y=v=>175-v/max*145;
  body=line(74,25,74,175)+line(74,175,675,175)+txt(2,33,pct(max))+txt(34,177,'0%');
  for(const d of [0,7,14,21,30])body+=txt(X(d)-5,196,d);
  for(const [key,c,x,n] of [['systemic',active,200,'NSAID toàn thân'],['control',control,400,'Paracetamol']]){
   const pts=k=>points.map(v=>X(v.day)+','+Y(v[k]));
   if(points.every(v=>ok(v[key+'_low'])&&ok(v[key+'_high'])))body+=path([...pts(key+'_low'),...pts(key+'_high').reverse()],'none',c,.13);
   body+=line(x,14,x+25,14,c,3)+txt(x+32,18,n)+'<path fill="none" stroke="'+c+'" stroke-width="2.5" d="M74 175'+points.map(v=>'H'+X(v.day)+'V'+Y(v[key])).join('')+'"/>';
  }
 }else if(forest?.length){
  height=forest.length*30+48;
  const lim=Math.max(.1,...forest.flatMap(row=>row.slice(1).map(v=>Math.abs(Math.log(v)))));
  const X=v=>427+164*Math.log(v)/lim;
  body=line(427,3,427,height-31)+txt(405,height-12,'RR = 1')+txt(225,height-12,'← Paracetamol')+txt(485,height-12,'NSAID toàn thân →');
  forest.forEach(([k,x,l,h],i)=>{const y=i*30+17,sim=k.startsWith('Q'),c=sim?control:active;
   body+=txt(4,y+4,k)+line(X(l),y,X(h),y,c,2)+(sim?path([[X(x)-5,y],[X(x),y-5],[X(x)+5,y],[X(x),y+5],[X(x)-5,y]],c,c):dot(X(x),y,c))+txt(615,y+4,fmt(x,2));
  });
 }else return '';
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
export function wordReport(m,figures=new Map()){
 const ns='http'+'://schemas.openxmlformats.org/';
 const p=(s,size=22,b=false,color='223F38')=>'<w:p><w:pPr><w:spacing w:after="'+(size>20?110:45)+'"/>'+(b&&size>=22?'<w:keepNext/>':'')+'</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>'+(b?'<w:b/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+esc(s)+'</w:t></w:r></w:p>';
 const pictures={},links=[];
 const drawing=t=>{
  const fig=figures.get(t);if(!fig)return '';
  const id=links.length+1,src='media/figure'+id+'.png',cx=Math.round(Math.min(5950000,8200000*720/fig.height)),cy=Math.round(cx*fig.height/720);
  pictures['word/'+src]=fig.image;
  links.push('<Relationship Id="img'+id+'" Type="'+ns+'officeDocument/2006/relationships/image" Target="'+src+'"/>');
  return '<w:p><w:r><w:drawing><wp:inline xmlns:wp="'+ns+'drawingml/2006/wordprocessingDrawing" xmlns:a="'+ns+'drawingml/2006/main" xmlns:r="'+ns+'officeDocument/2006/relationships" xmlns:pic="'+ns+'drawingml/2006/picture">'+
   '<wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+id+'" name="'+esc(t.id)+'" descr="'+esc(t.title)+'"/><a:graphic><a:graphicData uri="'+ns+'drawingml/2006/picture"><pic:pic>'+
   '<pic:nvPicPr><pic:cNvPr id="'+id+'" name="figure'+id+'.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="img'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'+
   '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
 };
 const title=s=>p(s,27,true,'126954');
 let body=p(stamp(m),18,true)+p(m.title,34,true)+p(m.status,23,true,'126954');
 for(const [k,lines] of paragraphs(m))body+=title(k)+lines.map(s=>p(s)).join('');
 for(const t of allTables(m)){
  const n=t.cols.length,w=Math.floor(9700/n);
  body+=title(t.id+' · '+t.title)+drawing(t)+'<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+('<w:gridCol w:w="'+w+'"/>').repeat(n)+'</w:tblGrid>'+
  [t.cols,...t.rows].map((row,i)=>'<w:tr>'+(i?'':'<w:trPr><w:tblHeader/></w:trPr>')+row.map(v=>'<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/><w:shd w:fill="'+(i?(i%2?'EFF5F2':'FFFFFF'):'155B4D')+'"/></w:tcPr>'+p(v,n>5?16:18,!i,i?'163831':'FFFFFF')+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>'+p(t.caption||'',18);
 }
 body+=p(caution,19);
 return {...pictures,...(links.length?{'word/_rels/document.xml.rels':'<Relationships xmlns="'+ns+'package/2006/relationships">'+links.join('')+'</Relationships>'}:{}),'[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 '_rels/.rels':'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
 'word/document.xml':'<w:document xmlns:w="'+ns+'wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1050" w:left="1100" w:right="1100" w:bottom="1050"/></w:sectPr></w:body></w:document>'};
}

// Rasterize only the internally generated, escaped SVG. All work stays in memory.
export async function wordWithFigures(m){
 const figures=new Map();
 for(const t of m.tables){
  const svg=chart(t);if(!svg)continue;
  const height=Number(svg.match(/viewBox="0 0 720 (\d+)"/)?.[1]);
  if(!height||height>6500)throw Error('Hình quá cao để đưa vào Word. Hãy kiểm tra số mức của biến.');
  const canvas=document.createElement('canvas'),image=new Image();
  canvas.width=1440;canvas.height=height*2;
  const markup=svg.replace('<svg ','<svg xmlns="http'+'://www.w3.org/2000/svg" width="1440" height="'+canvas.height+'" font-family="Arial,sans-serif" ').replace(/ style="[^"]*"/,'');
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(markup);
  await image.decode();
  const g=canvas.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height);
  g.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw Error('Không tạo được hình cho Word.');
  figures.set(t,{image:new Uint8Array(await blob.arrayBuffer()),height});
 }
 return wordReport(m,figures);
}
