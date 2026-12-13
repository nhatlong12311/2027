import {defs,roles,newRegistry,appendReview,worklist} from './review.mjs';
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const demo=$('meta[name="tw-mode"]').content==='demo';
const accounts={TRICH:'abstractor',TRICH2:'abstractor',BS1:'reviewer',BS2:'reviewer',TT:'arbiter',DP:'coordinator',PV:'interviewer',DS:'pharmacist',QL:'manager'};
let reg=newRegistry(),actor='TRICH',list,selected,writing=false;
const sample=(role,id,type,key,values)=>reg=appendReview(reg,role,id,{type,key,values},true);
if(demo){
 sample('manager','QL','B','SIM-V1-85AB',{index_date:'2026-06-01',scr_base:'80',batch:'1',order:'1',double_abstract:'1'});
 sample('coordinator','DP','F','SIM-V2-32CD',{index_date:'2026-06-01',f_eligible:'1',attempts:[],f_consent:'2',f_consent_date:'2026-07-01',f_mode:'1',f_respondent:'1',f_status:'1'});
 sample('manager','QL','B','SIM-V1-74EF',{index_date:'2026-06-01',scr_base:'86',batch:'1',order:'2',double_abstract:'0'});
 sample('abstractor','SIM-TRICH','C','SIM-V1-74EF',{abs_date:'2026-08-01',chart_found:'1',scr:[{scr_date:'2026-06-11',scr_time:'10:00',scr_value:'105',scr_unit:'1',scr_setting:'1',scr_flag:'0'}],admissions:[],c4_any:'0',external:[],c5_infection:'0',c5_volume:'0',c5_obstruction:'0',c5_contrast:'0',c5_drug_scr:'0',c5_ckd_prog:'0',c6_complete:'1',c6_unmasked:'0',c6_minutes:'12'});
 $('#identity').innerHTML='<label for="who">Thử vai trò</label><select id="who">'+Object.entries(accounts).map(([id,r])=>'<option value="'+id+'">'+id+' · '+roles[r]+'</option>').join('')+'</select>';
 $('#who').onchange=()=>{actor=$('#who').value;load();};
 $('#back').onclick=e=>{if(reg.version>4&&!confirm('Rời trang sẽ xóa các phiếu thử của phiên này.'))e.preventDefault();};
}else $('#back').hidden=true;
$('#banner').innerHTML='<div class="notice">'+(demo?'Chỉ dùng dữ liệu giả lập SIM-. Thử hai lần trích bằng TRICH và TRICH2, sau đó chuyển sang BS1 và BS2. BS1 cũng có sẵn một bản trích mẫu. Chọn PV để thử phỏng vấn. Tải lại hoặc rời trang sẽ xóa phiếu thử.':'Chỉ dùng mã phiếu riêng. Không ghi tên, số điện thoại, mã hồ sơ hoặc thông tin định danh.')+'</div>';
function status(msg,bad=false){$('#status').textContent=msg;$('#status').className='status'+(bad?' err':'');if(msg)$('#status').scrollIntoView({block:'nearest'});}
function input(f){
 const {key,name,type:t,required}=f;
 if(t==='repeat')return '<div class="repeat" data-repeat="'+key+'"><h3>'+esc(name)+'</h3><div></div><button type="button" data-add="'+key+'">Thêm dòng</button></div>';
 const n=' name="'+key+'"'+(required?' required':'');
 const control=t.includes('|')?'<select'+n+'><option value="">Chọn</option>'+t.split('|').map(v=>'<option value="'+v.split(' ')[0]+'">'+esc(v.slice(v.indexOf(' ')+1))+'</option>').join('')+'</select>':
 '<input'+n+' autocomplete="off" maxlength="300" type="'+(['time','date'].includes(t)?t:['int','count','positive','kappa','percent'].includes(t)?'number':'text')+'" step="any">';
 return '<label class="field"><span>'+esc(name)+(required?' *':'')+'</span>'+control+'</label>';
}
function read(fields,root){
 const obj={};
 for(const f of fields)obj[f.key]=f.type==='repeat'?[...root.querySelectorAll('[data-repeat="'+f.key+'"] fieldset')].map(x=>read(f.fields,x)):root.querySelector('[name="'+f.key+'"]').value;
 return obj;
}
function summary(obj,fields){
 const extra={umol:'µmol/L',relative_day:'Ngày so với chỉ số',scr_none_fu:'Thiếu mẫu ngày 1–30',g9_no:'STT'};
 return '<dl>'+Object.entries(obj).map(([k,v])=>{
  const f=fields.find(x=>x.key===k);
  if(v===''||v===null||(!f&&!extra[k]))return '';
  if(Array.isArray(v))return v.length?'<div class="subrows"><dt>'+esc(f.name)+'</dt><dd>'+v.map(x=>summary(x,f.fields)).join('')+'</dd></div>':'';
  const text=f?.type.includes('|')?f.type.split('|').find(val=>val.startsWith(v+' '))?.slice(String(v).length+1):typeof v==='boolean'?(v?'Có':'Không'):v;
  return '<div><dt>'+esc(f?.name??extra[k])+'</dt><dd>'+esc(text)+'</dd></div>';
 }).join('')+'</dl>';
}
function describe(k,v){
 if(k==='abstracts')return v.map((r,i)=>'<details open><summary>Bản trích '+(i+1)+'</summary>'+summary(r,defs.C[2])+'</details>').join('');
 if(k==='meds')return v.length?v.map(x=>summary(x,defs.G[2].find(f=>f.key==='meds').fields)).join(''):'Không ghi nhận sản phẩm.';
 if(k==='ratings')return v.map(c=>esc(defs.D[2].find(f=>f.key==='d4_class').type.split('|')[+c-1])).join(' / ');
 return esc(v);
}
function show(i){
 selected=i;
 const task=list.tasks[i],type=task.type,[,title,fields]=defs[type],ctx=task.context||{};
 const labels={batch:'Lô',order:'Thứ tự',index_date:'Ngày chỉ số',scr_base:'Creatinin nền (µmol/L)',start:'Từ ngày',end:'Đến ngày',abstracts:'Bản trích đã che',ratings:'Kết quả cần phân xử',meds:'Danh sách G9',consent:'Ngày đồng ý'};
 const details=Object.entries(ctx).filter(([k])=>labels[k]).map(([k,v])=>'<div '+(Array.isArray(v)?'class="wide"':'')+'><b>'+labels[k]+'</b> '+describe(k,v)+'</div>').join('');
 let seq=fields.slice();
 if(type==='G'){
  const cards=seq.filter(f=>f.key.startsWith('g7_'));
  for(let j=cards.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[cards[j],cards[k]]=[cards[k],cards[j]];}
  seq=seq.map(f=>f.key.startsWith('g7_')?cards.shift():f);
 }
 const hint={B:'Dùng mã V1 ngẫu nhiên từ danh sách lấy mẫu riêng. Không nhập nhánh hoặc tầng.',C:'Chỉ ghi thông tin đã bỏ định danh và tên thuốc giảm đau. Nếu không truy xuất được, phiếu dừng tại C1.',D:'Đánh giá độc lập từ bản trích. Điền lý do hoặc ngày khởi phát phù hợp với phân loại.',F:'Dùng mã V2 ngẫu nhiên. Đối chiếu danh sách riêng tại cơ sở. Ghi nhận lời đồng ý có chứng kiến khi gọi điện hoặc văn bản tại phòng khám.',G:'G2 · Hỏi mở về tất cả thuốc đã dùng sau lần khám. Với mỗi triệu chứng ở G3, hỏi thuốc đã dùng. Ghi từng thuốc ngoài đơn vào G9 và đối chiếu 7 ngày gần nhất.',H:'Mỗi dòng tương ứng một sản phẩm G9 theo đúng thứ tự. Không gộp thuốc không rõ với NSAID chắc chắn.',E:'Nhập kết quả đối chiếu trích lặp. Số trường sai không vượt tổng số trường.',I:'Ghi một dòng cho mỗi thay đổi. Dùng mã lô hoặc mã biên bản riêng.'};
 $('#task').innerHTML='<form class="card" id="review"><div class="eyebrow">'+esc(task.key||roles[list.role])+'</div><h2>'+esc(title)+'</h2><p>'+esc(hint[type])+'</p><div class="context">'+details+'</div>'+
 (task.key?'':'<label class="field">Mã phiếu hoặc lô *<input required name="key" placeholder="'+(demo?'SIM-':'')+(type==='B'?'V1-':type==='F'?'V2-':'')+'XXXX"></label>')+
 '<div class="fields spaced">'+seq.map(input).join('')+'</div><div class="actions spaced">'+(type==='C'?'<label><input type="checkbox" name="ack"> Đã kiểm tra giá trị ngoài ngưỡng</label>':'')+'<button class="primary">Lưu phiếu '+type+'</button></div><p class="muted">Phiếu đã nộp được ghi vào nhật ký. Kiểm tra trước khi lưu.</p></form>';
 for(const b of document.querySelectorAll('[data-job]'))b.classList.toggle('active',Number(b.dataset.job)===i);
 const form=$('#review');
 for(const b of form.querySelectorAll('[data-add]')){
  const field=fields.find(f=>f.key===b.dataset.add);
  const add=()=>{const r=document.createElement('fieldset');r.className='fields card';r.innerHTML=(type==='H'?'<legend>'+esc(ctx.meds[b.previousElementSibling.children.length].g9_name)+'</legend>':'')+field.fields.map(input).join('')+(type==='H'?'':'<button type="button">Bỏ dòng</button>');if(type!=='H')r.querySelector('button').onclick=()=>r.remove();b.previousElementSibling.append(r);};
  if(type==='H'){b.hidden=true;for(const item of ctx.meds)add();}else b.onclick=add;
 }
 if(type==='C')form.elements.chart_found.onchange=()=>{const end=form.elements.chart_found.value==='3';for(const el of form.querySelectorAll('.fields > *:nth-child(n+3)')){el.hidden=end;for(const f of el.querySelectorAll('input,select'))f.disabled=end;}};
 form.onsubmit=async e=>{
  e.preventDefault();if(writing)return;writing=true;
  try{
   const cmd={type,key:task.key||form.elements.key.value.trim(),values:read(fields,form),ack:!!form.elements.ack?.checked};
   if(demo)reg=appendReview(reg,list.role,list.actor,cmd,true);
   else{const res=await fetch('./api/forms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cmd)});if(!res.ok)throw Error((await res.json()).error||'Máy chủ chưa lưu phiếu.');}
   await load('Đã lưu phiếu '+type+' · '+cmd.key);
  }catch(err){status(err.message,true);}finally{writing=false;}
 };
}
async function load(message=''){
 try{
  if(demo)list=worklist(reg,accounts[actor],actor);
  else{const res=await fetch('./api/forms',{cache:'no-store'});if(!res.ok)throw Error((await res.json()).error||'Tài khoản chưa có phân công.');list=await res.json();$('#identity').textContent=roles[list.role]+' · '+list.actor;}
  list.tasks.push(...list.blanks.map(type=>({type})));
  $('#list').innerHTML=list.tasks.map((t,i)=>'<button data-job="'+i+'">'+esc(t.key?t.type+' · '+t.key:defs[t.type][1])+'</button>').join('');
  for(const b of document.querySelectorAll('[data-job]'))b.onclick=()=>{status('');show(+b.dataset.job);};
  $('#history').innerHTML='<section class="card"><h2>Phiếu bạn đã nộp gần đây</h2>'+list.own.map(x=>'<p>'+esc(x.type+' · '+x.key+' · '+new Date(x.at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' '+x.note)+'</p>').join('')+'</section>';
  if(list.tasks.length)show(0);else $('#task').innerHTML='<div class="card">Chưa có phiếu đủ điều kiện cho vai trò này.</div>';
  status(message);
 }catch(e){$('#task').textContent='Không tải được danh sách. Tải lại để đối chiếu trạng thái.';status(e.message,true);}
}
load();
