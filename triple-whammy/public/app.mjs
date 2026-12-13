import {TABLES,RAW_TABLES,VERSION,emptyData,validateData,normalizeRow,csvRows,mergeTables,templateCSV} from './schema.mjs';
import {analyze,demoData,labels,sourceCheck} from './engine.mjs';
import {formFiles,checkFormFiles,sampleFormFiles,templates,a0Template,a8Template} from './form-a.mjs';
import {outputStatus} from './output-catalog.mjs';
const demo=document.querySelector('meta[name="tw-mode"]').content==='demo';
const $=s=>document.querySelector(s),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n===null||n===undefined?'—':Number(n).toLocaleString('vi-VN',{maximumFractionDigits:2}),pct=(a,b)=>b?fmt(a/b*100)+'%':'—';
let stagedA=null,indexState=null;
async function indexedLoad(post=false){
 if(demo)return;
 const r=await fetch('./api/index',{method:post?'POST':'GET',cache:'no-store'});
 if(!r.ok)throw Error('Không thể xử lý lô HIS. Xem lại trạng thái máy chủ và khóa dữ liệu.');
 indexState=await r.json();
}
function indexedCard(){
 if(demo||!indexState?.enabled)return '';
 const st=indexState,z=st.summary;
 const actions=button('Cập nhật tiến độ','index-status')+(!st.running&&!data.settings.locked?button('Kiểm tra lô tại cơ sở','index-start',true):'');
 return '<section class="card form-link"><div class="eyebrow">A0–A8 · NHẬP LÔ LỚN</div><h2>Nguồn HIS tại máy chủ</h2><p>Đọc 9 tệp từ thư mục IT đã duyệt. Bản lưu này tách khỏi sổ nhập tay và chưa chuyển sang phân tích R.</p><div class="actions">'+actions+'</div>'+
 (st.running?'<p role="status">Đang xử lý. Có thể rời trang và quay lại kiểm tra.</p>':st.status==='rejected'?'<p class="status err">Lô bị từ chối. Kiểm tra tệp, danh mục và khóa nguồn tại cơ sở.</p>':st.status==='started'?'<p>Cần đối chiếu lần chạy bị gián đoạn với IT.</p>':z?'<h3>Lô '+esc(z.version.slice(0,12))+(z.reused?' · Đã có bản giống hệt':'')+'</h3><p>'+esc(z.created)+'</p><div class="metrics">'+metric('Số người',z.pooled.patients)+metric('Đủ tiêu chuẩn sơ bộ',z.pooled.selected)+metric('Đủ theo dõi',z.pooled.complete)+metric('AKI gộp',z.pooled.events)+'</div>'+simpleTable(['Chỉ số A11','Số dòng'],[['Thiếu creatinin nền',z.quality.missing_baselines],['Thiếu số ngày',z.quality.raw_days_missing],['Đơn trùng',z.quality.duplicates_rx],['Xét nghiệm trùng',z.quality.duplicates_labs],['Phiếu tiêu chuẩn cần đối chiếu',z.pending.reviews],['Phiếu hiệp biến cần đối chiếu',z.pending.covariates]])+button('Tải QC lô HIS','index-download'):'<p>Chưa chạy lô nào.</p>')+'</section>';
}
let data=demo?demoData():emptyData(),version=0,view='overview',table='patients',edit=null,page=0,search='',notice='',busy=false,analysisState=null;
const nav={overview:'Tổng quan',data:'Nhập dữ liệu',progress:'Tiến độ & kết quả',validation:'Xác thực',report:'Bản thảo & xuất',settings:'Thiết lập'};
const metric=(label,n,hint='')=>'<div class="metric"><small>'+esc(label)+'</small><strong>'+fmt(n)+'</strong><small>'+esc(hint)+'</small></div>';
const button=(label,action,primary=false)=>'<button '+(primary?'class="primary" ':'')+'data-action="'+esc(action)+'">'+esc(label)+'</button>';
const go=(label,target)=>'<button data-view="'+esc(target)+'">'+esc(label)+'</button>';
const heading=(kicker,title,desc,actions='')=>'<div class="heading"><div><div class="eyebrow">'+esc(kicker)+'</div><h1>'+esc(title)+'</h1><p class="muted">'+esc(desc)+'</p></div><div class="actions">'+actions+'</div></div>';
const tab=(k)=>'<button data-table="'+k+'" class="'+(k===table?'active':'')+'">'+esc(TABLES[k].label)+'</button>';
const target=(n,total)=>'<div class="progress" role="progressbar" aria-valuenow="'+Math.min(100,Math.round(n/total*100))+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+Math.min(100,n/total*100)+'%"></span></div>';
const simpleTable=(headers,rows)=>'<div class="table-wrap"><table><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td class="wraptext">'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function render(){const a=analyze(data,{demo});$('#app').innerHTML='<div class="shell"><header class="wrap"><div class="top"><div class="brand"><span class="logo">+</span><span>PharmaDesk<small>NGHIÊN CỨU NGOẠI TRÚ · 2027</small></span></div><div class="actions">'+(demo?'<a class="btn" href="./nhap-lieu/">Tải sổ trống</a><a class="btn" href="./forms.html" target="_blank" rel="noopener">Phiếu V1 và V2 ↗</a><a class="btn" href="../">Vancomycin</a>':'')+'<span class="tag">'+(demo?'Minh họa · không lưu hồ sơ thật':'Kho riêng nội bộ · v'+version)+'</span></div></div><nav class="nav" aria-label="Điều hướng">'+Object.entries(nav).map(([k,v])=>'<button data-view="'+k+'" class="'+(k===view?'active':'')+'">'+esc(v)+'</button>').join('')+'</nav></header><div class="wrap content"><div class="notice">'+(demo?'DỮ LIỆU GIẢ LẬP. Chỉ dùng mã SIM-. Không nhập thông tin người bệnh thật. Tải lại trang sẽ đặt lại phiên thử.':'Kho nghiên cứu ngoại trú riêng. Chỉ dữ liệu đã giả danh, sau phê duyệt; giữ bảng khóa tại cơ sở. Kết quả theo nhánh vẫn được che.')+'</div><p class="status '+(notice.startsWith('Lỗi:')?'err':'')+'" role="status">'+esc(notice)+'</p>'+({overview:overview,data:dataView,progress:progress,validation:validation,report:report,settings:settings}[view])(a)+'<div class="footer">Triple Whammy · đề cương 1.4, 13/12/2026 · bộ khung pilot '+VERSION+' · UTC+07:00 · Không phải công cụ kê đơn.</div></div></div>';bind();}
function overview(a){return heading('THU THẬP DỮ LIỆU','Triple Whammy & AKI 30 ngày','Ngoại trú · NSAID toàn thân trên nền ACEi/ARB và lợi tiểu.',go('Nhập dữ liệu','data')+go('Xem tiến độ','progress'))+'<div class="metrics">'+metric('Người bệnh nguồn',a.patients)+metric('Đợt ứng viên A',a.candidates)+metric('Biến cố AKI gộp',a.events,'Hai nhánh chính, đủ 30 ngày')+metric('Cần rà soát',a.pending)+'</div><section class="card"><div class="eyebrow">TIẾN ĐỘ CỠ MẪU THEO BIẾN CỐ</div><h2>'+fmt(a.events)+' / 215 biến cố AKI</h2>'+target(a.events,215)+'<p class="muted">Mốc tối thiểu HR 1,5, phân bổ 1:2. Mốc 513 biến cố cho HR 1,3 theo bảng cỡ mẫu. Không xem biến cố theo nhánh trước cổng đề cương.</p></section><div class="grid"><section class="card"><div class="eyebrow">PHẦN A · CHÍNH</div><h2>Đoàn hệ người mới dùng</h2><p>So sánh NSAID toàn thân với paracetamol; NSAID bôi là chứng phụ. Sàng lọc tự động từ lịch sử thuốc, xét nghiệm và phiếu rà soát.</p>'+go('Mở tiến độ','progress')+'</section><section class="card"><div class="eyebrow">PHẦN B · PHỤ</div><h2>Bệnh-chứng lồng</h2><p>Đếm ứng viên đoàn hệ nguồn riêng. B1 mọi AKI, B2 nhập viện mã AKI, B3 creatinine ≥ 1,5 lần nền. Tập nguy cơ cần được duyệt trước khi phân tích ở giai đoạn 5.</p>'+metric('Ứng viên nguồn B',a.bPotential,'Sơ bộ, chưa loại trừ đầy đủ')+'</section></div><section class="card spaced"><h2>Nhập một lần, liên kết sáu bảng</h2><div class="steps">'+RAW_TABLES.map((k,i)=>'<div class="step"><b>'+String(i+1).padStart(2,'0')+'</b><div><strong>'+esc(TABLES[k].label)+'</strong><p>'+fmt(a.rows[k])+' dòng đã nhập</p></div></div>').join('')+'</div></section>';}
function field(f,value){const required=f.required?' required':'',name=esc(f.key);let control;if(f.type==='select')control='<select id="field-'+name+'" name="'+name+'"'+required+'><option value="">Chọn</option>'+f.options.map(x=>'<option value="'+esc(x)+'" '+(x===value?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>';else control='<input id="field-'+name+'" name="'+name+'" type="'+(f.type==='datetime'?'text':f.type==='code'?'text':f.type)+'" '+(f.type==='number'?'step="any" min="0" ':'')+(f.type==='datetime'?'placeholder="YYYY-MM-DDTHH:mm" ':'')+'value="'+esc(value||'')+'"'+required+'>';return '<div class="field"><label for="field-'+name+'">'+esc(f.label)+(f.required?' *':'')+'</label>'+control+'</div>';}
function dataView(a){const def=TABLES[table],rows=data.tables[table],filtered=rows.filter(r=>!search||[r.id,r.patient_id].some(x=>String(x||'').toLowerCase().includes(search.toLowerCase()))),shown=filtered.slice(page*30,page*30+30),selected=edit===null?{}:rows.find(r=>r.id===edit)||{},locked=data.settings.locked;
 return heading('SỔ DỮ LIỆU NGOẠI TRÚ','Nhập và đối chiếu','Chọn bảng hoặc nhập nhiều CSV liên kết. Không nhập lại dữ liệu Vancomycin.',button('Tải mẫu CSV pilot','templates'))+indexedCard()+renderFormA()+qualitySummary(data.quality,data.tables)+'<div class="card"><h2>Nhập nhiều bảng CSV</h2><p class="muted">Tên tệp đúng tên bảng: patients.csv, visits.csv, prescriptions.csv, labs.csv, admissions.csv, procedures.csv. Có thể thêm reviews.csv và hai bảng xác thực. Nhập gộp kiểm tra khóa liên kết; lỗi hoặc trùng mã sẽ không ghi.</p><input type="file" id="csv-files" accept=".csv" multiple '+(locked?'disabled':'')+'><div class="actions spaced">'+button('Nhập các CSV đã chọn','import',true)+'</div></div><div class="tabs">'+Object.keys(TABLES).map(tab).join('')+'</div><section class="card"><h2>'+esc(def.label)+'</h2><p>'+fmt(rows.length)+' dòng · bảng nội bộ sau chuẩn hóa</p><form id="row-form"><fieldset '+(locked?'disabled':'')+'><div class="fields">'+def.fields.map(f=>field(f,selected[f.key])).join('')+'</div><div class="actions spaced"><button class="primary" type="submit">'+(edit===null?'Lưu dòng mới':'Lưu thay đổi')+'</button>'+button('Hủy chỉnh sửa','cancel')+button('Tải CSV mẫu bảng này','template')+'</div></fieldset></form></section><section class="card"><div class="heading"><h2>Danh sách dòng đã lưu</h2><input class="search" id="search" placeholder="Tìm mã nghiên cứu" value="'+esc(search)+'"></div><div class="table-wrap"><table><thead><tr>'+def.fields.map(f=>'<th>'+esc(f.label)+'</th>').join('')+'<th>Thao tác</th></tr></thead><tbody>'+shown.map(r=>'<tr>'+def.fields.map(f=>'<td>'+esc(r[f.key]||'—')+'</td>').join('')+'<td><button data-edit="'+esc(r.id)+'" '+(locked?'disabled':'')+'>Mở</button></td></tr>').join('')+'</tbody></table></div><p>'+fmt(filtered.length)+' dòng phù hợp · Trang '+(page+1)+'</p><div class="actions"><button data-action="prev" '+(!page?'disabled':'')+'>Trước</button><button data-action="next" '+((page+1)*30>=filtered.length?'disabled':'')+'>Sau</button></div></section>';}
function progress(a){const arms=Object.entries(a.counts).map(([k,v])=>[labels[k],fmt(v)]),reasons=Object.entries({...a.exclusions,...a.pendingReasons}).map(([k,v])=>[k,fmt(v)]);let comp='';if(a.syntheticComparison)comp='<section class="card"><h2>Đối chiếu thô · CHỈ GIẢ LẬP</h2>'+simpleTable(['Nhánh','n','AKI','Nguy cơ thô'],a.syntheticComparison.map(x=>[labels[x.arm],x.n,x.events,pct(x.events,x.n)]))+'<p>Không phải RR/RD hiệu chỉnh theo SAP. Không dùng để kết luận.</p></section>';
 return heading('KẾT QUẢ THEO GIAI ĐOẠN','Tiến độ & kết quả','Tự tính lại sau mỗi lần lưu; không cộng hồ sơ chưa đủ điều kiện hoặc chưa đủ cửa sổ theo dõi.')+(!a.configured?'<div class="notice">Chưa cấu hình giai đoạn nghiên cứu và ngày dữ liệu đủ.</div>':'')+'<div class="metrics">'+metric('Đợt đủ tiêu chuẩn A',a.selected)+metric('So sánh chính',a.primary)+metric('Đủ cửa sổ & đánh giá được',a.complete)+metric('Chưa đủ 30 ngày',a.followupPending)+'</div><section class="card"><h2>Giai đoạn 0 · Khả thi (che kết cục theo nhánh)</h2>'+simpleTable(['Nhánh khởi trị','Đợt đủ tiêu chuẩn'],arms)+'<div class="metrics spaced">'+metric('Tổng AKI gộp',a.events)+metric('Có xét nghiệm',a.tests)+metric('Không xét nghiệm/nhập viện AKI',a.noRecorded)+metric('Mốc tối thiểu',215)+'</div>'+target(a.events,215)+'<p>'+fmt(a.events)+' / 215 · '+fmt(a.events)+' / 513 biến cố. Không có xét nghiệm và không nhập viện vì AKI chỉ tính không AKI khi đủ cửa sổ 30 ngày.</p></section><div class="grid"><section class="card"><h2>Lưu đồ chọn mẫu</h2>'+simpleTable(['Bước','Số đợt'],[['Ứng viên',a.candidates],['Loại',a.excluded],['Chờ rà soát',a.pending],['Đợt sau không lấy',a.later],['Đủ tiêu chuẩn đầu tiên',a.selected],['So sánh chính',a.primary]])+'</section><section class="card"><h2>Cờ cần bổ sung</h2>'+simpleTable(['Cờ đầu tiên','Số đợt'],reasons.length?reasons:[['Không có cờ trong nhóm đang xét',0]])+'<p>Đơn thiếu số ngày: '+a.assumedDays+' (giả định 30 ngày). Thuốc chưa phân nhóm: '+a.unknownDrugs+'. Xét nghiệm nội trú chưa xác nhận 24h: '+a.inpatientTimeUnclear+'. Đợt đủ 30 ngày nhưng kết cục chưa rõ do thiếu giờ hoặc nơi xét nghiệm: '+a.outcomePending+'.</p></section></div><section class="card spaced"><h2>Cổng phân tích đề cương</h2>'+gates().map(([label,ok,detail])=>'<div class="checkline"><span><strong>'+esc(label)+'</strong><br><small>'+esc(detail)+'</small></span><span class="pill">'+(ok?'Đã ghi nhận':'Chưa đạt')+'</span></div>').join('')+'<p class="notice">Bộ phân tích R chạy trên máy chủ cơ sở theo SAP đã cấu hình. Không mở kết cục chính khi chưa khóa dữ liệu; các mô-đun phụ chưa nghiệm thu được ghi rõ.</p></section>'+renderAnalysis()+comp;}
function gates(){const s=data.settings;return [['0 · Đạo đức và danh mục',!!(s.ethics_ref&&s.dictionary_ref),'Phê duyệt trước cả kiểm tra khả thi. Đối chiếu ICD/ATC tại cơ sở.'],['1 · Đăng ký và SAP',!!(s.registration_ref&&s.sap_ref),'Đăng ký trước phân tích kết cục theo nhánh.'],['2 · Đối chiếu độc lập',!!s.independent_check_ref,'Hai lập trình viên; đối chiếu 5% hồ sơ.'],['3 · Chẩn đoán sai lệch',!!s.diagnostic_ref,'Cân bằng, xét nghiệm, chứng âm/dương; đánh giá ba bậc.'],['4 · Khóa bộ dữ liệu',s.locked,'Chưa thay thế phê duyệt SAP hoặc nghiệm thu thống kê.']];}
let studyProgress=null;
async function getProgress(post=false){
 if(demo)return;
 const res=await fetch('./api/validation',post?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedVersion:version})}:{cache:'no-store'});
 const z=await res.json();if(!res.ok)throw Error(z.error||'Chưa tải được tiến độ.');
 studyProgress=z;
}
function progressCard(){
 if(demo)return '';
 const v=studyProgress;
 return '<section class="card form-link"><h2>Tiến độ phiếu B–I</h2>'+
 (v?'<div class="metrics">'+metric('V1 được giao',v.assigned)+metric('Có bản trích',v.abstracted)+metric('Đã có hai ý kiến',v.dual)+metric('Đợi trọng tài',v.awaiting_arbitration)+metric('V1 đã chốt',v.closed)+metric('V2 sàng lọc',v.enrolled)+metric('Đã phỏng vấn',v.interviews)+metric('Đã đối chiếu thuốc',v.classified)+'</div>':'')+
 '<div class="actions">'+button('Cập nhật số phiếu','review-status')+(v?.canAssign&&!v.assigned&&!data.settings.locked?button('Giao mẫu V1 đã duyệt','review-sample',true):'')+'</div><p>Mã nối và tầng lấy mẫu chỉ nằm tại máy chủ. Số liệu phiếu B–I báo cáo riêng với bảng tổng hợp cũ để tránh cộng trùng.</p></section>';
}
function validation(a){return heading('NGHIÊN CỨU CON','Xác thực kết cục và phơi nhiễm','V1 rà soát hồ sơ · V2 phỏng vấn có chấp thuận riêng.')+progressCard()+'<section class="card form-link"><h2>Phiếu B–I theo vai trò</h2><p>'+(demo?'Thử trích hồ sơ, thẩm định độc lập và phỏng vấn trên dữ liệu giả. Phiếu mở ở thẻ riêng, tách khỏi hai bảng tổng hợp bên dưới.':'Dùng tài khoản được phân công tại đường dẫn forms.html. Số phiếu cập nhật theo phân công và tách khỏi hai bảng tổng hợp cũ.')+'</p>'+(demo?'<a class="btn" href="./forms.html" target="_blank" rel="noopener">Mở phiếu B–I ↗</a>':'')+'</section>'+'<div class="grid"><section class="card"><h2>V1 · Xác thực AKI</h2>'+metric('Phiếu có chuẩn tham chiếu',a.validation.v1)+'<p>Rà soát mọi ca dương tính nếu tổng ≤500; khoảng 250 hồ sơ âm tính có thông tin mỗi nhánh. Không gán âm thật cho người không có chuẩn tham chiếu.</p><button data-table="validation_outcome">Bảng tổng hợp V1</button></section><section class="card"><h2>V2 · Khảo sát NSAID ngoài đơn</h2>'+metric('Phỏng vấn hoàn tất hợp lệ',a.validation.v2,'Mục tiêu tổng 473; 323 chứng + 150 NSAID')+target(a.validation.v2,473)+'<p>Ngày 30 ±5. Chấp thuận văn bản hoặc lời qua điện thoại có chứng kiến. Không lưu số điện thoại, tên hoặc thông tin liên hệ.</p><button data-table="validation_exposure">Bảng tổng hợp V2</button></section></div><section class="card spaced"><h2>Phân tích sai lệch định lượng</h2><p>Cần thông số V1 và V2 đã được duyệt trước khi chạy các kịch bản sai lệch. Không thể suy độ nhạy toàn phần từ nhóm không xét nghiệm.</p></section>';}
function report(a){return heading('BÁO CÁO TỰ CẬP NHẬT','Bản thảo & xuất dữ liệu','Bản nháp khả thi, không phải bản thảo kết quả cuối cùng.',button('Tải JSON thống kê gộp','export',true)+button('Tải bản thảo HTML','report-html')+(!demo?button('Sao lưu dữ liệu nội bộ','backup'):'') )+'<article class="card report"><div class="eyebrow">'+(demo?'MINH HỌA':'BẢN THẢO KHẢ THI')+'</div><h1>Triple Whammy và tổn thương thận cấp 30 ngày ở bệnh nhân ngoại trú</h1><p>Đề cương 1.4 · 13/12/2026</p><h2>Mục tiêu</h2><p>Ước tính RR và RD AKI 30 ngày khi khởi trị NSAID toàn thân so với paracetamol trên nền ACEi/ARB kèm lợi tiểu; nghiên cứu bệnh-chứng lồng phụ.</p><h2>Phương pháp</h2><p>Đoàn hệ hồi cứu người mới dùng, nhóm chứng hoạt tính. Creatinine nền trung vị ngày −90 đến −8; nếu thiếu dùng −365 đến −91. Kết cục từ creatinine hoặc nhập viện mã AKI, ngày 1–30. Phân tích chính dự kiến điểm xu hướng logistic, trọng số chồng lấp, Poisson cải biên, liên kết đồng nhất và đa điền khuyết; chưa triển khai đầy đủ các ước lượng.</p><h2>Tiến độ hiện tại</h2><p>'+fmt(a.patients)+' người bệnh nguồn, '+fmt(a.candidates)+' đợt ứng viên, '+fmt(a.primary)+' đợt thuộc so sánh chính, '+fmt(a.complete)+' đủ cửa sổ theo dõi và đánh giá được, '+fmt(a.events)+' biến cố gộp. '+(analysisState?.final?'Kết quả theo nhánh cần được nghiệm thu.':'Kết quả theo nhánh đang che.')+'</p><h2>Khung bảng và hình</h2>'+simpleTable(['Mã','Đầu ra','Giai đoạn','Trạng thái'],outputStatus(a,analysisState,data.settings).map(x=>[x.id,x.name,x.required,x.status]))+'<h2>Kết quả phân tích đã xác nhận phiên bản</h2>'+renderAnalysis(true)+'<h2>Hạn chế</h2><p>Thiếu xét nghiệm, NSAID ngoài đơn, nhiễu do chỉ định và dữ liệu ngoài hệ thống. Chưa xác minh danh mục mã và biến dẫn xuất tại bệnh viện. Không suy diễn nhân quả hoặc hiệu quả lâm sàng từ kết quả gộp.</p></article>';}
function settings(a){const s=data.settings,defs=[['study_start','Ngày bắt đầu','date'],['study_end','Ngày kết thúc','date'],['extract_through','Dữ liệu đủ đến','date'],['ethics_ref','Tham chiếu đạo đức','text'],['dictionary_ref','Danh mục/từ điển đã chốt','text'],['registration_ref','Mã đăng ký','text'],['sap_ref','Phiên bản SAP','text'],['independent_check_ref','Biên bản đối chiếu 5%','text'],['diagnostic_ref','Biên bản cân bằng/chứng âm/dương','text']];return heading('ĐỀ CƯƠNG 1.4','Thiết lập nghiên cứu','Các thông tin chưa chốt giữ trống. Không tự tạo số phê duyệt.')+'<section class="card"><form id="settings-form"><fieldset '+(s.locked?'disabled':'')+'><div class="fields">'+defs.map(([key,label,type])=>field({key,label,type},s[key])).join('')+'</div><div class="actions spaced"><button type="submit" class="primary">Lưu thiết lập</button></div></fieldset></form><p class="muted">Nhập các tham chiếu không thay thế xác minh độc lập. Kết quả R chỉ mở qua máy chủ cơ sở sau khi cấu hình SAP và đạt cổng tương ứng.</p><div class="actions">'+(demo?button('Mô phỏng khóa và mở bảng thô','demo-lock')+button('Đặt lại bộ giả lập','reset'):button('Khóa bộ dữ liệu','lock'))+'</div></section><section class="card"><h2>Tài liệu cần đối chiếu</h2><p>Kiểm tra đề cương 1.4, SAP 1.2, bộ mẫu A 1.0 và danh mục mã của cơ sở trước phân tích chính thức.</p></section>';}
async function persist(next){
 const checked=validateData(next,{demo});
 if(!demo){const res=await fetch('./api/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedVersion:version,data:checked}),cache:'no-store'});if(!res.ok){const e=await res.json().catch(()=>({error:'Không lưu được.'}));throw Error(e.error||'Không lưu được.');}const r=await res.json();version=r.version;data=r.data;analysisState=null;await refreshAnalysis();}else data=checked;
 stagedA=null;notice=demo?'Đã lưu trong phiên giả lập. Kết quả gộp đã cập nhật.':'Máy chủ xác nhận phiên bản '+version+'. Kết quả gộp đã cập nhật.';
}
function download(name,text,type='text/csv;charset=utf-8'){const u=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
async function action(a){if(busy)return;busy=true;try{if(a==='prev')page=Math.max(0,page-1);else if(a==='next')page++;else if(a==='cancel')edit=null;else if(a==='template')download(table+'.csv',templateCSV(table));else if(a==='form-a-template'){download('TW-Bieu-mau-A-1.0.zip',zipTextFiles({...templates(),'A0.json':JSON.stringify(a0Template(),null,2),'A8.json':JSON.stringify(a8Template(),null,2)}),'application/zip');}else if(a==='form-a-import'){await stageFormA(false);}
 else if(a==='review-status'&&!demo){await getProgress();}
 else if(a==='review-sample'&&!demo){if(confirm('Giao V1 từ bản dữ liệu đang hiển thị? Không thể tạo lại sau khi giao.'))await getProgress(true);}
 else if(a==='index-start'&&!demo){if(confirm('Kiểm tra và lưu bản trích HIS tại cơ sở? Sổ nhập tay giữ nguyên.'))await indexedLoad(true);}
 else if(a==='index-status'&&!demo){await indexedLoad();}
 else if(a==='index-download'&&!demo&&indexState?.summary){download('QC-'+indexState.summary.version.slice(0,12)+'.json',JSON.stringify(indexState.summary,null,2),'application/json');}
 else if(a==='sample-check'){await stageFormA(true);}
 else if(a==='sample-download'&&demo){download('TW-SIM-3-ca.zip',zipTextFiles(sampleFormFiles()),'application/zip');}
 else if(a==='apply-form-a'){await applyFormA();}
 else if(a==='cancel-form-a'){stagedA=null;notice='Đã bỏ bản xem trước. Dữ liệu hiện tại không đổi.';}
 else if(a==='quality-form-a'&&stagedA?.source===data){download('TW-'+(demo?'SIM-':'')+'kiem-tra-A.json',JSON.stringify({mode:demo?'synthetic':'institution',saved:false,quality:stagedA.quality},null,2),'application/json');}else if(a==='templates'){download('TW-bo-mau-CSV-pilot.zip',zipTextFiles(Object.fromEntries(Object.keys(TABLES).map(k=>[k+'.csv',templateCSV(k)]))),'application/zip');}else if(a==='report-html'){const article=document.querySelector('.report');if(!article)throw Error('Mở bản thảo trước khi xuất');download('TW-ban-thao-'+(demo?'SIM':'v'+version)+'.html','<!doctype html><html lang="vi"><meta charset="utf-8"><title>Bản thảo nghiên cứu</title><body>'+article.outerHTML+'</body></html>','text/html;charset=utf-8');}else if(a==='export')download('TW-'+(demo?'MINH-HOA':'kha-thi')+'.json',JSON.stringify({schema:VERSION,mode:demo?'synthetic':'pooled_feasibility',generatedAt:new Date().toISOString(),version,summary:analyze(data,{demo}),quality:data.quality||null},null,2),'application/json');
 else if(a==='refresh-analysis'&&!demo){await refreshAnalysis();notice='Đã tải trạng thái phân tích.';}
 else if(['run-diagnostics','run-final'].includes(a)&&!demo){const stage=a==='run-final'?'final':'diagnostics';notice='Đang chạy R trên máy chủ cơ sở…';render();const r=await fetch('./api/analysis',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedVersion:version,stage}),cache:'no-store'});const payload=await r.json();if(!r.ok)throw Error(payload.error||'R chưa hoàn tất.');await refreshAnalysis();notice='Đã tính từ phiên bản '+version+'; cần rà soát trước nghiệm thu.';}
 else if(a==='export-analysis'&&!demo&&analysisState?.final){download('TW-ket-qua-v'+version+'.json',JSON.stringify(analysisState.final,null,2),'application/json');}
 else if(a==='backup'&&!demo){if(confirm('Chỉ lưu bản sao vào vị trí nội bộ đã được cơ sở chấp thuận. Không gửi qua GitHub, email hoặc dịch vụ ngoài.'))download('TW-noi-bo-v'+version+'.json',JSON.stringify({version,data},null,2),'application/json');}
 else if(a==='reset'&&demo&&confirm('Đặt lại toàn bộ dữ liệu giả lập của phiên?')){data=demoData();notice='Đã đặt lại bộ giả lập.';edit=null;}
 else if(a==='demo-lock'&&demo){const n=structuredClone(data);n.settings={...n.settings,registration_ref:'SIM-REGISTER',diagnostic_ref:'SIM-DIAGNOSTIC',locked:!n.settings.locked};await persist(n);}
 else if(a==='lock'&&!demo){if(!gates().slice(0,4).every(x=>x[1]))throw Error('Chưa đủ tham chiếu cổng.');if(confirm('Khóa bản dữ liệu ngoại trú?')){const n=structuredClone(data);n.settings.locked=true;await persist(n);}}
 else if(a==='import'){if(data.settings.locked)throw Error('Bộ dữ liệu đang khóa.');const files=[...($('#csv-files')?.files||[])];if(!files.length)throw Error('Chọn tệp CSV.');const batches={};for(const f of files){if(f.size>10*1024*1024)throw Error('Pilot tối đa 10 MB/tệp.');const k=f.name.toLowerCase().replace(/\.csv$/,'');if(!TABLES[k]||batches[k])throw Error('Tên tệp không hợp lệ hoặc trùng: '+f.name);batches[k]=csvRows(k,await f.text(),{demo});}await persist(mergeTables(data,batches,{demo}));}
 }catch(e){notice='Lỗi: '+e.message;}finally{
 busy=false;render();
 if(view==='data'&&['form-a-import','sample-check','apply-form-a','cancel-form-a'].includes(a)){
  const target=notice.startsWith('Lỗi:')?$('.status'):$('#preview-a')||$('.status');
  target?.scrollIntoView?.({block:'nearest'});
 }
}}
function bind(){for(const el of document.querySelectorAll('[data-view]'))el.onclick=()=>{if(busy)return;stagedA=null;view=el.dataset.view;notice='';edit=null;render();};for(const el of document.querySelectorAll('[data-table]'))el.onclick=()=>{if(busy)return;stagedA=null;view='data';table=el.dataset.table;page=0;search='';edit=null;render();};for(const el of document.querySelectorAll('[data-edit]'))el.onclick=()=>{edit=el.dataset.edit;render();$('#row-form')?.scrollIntoView({behavior:'smooth'});};for(const el of document.querySelectorAll('[data-action]')){el.type='button';el.onclick=()=>action(el.dataset.action);}
 const filter=$('#search');if(filter)filter.onchange=()=>{search=filter.value;page=0;render();};
 const form=$('#row-form');if(form)form.onsubmit=async e=>{e.preventDefault();if(busy||data.settings.locked)return;busy=true;try{const n=structuredClone(data),r=normalizeRow(table,Object.fromEntries(new FormData(form)),{demo}),rows=n.tables[table];if(edit!==null){if(r.id!==edit)throw Error('Không đổi khóa dòng đã lưu.');const i=rows.findIndex(x=>x.id===edit);rows[i]=r;}else{if(rows.some(x=>x.id===r.id))throw Error('Trùng mã dòng.');rows.push(r);}await persist(n);edit=null;}catch(err){notice='Lỗi: '+err.message;const alert=$('.status');if(alert){alert.textContent=notice;alert.classList.add('err');alert.scrollIntoView?.({block:'nearest'});}busy=false;return;}busy=false;render();};
 const settings=$('#settings-form');if(settings)settings.onsubmit=async e=>{e.preventDefault();if(busy||data.settings.locked)return;busy=true;try{const n=structuredClone(data);n.settings={...n.settings,...Object.fromEntries(new FormData(settings))};await persist(n);}catch(err){notice='Lỗi: '+err.message;const alert=$('.status');if(alert){alert.textContent=notice;alert.classList.add('err');alert.scrollIntoView?.({block:'nearest'});}busy=false;return;}busy=false;render();};
}
async function init(){if(!demo){try{const r=await fetch('./api/state',{cache:'no-store'});if(!r.ok)throw Error('Chưa được cấp quyền hoặc kho không khả dụng.');const s=await r.json();data=validateData(s.data);version=s.version;await refreshAnalysis();await getProgress().catch(()=>{studyProgress=null;});await indexedLoad().catch(()=>{notice='Không tải được trạng thái lô HIS.';});}catch(e){$('#app').textContent=e.message;return;}}render();}
export const initialization=init();

