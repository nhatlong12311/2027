import {studyReport,reportHtml,csvReport,wordWithFigures} from '../public/report.mjs';
import {zipTextFiles} from './archive.mjs';
import {TABLES,normalizeRow,codeOk,csvRows,mergeTables,templateCSV} from '../public/schema.mjs';
import {analyze} from '../public/engine.mjs';
import {checkFormFiles,templates,a0Template,a8Template} from '../public/form-a.mjs';
import {freshBook,revised,seal,readBook,verifiedWrite} from './vault.mjs';

const $=s=>document.querySelector(s),app=$('#app');
const esc=x=>String(x??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const n=x=>Number(x).toLocaleString('vi-VN');
const date=t=>new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
const brand='<div class="brand"><span class="logo">+</span><div>PharmaDesk<small>NGHIÊN CỨU NGOẠI TRÚ · 2027</small></div></div>';
const errBox='<div role="status" id="status" tabindex="-1"></div>';
const tips='<p class="fine">Chỉ dùng mã nghiên cứu. Không nhập tên, số điện thoại, số hồ sơ bệnh án hoặc thông tin liên hệ. Giữ bảng nối mã riêng tại cơ sở.</p>';
const desktop=location.protocol==='file:'&&window.top===window.self;
const direct=typeof window.showSaveFilePicker==='function'&&typeof window.showOpenFilePicker==='function';
let session=null,handle=null,actor='',manual=!direct,busy=false,dirty=false,exportDue=false,idle;
let view='entry',table='patients',edit='',patient='',query='',page=0,staged=null;
const nowData=()=>session.book.data;
const labels={patients:'Người bệnh',visits:'Lượt khám',prescriptions:'Đơn thuốc',labs:'Xét nghiệm',admissions:'Nhập viện',procedures:'Thủ thuật',reviews:'Rà soát tiêu chuẩn',covariates:'Hiệp biến',validation_outcome:'Tổng hợp V1',validation_exposure:'Tổng hợp V2'};
const vi={yes:'Có',no:'Không',unknown:'Chưa rõ',male:'Nam',female:'Nữ',outpatient:'Ngoại trú',inpatient:'Nội trú',emergency:'Cấp cứu',discharge:'Ra viện',creatinine:'Creatinin',potassium:'Kali',proteinuria:'Protein niệu',other:'Khác',oral:'Uống',injection:'Tiêm',rectal:'Đặt trực tràng',topical:'Bôi ngoài da',eye:'Mắt',discharged:'Ra viện',transferred:'Chuyển viện',death:'Tử vong',acute_dialysis:'Lọc máu cấp',chronic_dialysis:'Lọc máu chu kỳ',kidney_transplant:'Ghép thận',contrast:'Cản quang',back_pain:'Đau lưng',osteoarthritis:'Thoái hóa khớp',gout:'Gút',injury:'Chấn thương',headache:'Đau đầu',positive:'Dương tính',negative_with_information:'Âm tính có thông tin',negative_without_reference:'Âm tính thiếu chuẩn tham chiếu',aki:'AKI',no_aki:'Không AKI',indeterminate:'Chưa xác định',written:'Văn bản',witnessed_phone:'Điện thoại có chứng kiến',loop:'Quai',combination:'Phối hợp',both:'Cả hai'};
const options=values=>values.map(x=>'<option value="'+esc(x)+'">'+esc(Object.hasOwn(vi,x)?vi[x]:x)+'</option>').join('');
const btn=(text,id,primary=false)=>'<button type="button" data-cmd="'+id+'"'+(primary?' class="primary"':'')+'>'+esc(text)+'</button>';
function status(msg,bad=false){
 const node=$('#status');if(!node)return;
 node.className=bad?'bad':'ok';node.textContent=msg;
 if(msg)node.scrollIntoView({block:'nearest'});
}
function fail(e){
 let msg=e.message;
 if(e.name==='AbortError')msg='Đã hủy chọn tệp. Chưa ghi dữ liệu.';
 if(['NotAllowedError','SecurityError'].includes(e.name))msg='Trình duyệt chưa cấp quyền ghi tệp. Cho phép truy cập thư mục nội bộ hoặc chọn chế độ lưu bản riêng khi mở sổ.';
 if(['NoModificationAllowedError','InvalidStateError','NotFoundError'].includes(e.name))msg='Tệp đang được mở để ghi, bị di chuyển hoặc mất quyền. Đối chiếu tệp trước khi nhập tiếp.';
 status(msg||'Không thể hoàn thành. Hãy kiểm tra lại tệp.',true);
}
function resetIdle(){
 clearTimeout(idle);
 if(session&&!busy)idle=setTimeout(()=>{if(!busy)closeBook(true);},15*60*1000);
}
function closeBook(automatic=false){
 if(!automatic&&(dirty||exportDue)&&!confirm('Có nội dung chưa lưu hoặc chưa xác nhận tệp tải về. Đóng sổ và bỏ nội dung này?'))return;
 clearTimeout(idle);session=handle=staged=null;actor=edit=patient=query='';page=0;view='entry';table='patients';dirty=exportDue=false;
 welcome('open');
 if(automatic)status('Đã khóa sau 15 phút không thao tác. Mở lại tệp đã lưu để tiếp tục.');
}
async function work(fn){
 if(busy)return;
 busy=true;clearTimeout(idle);app.inert=true;
 try{await fn();}catch(e){fail(e);}finally{busy=false;app.inert=false;resetIdle();}
}
function landing(){
 app.innerHTML='<header>'+brand+'<span class="pill">Bản dùng tại cơ sở</span></header><div class="landing"><section class="intro"><div class="eyebrow">TRIPLE WHAMMY · AKI 30 NGÀY</div><h1>Sổ nhập liệu <br>ngoại trú</h1><p>Nhập hồ sơ một lần. Sổ tự cập nhật kết quả gộp, bản thảo và bàn luận theo dữ liệu đã lưu tại bệnh viện.</p><a class="primary" download="PharmaDesk-NgoaiTru.html" href="./PharmaDesk-NgoaiTru.html">↓ &nbsp; Tải ứng dụng nhập liệu</a><p class="fine">Một tệp HTML · Không cần cài đặt · Edge hoặc Chrome trên máy tính</p></section><section class="panel steps"><h2>Ba bước bắt đầu</h2><ol><li><b>Mở tệp vừa tải</b><p>Nhấp đúp vào PharmaDesk-NgoaiTru.html trên máy đã được phê duyệt.</p></li><li><b>Chọn Tạo sổ mới</b><p>Đặt mật khẩu và lưu tệp .twdb trong thư mục nội bộ được phép. Không chọn thư mục đồng bộ đám mây.</p></li><li><b>Nhập và lưu</b><p>Nhập hồ sơ hoặc nạp HIS, sau đó chọn <b>Kết quả &amp; bàn luận</b> để đọc và xuất Word. Lần sau chọn Mở sổ với cùng tệp .twdb.</p></li></ol></section></div><aside>Đây là trang tải ứng dụng. Mở tệp HTML đã tải về để nhập trên máy tính. Nếu đã có sổ, mở lại tệp .twdb cũ.</aside><p><a href="../#ban-thao" class="sample">Xem bản thảo minh họa bằng dữ liệu giả lập ↗</a></p><details class="kit"><summary>Phân tích hiệu chỉnh tại cơ sở</summary><p>Người phụ trách thống kê dùng gói R sau khi chốt cấu hình SAP. Sổ trống và báo cáo gộp chạy trực tiếp bằng tệp HTML ở trên.</p><a download href="./Phan-tich-noi-bo.zip">Tải gói phân tích và hướng dẫn cho IT</a></details>';
}
function welcome(mode='new'){
 const create=mode==='new';
 app.innerHTML='<header>'+brand+'<span class="pill">Ngoại tuyến · Một máy</span></header><div class="landing"><section class="intro"><div class="eyebrow">TRIPLE WHAMMY · AKI 30 NGÀY</div><h1>Sổ nhập liệu <br>ngoại trú</h1><p>Ứng dụng chạy trên máy này. Sổ dữ liệu nằm trong tệp <b>.twdb</b> bạn chọn, tách riêng với tệp HTML.</p><aside>Chọn thư mục nội bộ đã được duyệt, ngoài thư mục đồng bộ đám mây. Giữ mật khẩu và bản sao dự phòng theo quy định của cơ sở.</aside>'+tips+'</section>'+
 '<section class="panel"><div class="switch"><button type="button" data-mode="new" class="'+(create?'active':'')+'">Tạo sổ mới</button><button type="button" data-mode="open" class="'+(!create?'active':'')+'">Mở sổ</button></div><form id="gate" autocomplete="off">'+
 '<label>Mã người nhập<input name="actor" placeholder="Mã nhân sự nghiên cứu" maxlength="64" required></label>'+
 (create?'<label>Tham chiếu phê duyệt đạo đức<input name="ethics" placeholder="Có thể bổ sung trước khi nhập hồ sơ" maxlength="150"></label>':'')+
 '<label>Mật khẩu sổ<input type="password" name="password" autocomplete="new-password" required minlength="12" placeholder="Ít nhất 12 ký tự"></label>'+
 (create?'<label>Nhập lại mật khẩu<input type="password" name="confirm" autocomplete="new-password" minlength="12" required></label>':'')+
 (direct?'<label class="inline"><input type="checkbox" name="manual" '+(manual?'checked':'')+'> Lưu thành bản tải xuống riêng mỗi lần</label>':'')+
 '<label id="choose" hidden>Chọn tệp .twdb<input type="file" accept=".twdb" id="local-file"></label><p class="fine" id="how"></p>'+errBox+
 '<button class="primary full">'+(create?'Tạo sổ trống':'Mở sổ đã lưu')+'</button><p class="fine">'+(create?'Không thể đặt lại mật khẩu nếu quên. ':'')+'Tự khóa sau 15 phút không thao tác. Chỉ các dòng đã lưu được giữ lại.</p></form></section></div>';
 for(const b of app.querySelectorAll('[data-mode]'))b.onclick=()=>welcome(b.dataset.mode);
 const form=$('#gate'),toggle=()=>{manual=!direct||form.elements.manual.checked;$('#choose').hidden=create||!manual;$('#how').textContent=manual?'Mỗi lần lưu sẽ tải một tệp mới. Chỉ tiếp tục khi thư mục tải xuống ở vị trí nội bộ được phép. Luôn dùng bản mới nhất.':create?'Chọn tên tệp mới, không thay thế sổ cũ. Ứng dụng sẽ ghi và kiểm tra lại tệp sau mỗi lần lưu.':'Chọn đúng tệp .twdb và cho phép ghi để tiếp tục nhập vào sổ đó.';};
 if(direct)form.elements.manual.onchange=toggle;toggle();
 form.onsubmit=e=>{e.preventDefault();work(async()=>{
  const fields=new FormData(form),pw=fields.get('password'),user=fields.get('actor').trim();
  if(!codeOk(user)||user.toUpperCase().startsWith('SIM-'))throw Error('Cần mã người nhập hợp lệ. Không dùng mã giả lập hoặc họ tên.');
  if(create&&/^SIM-/i.test(fields.get('ethics').trim()))throw Error('Không dùng mã phê duyệt giả lập.');
  if(create&&(pw.trim().length<12||fields.get('confirm')!==pw))throw Error('Kiểm tra độ dài và hai lần nhập mật khẩu.');
  if(!globalThis.crypto?.subtle)throw Error('Máy chưa hỗ trợ mã hóa tệp. Mở tệp bằng Edge hoặc Chrome trên máy tính.');
  let next,h=null;
  if(create){
   if(!manual)h=await chooseSave('Ngoai-tru-2027-'+new Date().toISOString().slice(0,19).replace(/[-:T]/g,'')+'.twdb');
   status('Đang tạo sổ trống…');next=await freshBook(pw,user,fields.get('ethics'));
   const contents=await seal(next);
   if(h)next.fingerprint=await verifiedWrite(h,contents);else sendCopy(contents,next.book.version);
  }else{
   if(!manual)[h]=await window.showOpenFilePicker({types:types(),multiple:false});
   if(h&&typeof h.requestPermission==='function'&&await h.requestPermission({mode:'readwrite'})!=='granted')throw Error('Cần quyền ghi tệp sổ này.');
   const file=h?await h.getFile():$('#local-file').files[0];
   status('Đang mở tệp…');next=await readBook(file,pw);
  }
  session=next;handle=h;actor=user;form.reset();view=next.book.analysis?'paper':nowData().settings.ethics_ref?'entry':'setup';render();
  status(create?'Sổ mới có 0 hồ sơ. '+(view==='setup'?'Điền căn cứ phê duyệt trước khi nhập dữ liệu.':savedText()):'Đã mở phiên bản '+session.book.version+' · '+n(nowData().tables.patients.length)+' người bệnh.');
 });};
}
const types=()=>[{description:'Sổ nghiên cứu ngoại trú',accept:{'application/octet-stream':['.twdb']}}];
const chooseSave=name=>window.showSaveFilePicker({suggestedName:name,types:types()});
function download(name,raw,type='application/octet-stream'){
 const a=document.createElement('a');const url=URL.createObjectURL(new Blob([raw],{type}));a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function sendCopy(raw,version){download('Ngoai-tru-v'+version+'-'+Date.now()+'.twdb',raw);exportDue=true;}
function savedText(){return handle?'Đã ghi và đọc lại tệp · v'+session.book.version+'.':'Đã yêu cầu tải bản v'+session.book.version+'. Hãy kiểm tra tệp trước khi đóng.';}
async function commit(next,action){
 const candidate=revised(session,next,actor,action),raw=await seal(candidate);
 if(handle)candidate.fingerprint=await verifiedWrite(handle,raw,session.fingerprint);
 else sendCopy(raw,candidate.book.version);
 session=candidate;dirty=false;staged=null;edit='';query='';page=0;
}
function input(f,v=''){
 const key=f.key,t=f.type;
 const name='name="'+key+'" '+(f.required?'required ':'');
 let label=f.label;
 if(key==='id')label=table==='patients'?'Mã nghiên cứu':table==='visits'?'Mã lượt khám':table==='admissions'?'Mã nhập viện':'Mã dòng';
 if(key==='patient_id')label='Mã nghiên cứu';
 const ref={patient_id:'persons',visit_id:'visits',admission_id:'admissions'}[key];
 const typ=t==='datetime'||t==='code'?'text':t;
 const field=t==='select'?'<select '+name+'><option value="">Chọn</option>'+options(f.options)+'</select>':
 '<input '+name+'type="'+typ+'" maxlength="300" value="'+esc(v)+'" '+(ref?'list="'+ref+'" ':'')+(t==='number'?'min="0" step="any" ':'')+(t==='datetime'?'placeholder="YYYY-MM-DD hoặc YYYY-MM-DDTHH:mm" ':'')+(edit&&key==='id'?'readonly ':'')+(key==='id'&&table==='patients'?'placeholder="Mã đã giả danh" ':'')+'>';
 return '<label>'+esc(label)+(f.required?' <span aria-hidden="true">*</span>':'')+field+'</label>';
}
function datalist(id,list){return '<datalist id="'+id+'">'+list.map(x=>'<option value="'+esc(x.id)+'"></option>').join('')+'</datalist>';}
const tabs={entry:'Nhập hồ sơ',his:'Nhập từ HIS',summary:'Tiến độ',paper:'Kết quả & bàn luận',setup:'Thiết lập',log:'Nhật ký'};
function render(){
 const book=session.book,data=book.data,rows=data.tables,ready=!!data.settings.ethics_ref;
 app.innerHTML='<header>'+brand+'<div class="actions"><span class="pill">Ngoại tuyến · '+esc(actor)+'</span>'+btn('Sao lưu','backup')+btn('Đóng sổ','close')+'</div></header>'+
 '<div class="bar"><nav>'+Object.entries(tabs).filter(([k])=>!book.analysis||['paper','summary'].includes(k)).map(([k,v])=>'<button data-view="'+k+'" '+(!ready&&['entry','his'].includes(k)?'disabled ':'')+'class="'+(view===k?'active':'')+'">'+v+'</button>').join('')+'</nav><span class="meta">'+esc(handle?.name||'Tải từng phiên bản')+' · v'+book.version+'</span></div>'+
 (exportDue?'<aside>Kiểm tra tệp .twdb phiên bản '+book.version+' đã tải về đúng nơi. '+btn('Đã kiểm tra tệp','ack')+' '+btn('Tải lại','copy')+'</aside>':'')+errBox+
 (book.analysis?'<aside>Bản phân tích chỉ đọc · v'+book.version+' · Đối chiếu với sổ nguồn trước khi sử dụng. Tiếp tục nhập ở sổ gốc.</aside>':'')+
 (view==='paper'?paperPanel():view==='entry'?entryPanel(rows):view==='his'?importPanel(data):view==='setup'?settingsPanel(data.settings):view==='summary'?summaryPanel(data):logPanel(book))+
 '<footer>Tệp nội bộ · Tự khóa sau 15 phút không thao tác · Dữ liệu chưa bấm lưu sẽ mất khi khóa.</footer>';
 for(const b of app.querySelectorAll('[data-view]'))b.onclick=()=>move(b.dataset.view);
 for(const b of app.querySelectorAll('[data-table]'))b.onclick=()=>move('entry',b.dataset.table);
 for(const b of app.querySelectorAll('[data-cmd]'))b.onclick=()=>doAction(b.dataset.cmd);
 if(view==='entry')bindRows(rows);
 if(view==='setup')bindSettings();
 if(view==='his')bindImport();
 if(view==='log'&&$('#decision'))bindDecision();
 for(const f of app.querySelectorAll('form'))f.oninput=()=>{dirty=true;resetIdle();};
}
function discard(){return !dirty||confirm('Có thay đổi chưa lưu. Bỏ các thay đổi này?');}
function move(where,key=table){
 if(busy||(session.book.analysis&&!['paper','summary'].includes(where))||!discard())return;
 if(['entry','his'].includes(where)&&!nowData().settings.ethics_ref)return;
 view=where;table=key;staged=null;edit='';query='';page=0;dirty=false;render();window.scrollTo(0,0);
}
function entryPanel(rows){
 const t=TABLES[table],current=rows[table].find(x=>x.id===edit)||{},blocked=table!=='patients'&&!rows.patients.length;
 const fields=t.fields.map(f=>input(f,current[f.key]??(f.key==='patient_id'?patient:''))).join('');
 return '<div class="layout"><section class="side"><div class="eyebrow">SỔ NGHIÊN CỨU</div>'+
 Object.entries(labels).map(([k,v])=>'<button data-table="'+k+'" class="'+(table===k?'active':'')+'">'+v+'<b>'+n(rows[k].length)+'</b></button>').join('')+'</section><section class="body">'+
 '<div class="panel"><div class="heading"><div><small>'+esc(labels[table])+' · '+n(rows[table].length)+' dòng</small><h1>'+(edit?'Sửa dòng '+esc(edit):table==='patients'?'Thêm người bệnh':'Thêm dòng mới')+'</h1></div>'+(patient&&table!=='patients'?'<span class="pill">Mã gần nhất · '+esc(patient)+'</span>':'')+'</div>'+
 (blocked?'<p>Thêm người bệnh trước khi nhập bảng này.</p>'+btn('Mở bảng người bệnh','patients'):tips+
 (table.startsWith('validation_')?'<aside>Chỉ nhập kết quả đã đối chiếu. Sổ một máy không thay thế quy trình phân quyền, che nhánh và chấp thuận riêng.</aside>':'')+
 '<form id="record" autocomplete="off"><div class="fields">'+fields+'</div><div class="actions submit"><button class="primary">'+(edit?'Lưu thay đổi':'Lưu dòng mới')+'</button>'+btn(edit?'Hủy sửa':'Làm trống','clear')+
 (patient&&table==='patients'&&!edit?btn('Thêm lượt khám','visit'):'')+'<span class="fine">* Bắt buộc</span></div></form>'+datalist('persons',rows.patients.slice(-500))+datalist('visits',rows.visits.filter(x=>x.patient_id===patient).slice(-250))+datalist('admissions',rows.admissions.filter(x=>x.patient_id===patient).slice(-250)))+
 '</div><div class="panel"><div class="heading"><h2>Đã lưu trong sổ</h2><input type="search" id="search" placeholder="Tìm theo mã" autocomplete="off"></div><div id="list"></div></div></section></div>';
}
function browse(rows){
 const matched=rows[table].filter(x=>!query||[x.id,x.patient_id].some(v=>v?.toLowerCase().includes(query.toLowerCase()))).reverse();
 const keys=TABLES[table].fields.slice(0,5);
 $('#list').innerHTML=!matched.length?'<p class="fine">'+(query?'Không tìm thấy mã phù hợp.':'Chưa có dòng nào.')+'</p>':
 '<div class="scroll"><table><thead><tr>'+keys.map(f=>'<th>'+esc(f.label)+'</th>').join('')+'<th></th></tr></thead><tbody>'+matched.slice(page*15,page*15+15).map(r=>'<tr>'+keys.map(f=>'<td>'+esc(f.type==='select'&&Object.hasOwn(vi,r[f.key])?vi[r[f.key]]:r[f.key]||'—')+'</td>').join('')+'<td><button data-edit="'+esc(r.id)+'">Mở</button></td></tr>').join('')+'</tbody></table></div><div class="actions submit"><button id="prev" '+(!page?'disabled':'')+'>Trước</button> Trang '+(page+1)+' / '+Math.ceil(matched.length/15)+' <button id="next" '+((page+1)*15>=matched.length?'disabled':'')+'>Sau</button></div>';
 for(const b of app.querySelectorAll('[data-edit]'))b.onclick=()=>{
  if(!discard())return;dirty=false;edit=b.dataset.edit;const row=rows[table].find(x=>x.id===edit);patient=row.patient_id||row.id;render();window.scrollTo(0,0);
 };
 if($('#prev'))$('#prev').onclick=()=>{page--;browse(rows);};
 if($('#next'))$('#next').onclick=()=>{page++;browse(rows);};
}
function bindRows(rows){
 $('#search').oninput=e=>{page=0;query=e.target.value.trim();browse(rows);};browse(rows);
 const form=$('#record');if(!form)return;
 const current=rows[table].find(x=>x.id===edit);
 if(current)for(const s of form.querySelectorAll('select'))s.value=current[s.name];
 if(form.elements.patient_id)form.elements.patient_id.onchange=e=>{
  for(const k of ['visits','admissions'])$('#'+k).innerHTML=rows[k].filter(x=>x.patient_id===e.target.value).slice(-250).map(x=>'<option value="'+esc(x.id)+'"></option>').join('');
 };
 form.onsubmit=e=>{e.preventDefault();work(async()=>{
  const row=normalizeRow(table,Object.fromEntries(new FormData(form)));
  if(table==='patients'&&row.birth_year&&(!/^\d{4}$/.test(row.birth_year)||+row.birth_year<1900||+row.birth_year>+row.data_through.slice(0,4)))throw Error('Kiểm tra năm sinh và ngày dữ liệu.');
  const next=structuredClone(nowData()),list=next.tables[table],i=list.findIndex(x=>x.id===row.id);
  if(edit){if(edit!==row.id||i<0)throw Error('Không đổi mã dòng đang sửa.');list[i]=row;}
  else{if(i>=0)throw Error('Mã dòng đã tồn tại. Dùng nút Mở ở danh sách để sửa.');list.push(row);}
  await commit(next,(edit?'Sửa ':'Thêm ')+labels[table]+' · '+row.id);
  patient=row.patient_id||row.id;render();status(labels[table]+' · '+row.id+'. '+savedText());
 });};
}
function settingsPanel(s){
 const dates=[['study_start','Bắt đầu nghiên cứu'],['study_end','Kết thúc nghiên cứu'],['extract_through','Dữ liệu đủ đến']];
 return '<section class="panel"><div class="eyebrow">THIẾT LẬP SỔ</div><h1>Thông tin nghiên cứu</h1><p>Trước khi nhập hồ sơ, điền mã phê duyệt thực tế của cơ sở. Chỉ cần các mốc thời gian khi đánh giá tiến độ đoàn hệ.</p>'+
 '<form id="settings" autocomplete="off"><div class="fields">'+
 '<label>Tham chiếu phê duyệt đạo đức *<input name="ethics_ref" maxlength="150" required '+(nowData().tables.patients.length?'readonly':'')+' value="'+esc(s.ethics_ref)+'"></label>'+
 dates.map(([k,label])=>'<label>'+label+'<input type="date" name="'+k+'" value="'+esc(s[k])+'"></label>').join('')+
 '</div><button class="primary submit">Lưu thiết lập</button></form>'+tips+'</section>';
}
function bindSettings(){
 const f=$('#settings');f.onsubmit=e=>{e.preventDefault();work(async()=>{
  const d=structuredClone(nowData());Object.assign(d.settings,Object.fromEntries(new FormData(f)));
  if(!d.settings.ethics_ref.trim()||/^SIM-/i.test(d.settings.ethics_ref.trim()))throw Error('Chưa có tham chiếu phê duyệt hợp lệ.');
  if(d.settings.study_end&&d.settings.extract_through&&d.settings.study_end>d.settings.extract_through)throw Error('Ngày dữ liệu đủ phải từ ngày kết thúc nghiên cứu trở đi.');
  await commit(d,'Cập nhật thiết lập');view='entry';render();status(savedText());
 });};
}
function counts(values){
 return '<div class="metrics">'+Object.entries(values).map(([label,value])=>'<div><small>'+esc(label)+'</small><strong>'+n(value)+'</strong></div>').join('')+'</div>';
}
function currentPaper(){
 const b=session.book;
 return studyReport(b.data,{version:b.version,at:date(b.archive?.at||b.history.at(-1).at),result:b.analysis});
}
function paperPanel(){
 const m=currentPaper();
 return '<section class="panel"><div class="heading no-print"><div><div class="eyebrow">KẾT QUẢ &amp; BÀN LUẬN</div><strong>'+esc(m.status)+'</strong></div><div class="actions">'+btn('Xuất Word','word',true)+btn('Tải các bảng CSV','csvout')+btn('In / PDF','print')+'</div></div>'+
 '<aside class="no-print">Bản thảo lấy từ những dòng đã lưu. Tệp xuất chứa số liệu tổng hợp chưa mã hóa, chỉ lưu tại nơi được phép. Các phân tích hiệu chỉnh cần gói R và bản chẩn đoán phù hợp.</aside>'+reportHtml(m)+'</section>';
}
async function exportPaper(cmd){
 const word=cmd==='word',ext=word?'.docx':'.zip',filename='Ngoai-tru-v'+session.book.version+'-GD'+(session.book.analysis?.release_stage||0)+ext;
 const m=currentPaper(),output=async()=>zipTextFiles(word?await wordWithFigures(m):csvReport(m));
 if(!confirm('Bản xuất có nhật ký S15 nếu đã ghi, số liệu gộp chưa che ô nhỏ và không có mật khẩu. Chỉ lưu vào thư mục nội bộ đã được duyệt. Tiếp tục?'))return;
 if(!manual){
  const dest=await window.showSaveFilePicker({suggestedName:filename,types:[{description:word?'Bản thảo Word':'Các bảng CSV',accept:{[word?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'application/zip']:[ext]}}]});
  if(!dest.name.toLowerCase().endsWith(ext)||(await dest.getFile()).size)throw Error('Hãy chọn tên tệp mới, đúng đuôi '+ext+'.');
  const blob=await output(),w=await dest.createWritable({mode:'exclusive'});
  try{await w.write(blob);await w.close();}catch(e){try{await w.abort();}catch{}throw e;}
  if((await dest.getFile()).size!==blob.size)throw Error('Chưa xác minh được bản xuất.');
  status('Đã xuất '+dest.name+' từ phiên bản '+m.version+'.');
 }else{download(filename,await output(),word?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'application/zip');status('Đã yêu cầu tải tệp. Kiểm tra nơi lưu.');}
}
function summaryPanel(d){
 const s=analyze(d),q=d.quality;
 return '<section class="panel"><div class="eyebrow">GIAI ĐOẠN 0 · TÍNH KHẢ THI</div><h1>Tiến độ nhập liệu</h1>'+
 counts({'Người bệnh':s.patients,'Lượt khám':s.rows.visits,'Dòng đơn thuốc':s.rows.prescriptions,'Xét nghiệm':s.rows.labs})+
 (s.configured?'<h2>Đoàn hệ sơ bộ</h2>'+counts({'Đợt ứng viên':s.candidates,'Chờ rà soát':s.pending,'Đủ theo dõi':s.complete,'Biến cố AKI gộp':s.events}):'<aside>Điền đủ ba mốc thời gian trong Thiết lập để tính số đợt ứng viên và biến cố gộp.</aside>')+
 (q?'<h2>Đối chiếu nguồn HIS ban đầu</h2>'+counts({'Thiếu nền':q.missing_baselines,'Xét nghiệm trùng':q.duplicates_labs,'Đơn trùng':q.duplicates_rx,'Thiếu số ngày':q.raw_days_missing}):'')+
 '<p class="fine">Số đếm sơ bộ theo dữ liệu đã lưu, chưa mở phân tích theo nhánh. Số liệu đối chiếu nguồn phản ánh lần nhập HIS ban đầu.</p></section>';
}
function bindDecision(){
 const f=$('#decision');
 f.onsubmit=e=>{e.preventDefault();work(async()=>{
  const d=structuredClone(nowData());
  (d.deviations??=[]).push(Object.fromEntries(new FormData(f)));
  await commit(d,'Ghi biên bản S15 số '+d.deviations.length);
  render();status(savedText());
 });};
}
function logPanel(book){
 const count=book.data.deviations?.length||0;
 const ledger='<section class="panel"><div class="eyebrow">BẢNG S15 · '+count+' QUYẾT ĐỊNH</div><h1>Sai khác so với kế hoạch nghiên cứu</h1>'+
 '<p>Xem các dòng đã ghi ở Kết quả &amp; bàn luận. Mỗi dòng được đưa vào cả Word và CSV. Chỉ ghi quyết định của nhóm, không ghi thông tin người bệnh. Để đính chính, thêm dòng mới ghi rõ số dòng cũ.</p>'+
 (book.data.settings.locked?'':'<form id="decision" autocomplete="off"><div class="fields">'+
 '<label>Ngày quyết định<input type="date" name="date" required></label><label>Tài liệu và mục<input name="section" required maxlength="300" placeholder="Ví dụ SAP mục 3.2"></label>'+
 '<label>Mở kết cục theo nhánh<select name="phase" required><option value="">Chọn thời điểm</option><option value="before">Trước khi mở</option><option value="after">Sau khi mở</option></select></label>'+
 '<label>Nội dung thay đổi<input name="change" maxlength="300" required></label><label>Lý do<input name="reason" maxlength="300" required></label><label>Mã người quyết định<input name="decider" maxlength="64" required></label>'+
 '</div><button class="primary submit">Ghi thêm quyết định</button></form>')+'</section>';
 return ledger+'<section class="panel"><h1>Nhật ký nhập liệu</h1><p>Hiển thị 100 lần ghi gần nhất. Mã người nhập do người dùng khai báo.</p><div class="scroll"><table><thead><tr><th>Bản</th><th>Thời điểm</th><th>Người nhập</th><th>Thao tác</th></tr></thead><tbody>'+
 book.history.slice(-100).reverse().map((x,i)=>'<tr><td>'+n(book.version-i)+'</td><td>'+esc(date(x.at))+'</td><td>'+esc(x.actor)+'</td><td>'+esc(x.action)+'</td></tr>').join('')+'</tbody></table></div></section>';
}
function importPanel(d){
 const empty=!d.tables.patients.length;
 return '<section class="panel"><div class="eyebrow">BIỂU MẪU A</div><h1>Nhập dữ liệu HIS</h1>'+
 (staged?'<h2>Xem trước · Chưa ghi tệp</h2>'+counts({'Người bệnh sau nhập':staged.data.tables.patients.length,'Lượt khám':staged.data.tables.visits.length,'Đơn thuốc':staged.data.tables.prescriptions.length,'Xét nghiệm':staged.data.tables.labs.length})+
 (staged.quality?counts({'Thiếu nền':staged.quality.missing_baselines,'Thiếu số ngày':staged.quality.raw_days_missing,'Xét nghiệm trùng':staged.quality.duplicates_labs,'Đơn trùng':staged.quality.duplicates_rx}):'')+
 '<div class="actions">'+btn('Xác nhận ghi vào sổ','accept',true)+btn('Bỏ bản xem trước','discard')+'</div>':
 '<p>Chọn 7 CSV nguồn cùng A0.json và A8.json đã được duyệt. Giới hạn tổng 15 MB. Đối chiếu trước khi ghi.</p>'+
 '<div class="actions">'+btn('Tải 9 mẫu trống','templates')+'</div>'+
 (empty?'<label>Chọn 9 tệp đã giải nén<input id="his" type="file" accept=".csv,.json" multiple></label>'+btn('Kiểm tra 9 tệp','check',true):'<aside>Sổ đã có hồ sơ. Để giữ nguyên dữ liệu hiện tại, dùng sổ mới cho một lần trích HIS đầy đủ.</aside>')+
 '<hr><h2>Thêm dòng từ bảng đã chuẩn hóa</h2><p>Chọn một hoặc nhiều CSV theo tên mẫu. Các dòng trùng mã sẽ bị từ chối. Tối đa 15 MB mỗi lần nhập.</p><div class="actions">'+btn('Tải mẫu CSV chuẩn hóa','tables')+'</div><label>Chọn CSV<input id="csv" type="file" accept=".csv" multiple></label>'+btn('Kiểm tra CSV','merge',true))+
 tips+'</section>';
}
function bindImport(){
 for(const file of app.querySelectorAll('input[type=file]'))file.onchange=()=>status(n(file.files.length)+' tệp được chọn. Chưa ghi dữ liệu.');
}
async function preview(source){
 const d=nowData(),his=source==='check',files=Array.from($(his?'#his':'#csv').files);
 if(!files.length||files.reduce((sum,f)=>sum+f.size,0)>15*1024*1024)throw Error('Chọn tệp hợp lệ, tổng không vượt 15 MB.');
 if(his){
  if(d.tables.patients.length)throw Error('Chỉ nhập bộ trích đầy đủ vào sổ trống.');
  const next=await checkFormFiles(files);
  if([next.data.settings.extract_ref,next.data.settings.dictionary_ref,next.data.settings.derivation_ref].some(v=>/\bSIM-/i.test(v)))throw Error('Không nhập nguồn giả lập vào sổ nội bộ.');
  for(const k of ['study_start','study_end','extract_through']){
   if(d.settings[k]&&d.settings[k]!==next.data.settings[k])throw Error('Mốc thời gian trong bộ HIS khác với thiết lập sổ. Đối chiếu với A0 trước khi nhập.');
  }
  next.data.settings.ethics_ref=d.settings.ethics_ref;
  if(d.deviations)next.data.deviations=structuredClone(d.deviations);
  staged={...next,operation:'Nhập HIS A0–A8'};
 }else{
  const group=Object.create(null);
  for(const f of files){
   const k=f.name.toLowerCase().replace(/\.csv$/,'');
   if(!Object.hasOwn(TABLES,k)||group[k])throw Error('Tên CSV không đúng hoặc bị lặp.');
   group[k]=csvRows(k,await f.text());
  }
  if(!Object.values(group).some(rows=>rows.length))throw Error('Các CSV đã chọn chỉ có tiêu đề.');
  staged={data:mergeTables(d,group),operation:'Bổ sung CSV chuẩn hóa'};
 }
 render();
}
function doAction(cmd){
 if(busy)return;
 if(cmd==='close')return closeBook();
 if(cmd==='word'||cmd==='csvout')return work(()=>exportPaper(cmd));
 if(cmd==='print'){window.print();return;}
 if(cmd==='clear')return move('entry');
 if(cmd==='patients'||cmd==='visit')return move('entry',cmd==='patients'?'patients':'visits');
 if(cmd==='ack'){exportDue=false;$('#app > aside')?.remove();return;}
 if(cmd==='discard'){staged=null;render();return;}
 if(cmd==='templates')return download('Mau-HIS-ngoai-tru.zip',zipTextFiles({...templates(),'A0.json':JSON.stringify(a0Template(),null,2),'A8.json':JSON.stringify(a8Template(),null,2)}),'application/zip');
 if(cmd==='tables')return download('Mau-chuan-hoa.zip',zipTextFiles(Object.fromEntries(Object.keys(TABLES).map(k=>[k+'.csv',templateCSV(k)]))),'application/zip');
 work(async()=>{
  if(cmd==='check'||cmd==='merge')return preview(cmd);
  if(cmd==='accept'&&staged){
   await commit(staged.data,staged.operation);patient='';view='summary';render();status(savedText());return;
  }
  if(cmd==='backup'||cmd==='copy'){
   if(dirty&&cmd==='backup')throw Error('Hãy lưu dòng đang nhập hoặc hủy chỉnh sửa trước khi sao lưu.');
   const dest=!manual?await chooseSave('Ngoai-tru-sao-luu-v'+session.book.version+'-'+Date.now()+'.twdb'):null;
   const raw=await seal(session);
   if(dest){
    await verifiedWrite(dest,raw);status('Đã kiểm tra bản sao riêng của phiên bản '+session.book.version+'. Tệp đang nhập vẫn giữ nguyên.');
   }else{sendCopy(raw,session.book.version);status('Kiểm tra tệp sao lưu đã tải. Chỉ các dòng đã lưu mới có trong bản sao.');}
  }
 });
}
if(!desktop)landing();
else{
 let collapsed=[];
 window.addEventListener('beforeprint',()=>{collapsed=[...document.querySelectorAll('.tw-paper details:not([open])')];for(const el of collapsed)el.open=true;});
 window.addEventListener('afterprint',()=>{for(const el of collapsed)el.open=false;collapsed=[];});
 welcome();
 for(const t of ['pointerdown','keydown','input','wheel'])document.addEventListener(t,resetIdle,{passive:true});
 window.addEventListener('beforeunload',e=>{if(dirty||busy||exportDue){e.preventDefault();e.returnValue='';}});
 window.addEventListener('pagehide',()=>{if(session&&!busy)closeBook(true);});
}
