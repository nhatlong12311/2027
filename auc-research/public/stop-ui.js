import {schema,createWidgets} from './stop-crf.js';
import {stopSelected,pack,unpack,sharedFill,applyShared} from './early-stop.js';
import {escapeHtml as esc} from './reports.js';

const moment=x=>x?esc(x.slice(8,10)+'/'+x.slice(5,7)+'/'+x.slice(0,4)+' · '+x.slice(11,16)):'Chưa xác định';
const token=()=>[...crypto.getRandomValues(new Uint8Array(6))].map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
const studyInfo=`<details class="stop-guide"><summary>Thiết kế, thời điểm và kết cục</summary>
<p>Đoàn hệ quan sát tiến cứu tại ICU. Ghi liên tiếp các đợt dùng vancomycin theo kinh nghiệm, kể cả đợt bị loại. Bác sĩ điều trị quyết định dùng thuốc. Mỗi người bệnh chỉ vào đoàn hệ một lần, ở đợt đầu đủ tiêu chí.</p>
<ol><li>Phiếu 0 và 4 ghi mốc đầu tiên đủ cả bốn tiêu chí trong giờ 48–72 kể từ lúc bắt đầu truyền liều đầu (T0). Dùng thông tin đã có tại thời điểm đánh giá.</li>
<li>T24 bằng T0 cộng 24 giờ. Ghi tình trạng sống và nằm viện, y lệnh, liều thực dùng, ý định điều trị ở Phiếu 7–9. Tạm giữ liều có kế hoạch tiếp tục thuộc nhóm tiếp tục. Đợt chưa rõ nhóm được giữ riêng.</li>
<li>Từ T24, theo dõi diễn tiến nhiễm khuẩn nặng 7 ngày, AKI mới 14 ngày, tử vong hoặc xin về hấp hối 28 ngày và MRSA mới trong viện 30 ngày. Phiếu 11B dùng hai người thẩm định độc lập.</li></ol>
<p>Hai kết cục chính là thời gian dùng thuốc và tử vong ngày 28. Chỉ so sánh theo nhóm sau khi khóa dữ liệu và duyệt kế hoạch phân tích. Kiểm tra biên H3, tiêu chí xin về hấp hối, xác minh ngày 28 và quy ước creatinin nền theo bản đã ký. Không suy ra lợi ích hay tính an toàn từ số đếm thu thập.</p></details>`;
const exportButton=inv=>`<button class="btn" data-action="stop-export" ${inv.screened?'':'disabled'}>Xuất CSV cho R (.zip)</button>`;
export function stopCard(inv,mode='home'){
 const link='<button class="btn" data-nav="early-stop">Mở sổ ngừng sớm →</button>';
 if(mode==='home')return `<section class="card stop-home"><div><div class="eyebrow">NGHIÊN CỨU 03 · ĐOÀN HỆ TIẾN CỨU</div><h2>Ngừng sớm vancomycin tại ICU</h2><p>${inv.screened} đợt sàng lọc · ${inv.enrolled} ca vào đoàn hệ · ${inv.classified} ca đã phân nhóm tại T24</p></div>${link}</section>`;
 return `<section class="card pd-study" data-progress-study="stop"><div class="pd-study-top"><span class="pd-study-index">03</span><span class="tag">Tiến cứu · ICU</span></div><h2>Ngừng sớm vancomycin</h2><p>15 phiếu từ sàng lọc đến theo dõi ngày 30. Mốc phân nhóm T24 tính từ khi lần đầu đủ bốn tiêu chí.</p><div class="pd-study-count"><strong>${inv.screened}</strong><span>đợt sàng lọc</span><strong>${inv.classified}</strong><span>đã phân nhóm</span></div><div class="button-row">${link}${mode==='export'?exportButton(inv):''}</div></section>`;
}
export function stopView(inv,heading,locked){
 const stats=[['Đợt sàng lọc',inv.screened],['Vào đoàn hệ',inv.enrolled],['Ngừng sớm',inv.early],['Tiếp tục',inv.continued]];
 return heading('Ngừng sớm vancomycin','Đoàn hệ ICU · Tính từ hồ sơ đã lưu, gồm cả phiếu đang thu thập.',
   `<button class="btn" data-nav="stop-results">Phân tích H1–H4</button><button class="btn" data-nav="records">Chọn đợt đã có</button><button class="btn primary" data-action="stop-new" ${locked?'disabled':''}>Tạo đợt sàng lọc</button>`)+`
 <div class="stop-stats">${stats.map(([k,n])=>`<div class="card"><span>${k}</span><strong>${n}</strong></div>`).join('')}</div>
 <section class="card spaced"><div class="card-header"><div><h2>Sổ sàng lọc</h2><p>${inv.enrolled-inv.classified} ca trong đoàn hệ chưa phân nhóm được · ${inv.flagged} đợt có điểm cần đối chiếu</p></div>${exportButton(inv)}</div>
 ${inv.rows.length?`<div class="table-wrap"><table><thead><tr><th>S01</th><th>Đợt / mã VAN</th><th>T0</th><th>T24</th><th>Trạng thái</th><th>Đối chiếu</th><th></th></tr></thead><tbody>
 ${[...inv.rows].sort((a,b)=>Number(a.v.S01||1e5)-Number(b.v.S01||1e5)).map(({r,v,stage,issues,group})=>`<tr><td>${esc(v.S01||'—')}</td><td><strong>${esc(r.id)}</strong><span class="subtext">${esc(v.S14||'—')}</span></td><td>${moment(v.D07)}</td><td>${moment(v.D10)}</td><td><span class="tag ${group?'good':''}">${stage}</span></td><td>${issues.length?`<details class="stop-issues"><summary>${issues.length} mục</summary>${issues.map(i=>`<p>${esc(i)}</p>`).join('')}</details>`:'—'}</td><td><button class="btn compact" data-action="stop-open:${esc(r.id)}">Mở phiếu</button></td></tr>`).join('')}
 </tbody></table></div>`:'<p>Chọn đợt điều trị có sẵn và bật sàng lọc ngừng sớm, hoặc tạo đợt mới nếu chưa có hồ sơ.</p>'}
 <p class="table-note">S01 là số thứ tự sàng lọc. Mã VAN dùng riêng cho đoàn hệ. Nhóm tại T24 còn phải rà soát với hồ sơ nguồn. Xuất bảng theo từ điển v0.1 kèm tệp kiểm tra mốc T24 và danh sách đối chiếu.</p></section>
 <div class="pd-study-grid spaced"><section class="card"><h2>Mức độ đầy đủ của kết cục</h2><p class="muted">Số ca có dữ liệu / số ca cần ghi. Chưa so sánh biến cố giữa hai nhóm.</p>
 ${inv.coverage.map(([label,n,total])=>`<div class="stop-coverage"><span>${label}</span><strong>${total?n+' / '+total:'—'}</strong></div>`).join('')}
 <p class="table-note">H1–H3 dùng các ca đã phân nhóm. H4 chỉ tính ca thuộc tập nguy cơ AKI. Còn ${inv.pendingRisk} ca chưa rõ tập nguy cơ.</p></section>
 <section class="card"><h2>Trước khi phân tích</h2><p>Đối chiếu S01, mã VAN, mã người bệnh, T0 và T24. Ước tính khả thi từ 20–30 đợt liên tiếp trước khi chốt thời gian tuyển.</p>
 <p>Đề cương dự kiến 221 ca ngừng sớm và 442 ca tiếp tục trước dự phòng. Nếu dự phòng mất 10%, cần tuyển 246 và 492 ca tương ứng. Với 10 tháng, trung bình cần 24,6 và 49,2 ca mỗi tháng. Đánh giá lại theo số ca khả dụng và trọng số.</p>${studyInfo}</section></div>`;
}