function zipTextFiles(files){
 const enc=new TextEncoder(),parts=[],dirs=[];let offset=0;
 const crc=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 const header=(n,fill)=>{const b=new Uint8Array(n);fill(new DataView(b.buffer));return b;};
 for(const [name,text] of Object.entries(files)){
  const filename=enc.encode(name),body=enc.encode(text),hash=crc(body),local=header(30,v=>{v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,hash,true);v.setUint32(18,body.length,true);v.setUint32(22,body.length,true);v.setUint16(26,filename.length,true);});
  parts.push(local,filename,body);const directory=header(46,v=>{v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint32(16,hash,true);v.setUint32(20,body.length,true);v.setUint32(24,body.length,true);v.setUint16(28,filename.length,true);v.setUint32(42,offset,true);});dirs.push(directory,filename);offset+=local.length+filename.length+body.length;
 }
 const size=dirs.reduce((n,x)=>n+x.length,0),n=Object.keys(files).length,end=header(22,v=>{v.setUint32(0,0x06054b50,true);v.setUint16(8,n,true);v.setUint16(10,n,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);});
 return new Blob([...parts,...dirs,end],{type:'application/zip'});
}

function diagnosticDetails(packet){
 const d=packet.primary?.diagnostics;
 if(!d)return '';
 const mean=a=>a.length&&a.every(Number.isFinite)?a.reduce((x,y)=>x+y,0)/a.length:null;
 const fits=Array.isArray(d.balance)?d.balance:[];
 const axes=[...new Set(fits.flatMap(x=>Object.keys(x.balance||{})))];
 const summary=(arr,max=false)=>arr.length&&arr.every(Number.isFinite)?fmt(max?Math.max(...arr):mean(arr)):'—';
 const smd=axes.map(k=>{
  const v=fits.map(x=>x.balance?.[k]?.after?.smd);
  const a=v.map(y=>Number.isFinite(y)?Math.abs(y):null);
  return [k,summary(a),summary(a,true)];
 });
 const hist=fits[0]?.ps_hist;
 const rows=Array.isArray(hist?.breaks)?hist.breaks.slice(1).map((v,i)=>[fmt(hist.breaks[i])+' – '+fmt(v),...['systemic','control'].map(k=>summary(fits.map(z=>z.ps_hist?.[k]?.[i])))]):[];
 const text=x=>esc(String(x||'—').slice(0,16));
 return '<p class="muted">Giai đoạn '+esc(packet.release_stage)+' · '+esc(packet.generated_at)+' · Nguồn '+text(packet.source_hash)+' · SAP '+text(packet.config_hash)+' · Mã tính '+text(packet.implementation_hash)+'</p>'+
 '<details open><summary>Bảng S1 · Cỡ mẫu hiệu dụng sau OW</summary>'+simpleTable(['Bộ điền khuyết','NSAID','Chứng'],fits.map((v,i)=>[i+1,fmt(v.ess1),fmt(v.ess0)]))+'</details>'+
 '<details><summary>Bảng S2 · Tỷ lệ thiếu trước điền khuyết</summary>'+simpleTable(['Biến','NSAID (%)','Chứng (%)'],(d.missingness||[]).map(x=>[x.variable,fmt(100*x.systemic),fmt(100*x.control)]))+'</details>'+
 '<details><summary>Hình S1 · Số người trung bình theo khoảng điểm xu hướng</summary>'+simpleTable(['Điểm','NSAID','Chứng'],rows)+'</details>'+
 '<details><summary>Hình S2 · Chênh lệch chuẩn hóa ngoài mô hình sau OW</summary>'+simpleTable(['Biến','Trung bình |SMD|','Lớn nhất |SMD|'],smd)+'</details>';
}
function secondaryTable(primary){
 if(!primary?.secondary)return '';
 const fmtCI=x=>Number.isFinite(x?.estimate)?fmt(x.estimate)+(Number.isFinite(x.lower)&&Number.isFinite(x.upper)?' ['+fmt(x.lower)+' – '+fmt(x.upper)+']':' · thiếu KTC'):'Chưa ước lượng';
 const names={aki_creat:'Theo creatinin',aki_stage2:'AKI giai đoạn ≥ 2',hospital_aki:'Nhập viện có mã AKI',primary_admission:'AKI là chẩn đoán chính',acute_dialysis:'Lọc máu cấp',hyperkalemia:'Tăng kali máu',aki14:'AKI 14 ngày'};
 const count=(x,k)=>Number.isFinite(x['events'+k])&&x['n'+k]?x['events'+k]+' / '+x['n'+k]:'—';
 return '<h3>Bảng 3 · Kết cục phụ thăm dò</h3>'+simpleTable(['Kết cục','NSAID, n/N','Chứng, n/N','RR (KTC 95%)','RD (KTC 95%)'],Object.entries(primary.secondary).map(([k,x])=>[names[k]||k,count(x,1),count(x,0),x.reason||fmtCI(x.rr),fmtCI(x.rd)]));
}
function renderAnalysis(reportOnly=false){
 if(demo)return '<section class="card spaced"><h2>Phân tích hiệu chỉnh · bản minh họa</h2><p>Phân tích R chạy riêng trên hạ tầng cơ sở. Bản thử không ước lượng RR hoặc RD hiệu chỉnh.</p></section>';
 const state=analysisState||{},a=state.final,diag=state.diagnostics||a;
 const ci=x=>x&&x.estimate!==null&&x.estimate!==undefined?fmt(x.estimate)+' ['+fmt(x.lower)+'; '+fmt(x.upper)+']':'Chưa ước lượng';
 const comparison=(title,x)=>{
  if(!x)return '<p>'+esc(title)+': chưa tính.</p>';
  if(!x.main)return '<p>'+esc(title)+': '+esc(x.reason||x.status)+'</p>';
  return '<h3>'+esc(title)+'</h3>'+simpleTable(['Chỉ số','Kết quả'],[['Nguy cơ NSAID',fmt(x.main.risk1*100)+'%'],['Nguy cơ chứng',fmt(x.main.risk0*100)+'%'],['RR (KTC 95%)',ci(x.main.rr)],['RD trên 1.000 (KTC 95%)',ci(Object.fromEntries(['estimate','lower','upper'].map(k=>[k,x.main.rd?.[k]===null||x.main.rd?.[k]===undefined?null:x.main.rd[k]*1000])))],['Nhãn',x.confirmatory?'Khẳng định (cần nghiệm thu)':'Thăm dò / gợi ý giả thuyết'],['NNH',fmt(x.main.nnh)],['Bootstrap thành công',x.bootstrap?.successful+' / '+x.bootstrap?.requested],['Trạng thái bootstrap',x.bootstrap?.status],['E-value điểm',fmt(x.main.evalue?.point)],['E-value cận KTC',fmt(x.main.evalue?.bound)],['RR nhóm được xét nghiệm, trọng số ghép',fmt(x.sensitivity?.testing_weighted?.rr)],['RD nhóm được xét nghiệm, trọng số ghép',fmt(x.sensitivity?.testing_weighted?.rd)]]);
 };
 const diagTable=x=>x?.diagnostics?simpleTable(['Chỉ số chẩn đoán','Kết quả'],[['Số bộ điền khuyết',x.diagnostics.imputations],['Chênh xét nghiệm sau OW',ci(x.diagnostics.testing?.weighted?.rd)],['Tỷ số xét nghiệm sau OW',ci(x.diagnostics.testing?.weighted?.rr)],['Cờ sai lệch xét nghiệm',x.diagnostics.testing?.flag?'Có':'Không'],['Chứng âm: xét nghiệm khác',ci(x.diagnostics.controls?.nc_lab?.rr)],['Chứng âm: tìm chăm sóc',ci(x.diagnostics.controls?.nc_care?.rr)],['Chứng âm: creatinine trước chỉ số',ci(x.diagnostics.controls?.nc_prior?.rr)],['Chứng dương: tăng kali',ci(x.diagnostics.controls?.hyperkalemia?.rr)],['Chứng dương: xuất huyết tiêu hóa',ci(x.diagnostics.controls?.pc_gi?.rr)]]):'<p>Chưa có kết quả chẩn đoán.</p>';
 return '<section class="card spaced"><h2>Phân tích R · phiên bản '+version+'</h2><p class="muted">'+(state.enabled?'Máy chủ đã cấu hình đường chạy SAP.':'Chưa cấu hình R/SAP ở máy chủ.')+'</p>'+(!reportOnly?'<div class="actions">'+button('Tải trạng thái','refresh-analysis')+(state.enabled?button('Chạy chẩn đoán trước kết cục','run-diagnostics',true):'')+(state.enabled&&data.settings.locked?button('Chạy phân tích bộ dữ liệu khóa','run-final',true):'')+(a?button('Xuất kết quả R','export-analysis'):'')+'</div>':'')+(diag?'<h3>Chẩn đoán trước kết cục · so sánh chính</h3>'+diagTable(diag.primary)+diagnosticDetails(diag):'<p>Chưa có bản tính hợp lệ cho phiên bản này.</p>')+(a?'<p class="notice">Kết quả cần nghiệm thu. Phân loại chẩn đoán: '+esc(a.diagnostic_grade||'chưa có')+'. Không coi là kết luận tự động.</p>'+comparison('So sánh chính',a.primary)+comparison('So sánh với NSAID bôi',a.topical)+secondaryTable(a.primary)+renderSupplement(a):'<p>RR/RD kết cục chính đang che hoặc chưa được tính.</p>')+'</section>';
}
async function refreshAnalysis(){if(demo)return;try{const r=await fetch('./api/analysis',{cache:'no-store'});analysisState=r.ok?await r.json():null;}catch{analysisState=null;}}