export function stopSection(r,flag){
 if(!stopSelected(r))return `<div class="form-grid">${flag('earlyStop.scope','Sàng lọc ngừng sớm vancomycin tại ICU?')}</div><p>Chọn Có để ghi Phiếu 0. Các trường AUC và Bayesian có tiêu chuẩn riêng. Khi bỏ chọn, phiếu đã ghi được giữ lại và không tính vào sổ này.</p>`;
 return `<div class="stop-editor" id="stop-editor">
 <div class="stop-clock" id="stop-clock"></div>
 <div class="stop-sync"><p id="stop-source"></p><button type="button" class="btn compact" id="stop-fill">Điền ô trống từ hồ sơ chung</button></div>
 <div class="form-grid">${flag('earlyStop.atT24','Còn sống và còn nằm viện tại T24?',{hint:'Ghi theo hồ sơ nguồn. Ra ICU chưa chắc đã ra viện. Đối chiếu Phiếu 8 và 13.'})}</div>
 <div class="stop-picker"><label for="stop-index">Chọn phiếu</label><select id="stop-index"></select><label><input type="checkbox" id="stop-codes"> Hiện mã biến</label></div>
 <p class="table-note" id="stop-gate"></p><div id="stop-panel"></div>
 <div class="stop-buttons"><button class="btn compact" id="stop-prev">← Phiếu trước</button><button class="btn compact" id="stop-next">Phiếu sau →</button></div>
 <div id="stop-audit"></div>${studyInfo}</div>`;
}
const indices=new WeakMap();
export function mountStop(r,{readOnly,onChange,notify}){
 const root=document.querySelector('#stop-editor');
 if(!root?.querySelector||!stopSelected(r))return;
 const el=id=>root.querySelector('#stop-'+id);
 const v=unpack(r),current={values:v,id:v.blindCode||'NC-'+token()};
 let w;
 const commit=()=>{
   if(readOnly||!root.isConnected)return;
   if(v.packet1||v.packet2)v.blindCode=current.id;
   r.earlyStop.version=1;r.earlyStop.values=pack(v);onChange();
 };
 const summary=()=>{
   const open=v.S11==='1'&&v.S13==='1',idx=w.index;
   indices.set(r,idx);
   el('index').innerHTML=schema.sections.map((s,i)=>`<option value="${i}" ${idx===i?'selected':''} ${!open&&i?'disabled':''}>Phiếu ${s.id} · ${esc(s.title)}</option>`).join('');
   el('prev').disabled=!idx;el('next').disabled=!open||idx===schema.sections.length-1;
   el('clock').innerHTML=[['Liều đầu',v.S02],['Đủ tiêu chí · T0',v.D07],['Phân nhóm · T24',v.D10]].map(([k,val])=>`<div><small>${k}</small><strong>${moment(val)}</strong></div>`).join('');
   el('gate').textContent=open?'Có thể mở 15 phiếu. Lưu hồ sơ để cập nhật sổ sàng lọc.':'Mở các phiếu tiếp theo khi S11 và S13 cùng xác nhận vào đoàn hệ. Ghi các lần đánh giá T0 ngay trong Phiếu 0.';
   const {added,measurements,levels,conflicts}=sharedFill(r,v);
   const missing=Object.keys(added);
   el('source').textContent=(missing.length||measurements.length||levels.length?'Có thể điền '+(missing.join(', ')||'0 ô')+', '+measurements.length+' kết quả creatinin và '+levels.length+' nồng độ thuốc. Đối chiếu cùng đợt và loại mẫu B11.':'Giữ nguyên các giá trị đã nhập. Ghi nhận y lệnh, liều cuối và quyết định T24 riêng.')+(conflicts.length?' Cần đối chiếu '+conflicts.join(', ')+'.':'');
   el('fill').disabled=readOnly||(!missing.length&&!measurements.length&&!levels.length);
   if(idx===12)el('gate').textContent='Che thông tin nhận diện và nhóm điều trị trong tóm tắt. Kiểm tra gói bằng chứng trước khi tải. Lưu hồ sơ sau khi tạo hai phiếu để giữ mã đối chiếu.';
   if(readOnly)root.querySelectorAll('#stop-panel input,#stop-panel textarea,#stop-panel button,#stop-panel select').forEach(n=>n.disabled=true);
 };
 w=createWidgets({current,el:id=>id==='audit'?root.querySelector('#audit'):el(id),updateSummary:summary,recordChange:commit,announce:notify,token});
 const go=i=>{w.draw(i);el('index').scrollIntoView({block:'nearest'});};
 el('index').onchange=e=>go(Number(e.target.value));
 el('codes').onchange=e=>root.classList.toggle('with-codes',e.target.checked);
 el('next').onclick=()=>go(w.index+1);el('prev').onclick=()=>go(w.index-1);
 el('fill').onclick=()=>{if(readOnly)return;applyShared(r,v);w.recompute();commit();w.draw();notify('Đã điền các ô trống. Đối chiếu trước khi lưu.');};
 w.recompute();w.draw(indices.get(r)||0);
}