function renderSupplement(a){
 const f=a.primary?.followup;
 const risk=v=>Number.isFinite(v)?fmt(100*v)+'%':'—';
 const est=x=>Number.isFinite(x?.estimate)?fmt(x.estimate)+(x.ci?' ['+x.ci.map(fmt).join(' – ')+']':' · thiếu KTC'):'Chưa ước lượng';
 const curves=Array.isArray(f?.curve)?f.curve:[];
 const follow=curves.length?'<h3>Hình 3 · Tần suất tích lũy AKI</h3>'+curveFigure(curves)+'<p>HR Cox có trọng số · '+est(f.cox)+' · RR theo phác đồ · '+est(f.per_protocol?.rr)+'</p>'+simpleTable(['Ngày','NSAID','Chứng','Phác đồ NSAID','Phác đồ chứng'],curves.filter(x=>[1,7,14,21,30].includes(x.day)).map(x=>[x.day,risk(x.systemic),risk(x.control),risk(f.per_protocol?.curve?.[x.day]?.systemic),risk(f.per_protocol?.curve?.[x.day]?.control)])):'';
 if(a.release_stage!==5)return follow+'<p class="notice">Độ nhạy, V1/V2, phần B và QBA đang chờ mở giai đoạn 5.</p>';
 const val=a.validation?.arms||[],nested=a.nested;
 const rows=val.map(x=>[labels[x.arm],x.positiveReviewed,fmt(x.ppv?.estimate*100),x.negativeReviewed,fmt(x.reviewedNegativeAkiFraction?.estimate*100),x.interviews,fmt(x.outsideNsaid?.estimate*100)]);
 const b=[];for(const def of nested?.results||[]){for(const e of def.combined?.estimates||[])b.push([def.definition,'So với cả hai thuốc nền / không NSAID',def.combined.sets,e.term,fmt(e.or),fmt(e.lower)+' – '+fmt(e.upper)]);}
 const ledger=a.validation?.registry;
 const reg=ledger?'<h3>Phiếu B–I · số đếm trước hiệu chỉnh</h3>'+simpleTable(['Nhánh','Tầng','Thành phần','Được chọn','AKI','Không AKI','Không xác định','Chờ chốt'],(ledger.strata||[]).map(x=>[labels[x.arm],x.stratum,x.component||'—',x.drawn,x.aki,x.no_aki,x.indeterminate,x.pending]))+simpleTable(['Nhánh','S3 có đủ 60 ngày','S3 muộn','V2 đủ điều kiện','Đã phân loại','Chắc chắn','Có thể'],(ledger.by_arm||[]).map(x=>[labels[x.arm],x.s3_observed60,x.s3_late,x.v2_eligible,x.v2_classified,x.definite,x.possible]))+'<p>V1 chưa nối '+fmt(ledger.unlinked_v1)+' · V2 chưa nối '+fmt(ledger.v2_unlinked)+'. Chưa điều chỉnh theo xác suất lấy mẫu.</p>':'';
 const sens=a.primary?.sensitivity||{};
 const effects=[['Chỉ có xét nghiệm',sens.tested_only],['Loại ngày 1–2',sens.exclude_day1_2],['Đủ hiệp biến',sens.complete_cases],['Cửa sổ 90 ngày',sens.aki90]];
 const sensitivity='<h3>Bảng 4 · Độ nhạy</h3>'+simpleTable(['Phân tích','RR','RD'],effects.map(([label,x])=>[label,Number.isFinite(x?.rr?.estimate)?fmt(x.rr.estimate):'Chưa ước lượng',fmt(x?.rd?.estimate)]));
 return follow+sensitivity+reg+'<h3>Bảng tổng hợp V1/V2 nhập riêng</h3>'+simpleTable(['Nhánh','Dương rà soát','PPV %','Âm có thông tin','Tỷ lệ AKI trong âm rà soát %','Phỏng vấn','NSAID ngoài đơn %'],rows.map(r=>r.map(x=>x==='NaN'?'—':x)))+'<p class="muted">Không suy độ nhạy toàn phần từ nhóm không có chuẩn tham chiếu.</p><h3>Bệnh-chứng lồng</h3>'+(b.length?simpleTable(['Bộ ca','Thuốc nền','Bộ bắt cặp','Phơi nhiễm','OR','KTC 95%'],b):'<p>'+esc(nested?.status||'Chưa có đầu vào tập nguy cơ đã kiểm định')+'</p>')+'<h3>Phân tích sai lệch</h3><p>'+ (a.bias_scenarios?.length?esc(a.bias_scenarios.length)+' kịch bản do SAP cung cấp, xem JSON. Chỉ là phân tích kịch bản, chưa phải mô hình sai lệch xác suất hoàn chỉnh.':'Chưa cung cấp tham số đã xác nhận.')+'</p>';
}

function renderFormA(){
 const locked=data.settings.locked;
 const preview=stagedA&&stagedA.source===data?stagedA:null;
 const choices=button('Tải mẫu trống','form-a-template')+(demo?button('Tải 9 tệp ví dụ','sample-download'):'');
 const tryDemo=demo?button('Thử với 3 ca giả lập','sample-check',true):'';
 return `<section class="card upload-a" id="form-a">
 <div class="heading"><div><div class="eyebrow">BỘ BIỂU MẪU A · PHIÊN BẢN 1.0</div>
 <h2>Kiểm tra dữ liệu HIS</h2></div><div class="actions">${choices}</div></div>
 <p class="muted">A0 ghi nhận lần trích xuất. A1–A7 chứa dữ liệu nguồn. A8 là bảng tra mã đã đối chiếu.</p>
 ${locked?'<p class="notice">Bộ dữ liệu đã khóa. Chỉ có thể tải biểu mẫu.</p>':preview?renderPreview(preview):`
 <div class="file-block"><label for="form-a-files">Chọn cùng lúc 7 tệp CSV và 2 tệp JSON sau khi giải nén</label>
 <p class="muted">${demo?'Chỉ dùng mã SIM- và dữ liệu giả lập.':'Chỉ dùng nguồn được phép tại cơ sở.'} Tối đa 15 MB. Bước kiểm tra chưa ghi dữ liệu.</p>
 <input id="form-a-files" type="file" accept=".csv,.json" multiple>
 <div class="actions spaced">${button('Kiểm tra 9 tệp','form-a-import',!demo)}${tryDemo}</div></div>
 <details class="file-guide"><summary>Danh sách tệp và vị trí từng bảng</summary>${simpleTable(['Mẫu','Tên tệp','Nội dung'],
 formFiles().map((f,i)=>['A'+i,f,['Nhật ký trích xuất','Người bệnh','Lượt khám','Chẩn đoán','Đơn thuốc','Xét nghiệm','Nhập viện','Thủ thuật','Bảng tra và quy tắc dẫn xuất'][i]]))}</details>`}
 </section>`;
}
function renderPreview({data:next,quality:q}){
 const summary=analyze(next,{demo}),s=next.settings,rows=Object.entries(q.source_rows);
 const checks=[['Trùng dòng thuốc',q.duplicates_rx],['Thiếu hoạt chất gốc',q.missing_ingredients],['Cảnh báo huyết áp / kali',q.bp_flags+q.potassium_flags],['Đợt thiếu creatinin nền',q.missing_baselines],['Xét nghiệm trùng đã bỏ',q.duplicates_labs],['Đơn thiếu số ngày',q.missing_days],['Xét nghiệm loại theo A8',q.lab_exclusions],['Xét nghiệm điều chỉnh theo A8',q.lab_resolutions]];
 return `<div class="preview-a" tabindex="-1" id="preview-a"><div class="eyebrow">XEM TRƯỚC · CHƯA GHI DỮ LIỆU</div>
 <h3>Đã đọc đủ 9 tệp</h3><p>${esc(s.study_start)} đến ${esc(s.study_end)} · Dữ liệu đến ${esc(s.extract_through)}</p>
 <div class="metrics">${metric('Người bệnh',summary.patients)}${metric('Đợt ứng viên',summary.candidates)}${metric('Đủ tiêu chuẩn A',summary.selected)}${metric('Chờ rà soát',summary.pending)}</div>
 <div class="grid"><div><h3>Số dòng nguồn</h3>${simpleTable(['Bảng','Dòng'],rows.map(([k,v],i)=>['A'+(i+1)+' · '+k+'.csv',fmt(v)]))}</div>
 <div><h3>Đối chiếu trước khi nạp</h3>${simpleTable(['Nội dung','Số lượng'],checks.map(([k,v])=>[k,fmt(v)]))}
 ${q.missing_baselines?'<p class="small-note">Giữ các dòng nguồn thiếu creatinin nền để đối chiếu. Những đợt này bị loại khỏi nhóm phân tích, không gán eGFR bằng 0.</p>':''}</div></div>
 <div class="notice spaced">${data.tables.patients.length?'Khi xác nhận, bộ mới sẽ thay '+fmt(data.tables.patients.length)+' người bệnh hiện tại.':'Kho hiện tại trống.'} ${demo?'Chỉ áp dụng trong phiên thử này.':'Sao lưu nội bộ trước khi thay. Cần đối chiếu độc lập và đánh giá lại sau khi nạp.'}</div>
 <div class="actions">${button(demo?'Nạp vào phiên thử':'Xác nhận nạp nguồn','apply-form-a',true)}${button('Bỏ bản xem trước','cancel-form-a')}${button('Tải kết quả kiểm tra','quality-form-a')}</div></div>`;
}
function allowReplacement(){
 if(data.settings.locked)throw Error('Bộ dữ liệu đã khóa.');
 if(!demo&&!data.settings.ethics_ref)throw Error('Thiếu tham chiếu phê duyệt đạo đức.');
 if(data.tables.validation_outcome.length||data.tables.validation_exposure.length)
  throw Error('Đã có phiếu V1 hoặc V2. Cần đối chiếu trước khi thay nguồn.');
}
async function stageFormA(useSample){
 stagedA=null;
 allowReplacement();
 const source=data;
 if(useSample&&!demo)throw Error('Ví dụ chỉ dùng trong phiên minh họa.');
 const files=useSample?Object.entries(sampleFormFiles()).map(([name,body])=>new File([body],name)):[...($('#form-a-files')?.files||[])];
 const result=await checkFormFiles(files,{demo});
 if(source!==data||view!=='data')return;
 stagedA={...result,source};
 notice='Đã kiểm tra. Dữ liệu hiện tại vẫn được giữ nguyên.';
}
async function applyFormA(){
 allowReplacement();
 if(!stagedA||stagedA.source!==data)throw Error('Dữ liệu đã thay đổi. Vui lòng kiểm tra lại bộ tệp.');
 const {data:next,quality:q}=stagedA;
 if(data.tables.patients.length&&!confirm(demo?'Thay dữ liệu trong phiên thử bằng bộ vừa kiểm tra?':'Thay toàn bộ nguồn đã lưu? Chỉ tiếp tục nếu đã sao lưu và đối chiếu.'))return;
 next.settings={...data.settings,...Object.fromEntries(Object.entries(next.settings).filter(([k,v])=>v!==''&&k!=='locked')),locked:false,independent_check_ref:'',diagnostic_ref:''};
 await persist(next);
 notice+=' Đã nạp '+fmt(q.source_rows.patient)+' người bệnh. '+fmt(q.missing_baselines)+' đợt thiếu creatinin nền. '+fmt(q.duplicates_labs)+' xét nghiệm trùng đã bỏ.';
 stagedA=null;edit=null;table='patients';page=0;search='';
}