export function methodsGuide(){
 return `<section class="card spaced"><div class="card-header"><div><h2>Ba nghiên cứu dùng chung hồ sơ</h2><p>Mỗi đợt có một mã. Giữ cùng mã người bệnh qua các đợt. Số ca giữa các nghiên cứu có thể giao nhau.</p></div></div>
 <p><strong>AUC ICU.</strong> Hồi cứu mặc định từ 01/01/2025 đến 30/11/2026. Khi chọn tiến cứu, nhập thời điểm tuyển trước mẫu đỉnh và xác nhận mốc đầu đợt, ngày giờ thực, đợt đủ tiêu chuẩn đầu tiên. Giữ cả ca bị loại trong sổ sàng lọc. So sánh phương trình CL với AUC₂₄,ss ước tính từ hai nồng độ. AUC₂₄,TDM phục vụ đánh giá phơi nhiễm. Cả hai đều là ước tính.</p>
 <p><strong>Bayesian.</strong> Kỳ hồi cứu chia tập phát triển và kiểm định thời gian tại 01/12/2025. Nhánh tiến cứu từ 01/12/2026 loại người bệnh có trong sổ hồi cứu. Chỉ đánh giá prior được khóa trước tuyển sau khi khóa dữ liệu. Ghi cả giờ lấy và giờ trả kết quả. Giá trị đích không tham gia ước lượng của chính nó. Tạm hoãn RRT và ECMO. Giờ tuyển do người thu thập ghi, cần kiểm tra với nguồn độc lập.</p>
 <p><strong>Ngừng sớm.</strong> Không yêu cầu đủ cặp TDM để sàng lọc. Với một đợt tham gia cả ba, chọn Tiến cứu, bật cả ba phạm vi và dùng nút điền ô trống trong phần Ngừng sớm. Kiểm tra lại khi dữ liệu gốc thay đổi. Không lấy liều cuối của lịch truyền chưa hoàn tất làm thời điểm ngừng.</p>
 ${studyInfo}
 <details class="stop-guide"><summary>Đọc kết quả và quản lý dữ liệu</summary>
 <p>Mốc tiến cứu là quy ước triển khai sau kỳ hồi cứu. Chỉ tuyển theo thời gian, đề cương và chấp thuận của đơn vị. Giữ kết quả hai giai đoạn riêng. Phần tiến cứu xuất JSON. Bản thảo AUC và Bayesian hiện dành cho hồi cứu.</p>
 <p>H1 đo từ liều đầu đến liều cuối đã xác minh nên phụ thuộc vào cách phân nhóm. Kết cục an toàn H2 phải phân tích riêng. Đặt mốc theo dõi tại T24, ghi ca mất trước mốc, chỉ hiệu chỉnh bằng dữ kiện có trước hoặc tại T0. Báo cáo nhiễu do chỉ định, độ chồng lấp, cỡ mẫu hiệu dụng và dữ liệu thiếu. Chưa đủ cơ sở để kết luận không kém hơn khi chỉ có số đếm hoặc khi p &gt; 0,05.</p>
 <p>Bảng CSV ngừng sớm cần giữ cùng phiên bản, gồm moc_t24.csv. Chạy bộ mã R đã cập nhật để tạo bảng đối chiếu. Vào Ngừng sớm ICU → Phân tích H1–H4 để chạy mô hình sau khóa dữ liệu hoặc thử trên 300 ca giả lập. Báo cáo ZIP gồm trang HTML để in, CSV hiệu nguy cơ và kết quả JSON. Dùng phan-tich-r/05_doi_chieu.R với phan_tich_t24.csv và hieu-nguy-co.csv để đối chiếu các ước lượng điểm. Bảng T24 có trong gói CSV sau khóa. Với bài thử 300 ca, cả hai tệp đều nằm trong gói báo cáo.</p>
 <p>Trên trang GitHub Pages, mỗi tài khoản có kho riêng, khóa dữ liệu áp dụng cho cả ba nghiên cứu. Bản nháp chỉ ở bộ nhớ của thẻ đang mở. Chỉ dùng mã giả danh và lưu bản sao trong hệ thống được phê duyệt. Không nhập thông tin nhận diện vào ghi chú, không tải hồ sơ lên GitHub. Giới hạn kho hiện tại 20 MB mỗi tài khoản.</p></details>
 <details class="stop-guide"><summary>Tài liệu đối chiếu</summary><ul>
 <li><a href="https://www.idsociety.org/practice-guideline/vancomycin/" target="_blank" rel="noopener noreferrer">Đồng thuận ASHP/IDSA/PIDS/SIDP năm 2020</a> về AUC 400–600 mg·h/L khi MIC giả định 1 mg/L đối với MRSA nặng. Thận trọng khi ngoại suy.</li>
 <li><a href="https://www.mdpi.com/1999-4923/11/5/224" target="_blank" rel="noopener noreferrer">Bae và cộng sự, 2019, Bảng 2</a> về tham số mô hình. Cần thẩm định lại trên dữ liệu tại đơn vị và đối chiếu quy ước Llopis, Goti cùng đính chính trước khi khóa phân tích.</li>
 <li><a href="https://www.idsociety.org/practice-guideline/hap_vap/" target="_blank" rel="noopener noreferrer">ATS/IDSA 2016, mục XXIII</a> về thu hẹp kháng sinh ở viêm phổi bệnh viện hoặc liên quan thở máy. Khuyến nghị yếu, bằng chứng rất thấp. Không suy thành quy tắc ngừng vancomycin cho mọi ổ nhiễm.</li></ul></details></section>`;
}