function qualitySummary(qa,t){
 if(!qa)return '';
 const pending=sourceCheck(t);
 const rate=(k,n)=>n?fmt(k)+' / '+fmt(n)+' ('+pct(k,n)+')':'Không có mẫu số';
 const yr=Object.entries(qa.by_year||{}).map(([y,z])=>[y,rate(z.has_days,z.rx),fmt(z.long_supply)]);
 const months=Object.entries(qa.by_month||{}).sort(([a],[b])=>a.localeCompare(b));
 const max=Math.max(1,...months.flatMap(([,v])=>[v.rx,v.scr]));
 return '<section class="card spaced"><div class="eyebrow">A11 · LẦN TRÍCH HIS GẦN NHẤT</div><h2>Kiểm tra chất lượng nguồn</h2>'+
 '<p>Chỉ số nguồn được giữ theo lần nhập. Số phiếu chờ đối chiếu cập nhật sau mỗi lần lưu.</p>'+
 '<div class="grid"><div>'+simpleTable(['Kiểm tra nguồn','Ghi nhận'],[
 ['Mã ICD đúng dạng',rate(qa.icd_valid,qa.icd_total)],['Creatinin có đơn vị gốc',rate(qa.creat_unit,qa.creat_total)],['Lượt ngoại trú có chẩn đoán',rate(qa.opd_dx,qa.opd_total)],
 ['Dòng thuốc trùng hoàn toàn',qa.duplicates_rx],['Xét nghiệm trùng',qa.duplicates_labs],['Dòng thuốc thiếu tên hoạt chất gốc',qa.missing_ingredients],
 ['Cảnh báo huyết áp',qa.bp_flags],['Cảnh báo tuổi',qa.age_flags],['Cảnh báo creatinin / kali',fmt(qa.creat_flags)+' / '+fmt(qa.potassium_flags)]])+
 '</div><div>'+simpleTable(['Năm','Đơn có số ngày','Trên 180 ngày'],yr)+
 '<p class="notice spaced">'+fmt(pending.reviews)+' phiếu tiêu chuẩn và '+fmt(pending.covariates)+' phiếu hiệp biến chưa được xác nhận. Phần mềm tính sơ bộ từ nguồn. Vẫn cần đối chiếu độc lập 5% hồ sơ.</p>'+
 '<div class="actions">'+tab('reviews')+tab('covariates')+'</div></div></div>'+
 '<details class="file-guide"><summary>Số dòng đơn thuốc và creatinin theo tháng</summary><div class="table-wrap"><table><thead><tr><th>Tháng</th><th>Đơn thuốc</th><th>Creatinin</th></tr></thead><tbody>'+
 months.map(([m,v])=>'<tr><td>'+esc(m)+'</td>'+[v.rx,v.scr].map(n=>'<td><meter style="width:56%" max="'+fmtRaw(max)+'" value="'+fmtRaw(n)+'"></meter> '+fmt(n)+'</td>').join('')+'</tr>').join('')+
 '</tbody></table></div></details></section>';
}
function fmtRaw(n){return Number.isFinite(+n)?String(+n):'0';}

function curveFigure(rows){
 if(!rows.every(r=>Number.isFinite(r.day)&&Number.isFinite(r.systemic)&&Number.isFinite(r.control)))return '';
 const max=Math.max(.001,...rows.flatMap(r=>[r.systemic,r.control]));
 const line=(arm,color)=>'<path fill="none" stroke="'+color+'" stroke-width="2.5" d="M64 199'+rows.map(r=>' H'+(64+18*r.day)+' V'+(199-174*r[arm]/max)).join('')+'"/>';
 return '<figure><svg viewBox="0 0 640 235" role="img" aria-label="Tần suất tích lũy AKI theo ngày và điều trị ban đầu"><path d="M64 25V199H604" fill="none" stroke="#746d63"/><text x="2" y="29">'+fmt(max*100)+'%</text><text x="30" y="203">0%</text>'+[0,7,14,21,30].map(x=>'<text x="'+(64+18*x)+'" text-anchor="middle" y="221">'+x+'</text>').join('')+line('control','#ab5923')+line('systemic','#185b4d')+'</svg><figcaption><b style="color:#185b4d">NSAID toàn thân</b> · <b style="color:#ab5923">Paracetamol</b> · Ngày từ khi khởi trị</figcaption></figure>';
}
