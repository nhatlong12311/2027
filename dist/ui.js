"use strict";
const el = id => document.getElementById(id);

const token = () => [...crypto.getRandomValues(new Uint8Array(6))].map(x => x.toString(16).padStart(2,"0")).join("").toUpperCase();
// The Codespaces link supplies a session nonce. Only the nonce survives refresh.
const nonce=new URLSearchParams(location.hash.slice(1)).get("session");
if(nonce){
  sessionStorage.setItem("icu-access",nonce);
  history.replaceState(null,"",location.pathname+location.search);
}
const caseFormat=/^NC-[A-F0-9]{12}$/;
let schema, legacyFields, sections, current, tab=0, busy=false, opening=false, online=false, deleteTarget=null;
let listingGeneration=0;

const copy = x => JSON.parse(JSON.stringify(x));
function sameValues(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
  return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&sameValues(a[k],b[k]));
}
function showStatus(msg,bad=false){
  el("status").textContent=msg;el("status").dataset.error=String(bad);
  if(online)el("mode").textContent=msg;
  el("saveGit").disabled=el("saveBottom").disabled=!online||busy||!current?.dirty;
}
function announce(text) { el("alert").textContent=text;el("caseMsg").textContent=text; }
async function request(path,options){
  const headers=new Headers(options?.headers);
  if(path.startsWith("/api/")){
    const nonce=sessionStorage.getItem("icu-access");
    if(nonce)headers.set("X-ICU-Session",nonce);
  }
  const r=await fetch(path,{...options,headers,cache:"no-store",credentials:"same-origin"});
  const data=await r.json().catch(()=>({error:"Hãy kiểm tra kết nối GitHub rồi thử lại."}));
  if(!r.ok){
    if(data.signIn==="/signin-with-chatgpt?return_to=%2F")el("connect").hidden=false;
    throw Object.assign(new Error(data.error||"Chưa nhận được xác nhận từ GitHub."),{status:r.status});
  }
  return data;
}
function post(path,body){
  return request(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
}
async function listRecent(){
  const generation=++listingGeneration,root=el("recent");
  root.replaceChildren();el("cloudCount").textContent="Đang đọc danh sách…";
  try{
    const {ids}=await request("/api/register");if(generation!==listingGeneration)return;
    el("cloudCount").textContent=ids.length+" ca đã lưu";
    function page(start){
      root.replaceChildren();
      for(const id of ids.slice(start,start+10)){
        const b=element("button",id);b.onclick=()=>openCase(id);root.append(b);
      }
      for(const [label,next] of [["Trang trước",start-10],["Trang sau",start+10]]){
        if(next>=0 && next<ids.length){
          const b=element("button",label);b.onclick=()=>page(next);root.append(b);
        }
      }
    }
    page(0);
  }catch(e){if(generation===listingGeneration)el("cloudCount").textContent=e.message;}
}
function showOldCases(){
  const box=el("legacyList");box.replaceChildren();
  try{
    const prefix="icu-form-v1:nhatlong12311/2027:", found=new Map();
    for(const key of Object.keys(localStorage)){
      if(!key.startsWith(prefix))continue;
      const [kind,id]=key.slice(prefix.length).split(":");
      if(!caseFormat.test(id)||!["case","draft"].includes(kind)||localStorage.getItem(prefix+"reset:"+id)==="removed")continue;
      const item=JSON.parse(localStorage.getItem(key));
      const at=kind==="draft"?item.at||1:0;
      if(!found.has(id)||at>found.get(id).at)found.set(id,{at,values:kind==="draft"?item.values:item});
    }
    for(const [id,{values}] of found){
      const b=element("button",id);b.onclick=async()=>{
        if(!await openCase(id,true,copy(values)))return;
        openSheet(0);
      };box.append(b);
    }
    if(!found.size)box.textContent="Chưa có ca cũ trên máy này.";
  }catch{box.textContent="Chưa đọc được hồ sơ cũ trên máy này.";}
}
function element(tag,text,cls) {
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
function eligible(){return current?.values.S11==="1" && current?.values.S13==="1";}
function eligibleSections(){return eligible()?sections:sections.slice(0,1);}
function recompute(){
  if(!current)return;
  for(const section of sections){
    if(section.id!=="0"&&!eligible())continue;
    for(const g of section.groups){
      if(g.rows && !g.legacy && g.key!=="E" && !current.values[g.key])current.values[g.key]=g.rows.map(()=>({}));
    }
  }
  CRFCalc.derive(current.values,current.id);
}
const outputs=[], validations=[], conditional=[];
const depends={
  s05_icu48:["S03","1","S04","1"],s06_conyl48:["S03","1","S04","1"],s07_lieucuoi_dt:["S06","0"],s07_lydo:["S06","0"],
  s08_tacnhan:["S06","1"],s09_cdkhac:["S06","1"],s09_khac:["S09","4"],s10_dotdau:["S06","1"],s12_tc_chuadat:["S11","0"],s15_lich_ds:["S13","1"],
  a08_egfr:["A08","1"],a11_khac:["A11","10"],b04_solan:["B04","1"],b08_dich_dt:["B08","3"],b08_ghichu:["B08","4,7"],
  c01_sobo:["C01","1"],c01_khac:["C01","10"],c03_gio:["C03","1"],c04_bieumo:["C01","2,3,4,5"],c05_bcdn:["C01","2,3,4,5"],c06_chatluong:["C01","2,3,4,5"],c11_ten:["C11","2"],c13_gramduong:["C11","2"],c13_khac:["C13","5"],c14_vaitro:["C13","1,2,3,4,5"],
  c16_pp:["C15","1"],c17_lay_dt:["C15","1"],c18_tra_dt:["C15","1"],c19_kq:["C15","1"],
  f01_khac:["F01","7"],f04_ngay:["F04","1"],f04_thuoc:["F04","1"],g02_dexuat_dt:["G01","1"],g03_dexuat:["G01","1"],g04_chapnhan:["G03","1,2,3"],g05_lydo_tuchoi:["G04","2,3"],g06_yl_dt:["G06","1"],
  g10_lydo_ngung:["G08","1"],g11_lydo_tieptuc:["G08","0"],g13_ngungsau_dt:["G08","0"],g15_khoilai_dt:["G08","1"],
  h04_gd:["H04","1"],h11_aki_xn:["H06","1"],h12_aki_dt:["H11confirm","1"],h13_tc:["H11confirm","1"],h14_gd_max:["H11confirm","1"],
  h16_dt:["H16","1"],h16_pt:["H16","1"],h16_cd:["H16","1"],q03_nguoi2:["D12","1"]
};
function applyConditions(){
  for(const [el,f,r] of conditional){
    const keys=depends[f.name];
    // Keep previously recorded values visible if a parent decision is revised.
    el.hidden=!r[f.id]&&keys.some((k,i)=>i%2===0&&!keys[i+1].split(",").includes(r[k]??current?.values[k]));
  }
}
function refreshOutputs(){
  applyConditions();
  for(const [node,f,r] of validations)node.textContent=Dictionary.numericIssue(f,r)||Dictionary.numericIssue(f,r,true);
  for(const [out,obj,k] of outputs)out.textContent=obj[k]==="NA"?"Không áp dụng":obj[k]||"Chờ số liệu";
  updateSummary();
  const audit=el("audit");if(audit&&current){audit.replaceChildren();const messages=Audit.check(schema,current.values);audit.append(element("h3","Đối chiếu trước khi khóa dữ liệu"));for(const m of messages)audit.append(element("p",m));if(!messages.length)audit.append(element("p","Chưa phát hiện điểm cần đối chiếu."));}
}
const plainNames = {
 S01:"Đây là đợt sàng lọc thứ mấy?", S02:"Bắt đầu truyền liều vancomycin đầu tiên lúc nào?",
 S03:"Lúc bắt đầu, vancomycin được dùng với mục đích gì?", S04:"Người bệnh từ đủ 18 tuổi?",
 S05:"Tại giờ 48, người bệnh còn nằm ICU?", S06:"Tại giờ 48, y lệnh vancomycin còn hiệu lực?",
 S07:"Đã ngừng trước giờ 48: liều cuối được truyền lúc nào?", S11:"Trong giờ 48–72, có thời điểm nào cả bốn tiêu chí cùng đạt?",
 S12:"Tiêu chí nào còn thiếu hoặc chưa đạt?", S13:"Kết quả sàng lọc của ca này", S14:"Mã nghiên cứu do nhóm cấp (ví dụ VAN-001)",
 S15:"Ngày đủ tiêu chí có thuộc lịch làm việc của dược sĩ?", D07:"Lần đầu đủ cả bốn tiêu chí lúc nào? (T0)",
 D10:"Giờ phân nhóm, 24 giờ sau T0 (T24)"
};
const phaseNotes={
 "0":"Bắt đầu với số sàng lọc và giờ truyền liều đầu. Bạn có thể đóng phiếu rồi quay lại khi có kết quả vi sinh.",
 "1":"Lấy thông tin nền từ hồ sơ của đợt nhập ICU này.", "2":"Đối chiếu giờ truyền với phiếu thực hiện thuốc, kể cả liều trước nhập ICU nếu cùng đợt.",
 "3":"Ghi mỗi bệnh phẩm một dòng. Dùng thời điểm lấy mẫu và thời điểm labo trả kết quả trong hồ sơ.",
 "4":"Trong giờ 48–72 tính từ liều đầu, ghi một dòng cho mỗi lần rà soát bốn tiêu chí.",
 "5":"Mở dòng tương ứng với thời điểm đang theo dõi để nhập diễn biến lâm sàng.",
 "6":"Đối chiếu y lệnh và phiếu dùng thuốc để ghi các thuốc dùng cùng vancomycin.",
 "7":"Tại T24, ghi quyết định điều trị thực tế. Ghi riêng dược sĩ có đề xuất hay không.",
 "8":"Ghi biến cố xảy ra trong 24 giờ từ khi đạt tiêu chí đến lúc phân nhóm.",
 "9":"Ghi thuốc kháng MRSA theo từng ngày lịch và đối chiếu các lần dùng lại.",
 "10":"Bắt đầu từ creatinin nền. Ghi từng kết quả với ngày giờ lấy mẫu và đơn vị gốc.",
 "11A":"Ghi bằng chứng lâm sàng và vi sinh khi nghi ngờ có biến chứng nhiễm khuẩn.",
 "11B":"Điều phối viên chuẩn bị hồ sơ đã che nhóm điều trị, gửi cho hai bác sĩ và nhập kết quả thẩm định.",
 "12":"Ghi kết quả vi sinh có sau mốc phân nhóm.", "13":"Khi kết thúc theo dõi, đối chiếu diễn biến ra ICU, ra viện và các mục còn thiếu."
};
function answerLabel(f,k,v){
 if(f.id==="S13"&&k==="1")return "Vào nghiên cứu";
 if(f.id==="S12")return ({"1":"Bệnh phẩm và kết quả vi sinh","2":"Điều kiện theo ổ nhiễm","3":"Lâm sàng ổn định hoặc cải thiện","4":"Đã loại trừ chỉ định khác cần vancomycin"})[k]||v;
 return v;
}
function fieldControl(f,obj,readonly=false){
  const wrap=element("div",null,"field"), label=element("label",plainNames[f.id]||f.label);
  wrap.append(label);
  wrap.append(element("small",[f.id,f.name].filter(Boolean).join(" · "),"fieldHint codes"));
  if(f.required)label.append(element("small","Cần ghi khi áp dụng","fieldHint"));
  if(f.condition){
    const technical=/^(?:[a-z]\d{2}|[a-z]+_|như trên|bảng |mục |biến hiệu chỉnh|có j10|a: a11)/i.test(f.condition);
    const note = technical && f.condition.includes(". ")? f.condition.slice(f.condition.indexOf(". ")+2):"";
    if(note)wrap.append(element("small",note,"fieldHint"));
    wrap.append(element("small",f.condition,technical?"fieldHint codes":"fieldHint"));
  }
  if(f.help && !["Ngày giờ","Chữ"].includes(f.help)){
    const technical=/^(?:[0-9]+\s*=|0\/1|Chọn nhiều: [0-9])/.test(f.help);const hint=element("small",f.help,technical?"fieldHint codes":"fieldHint");wrap.append(hint);
  }
  wrap.dataset.field=f.name||f.id;
  if(depends[f.name])conditional.push([wrap,f,obj]);
  if(f.type==="note")return wrap;
  if(f.type==="auto"||readonly){
    const out=element("output",obj[f.id]||"Chờ số liệu");label.append(out);outputs.push([out,obj,f.id]);return wrap;
  }
  const en=f.type==="select"||f.type==="multi";
  const input=element(en?"select":"input");
  if(en){
    input.multiple=f.type==="multi";
    if(!input.multiple)input.add(new Option("Chưa nhập",""));
    Object.entries(f.options||{}).forEach(([k,v])=>input.add(new Option(answerLabel(f,k,v),k)));
    if(!Object.values(f.options||{}).some(x=>/không rõ|chưa xác định|không ghi$/.test(x)))input.add(new Option("Thiếu thông tin","UNK"));
    if(!Object.values(f.options||{}).some(x=>/không áp dụng/.test(x)))input.add(new Option("Không áp dụng","NA"));
    if(input.multiple){
      const selected=(obj[f.id]||"").split(",");
      Array.from(input.options).forEach(o=>o.selected=selected.includes(o.value));
    }
  }else{
    input.type=f.type; if(f.type==="number")input.step=f.dictionaryType==="int"?"1":"any";
    input.maxLength=4000;
  }
  input.name=f.id;input.autocomplete="off";
  const missing=["UNK","NA"].includes(obj[f.id]);
  if(!input.multiple)input.value=missing&&!en?"":(obj[f.id]||f.default||"");
  if(f.type==="date"&&typeof obj[f.id]==="string"&&obj[f.id].includes("T"))input.value=obj[f.id].slice(0,10);
  input.disabled=!current || (missing&&!en);label.append(input);
  function change(value){
    if(!current)return;
    if(value)obj[f.id]=value;else delete obj[f.id];
    if(f.id==="S02" || f.id==="B01"){
      const twin=f.id==="S02"?"B01":"S02";if(value)obj[twin]=value;else delete obj[twin];
    }
    recompute();recordChange();refreshOutputs();
    if(["S11","S13"].includes(f.id))draw();
  }
  if(f.type==="number"){
    const hint=element("small",null,"fieldHint");hint.setAttribute("role","status");wrap.append(hint);
    validations.push([hint,f,obj]);
  }
  input.addEventListener("input",()=>{
    change(input.multiple?Array.from(input.selectedOptions,o=>o.value).join(","):input.value);
    if(f.type==="number")input.setCustomValidity(Dictionary.numericIssue(f,obj));
  });
  if(!en){
    const state=element("select",null,"missing");state.setAttribute("aria-label","Trạng thái "+f.id);
    [["","Nhập giá trị"],["UNK","Thiếu thông tin"],["NA","Không áp dụng"]].forEach(([k,v])=>state.add(new Option(v,k)));
    state.value=missing?obj[f.id]:"";state.disabled=!current;
    state.onchange=()=>{input.value="";input.disabled=Boolean(state.value);change(state.value);};const extra=element("details",null,"missing-state");extra.open=missing;extra.append(element("summary",missing?"Trạng thái dữ liệu":"Thiếu thông tin hoặc không áp dụng?"),state);wrap.append(extra);
  }
  return wrap;
}
function fieldGrid(fields,obj,readonly=false){
  const grid=element("div",null,"grid");
  for(const f of fields)if(!f.oldOnly||obj[f.id])grid.append(fieldControl(f,obj,readonly||f.oldOnly));
  return grid;
}
function renderGroup(g,box){
  if(g.legacy)return;
  const vals=current?.values||{};
  if(g.title)box.append(element("h3",g.title));
  if(!g.key){box.append(fieldGrid(g.fields,vals));return;}
  const rows=vals[g.key]||[];
  rows.forEach((row,i)=>{
    const d=element("details",null,"rowBlock"), sum=element("summary",g.rows?.[i]||"Lần "+(i+1));
    if(!g.rows && i===rows.length-1)d.open=true;
    d.append(sum);
    if(g.key==="I01"&&i===0){
      const t24=vals.E?.[2]||{};
      d.append(element("p","Dữ liệu tại T24 lấy từ Phiếu 5."));
      d.append(fieldGrid(g.fields,t24,true));
    }else d.append(fieldGrid(g.fields.filter(f=>!f.dailyOnly||i>=3),row));
    if(!g.rows){
      const rm=element("button","Xóa dòng");
      rm.onclick=()=>{if(confirm("Xóa dòng "+(i+1)+" của bảng này?")){rows.splice(i,1);recompute();recordChange();draw();}};d.append(rm);
    }
    box.append(d);
  });
  if(!g.rows){
    const add=element("button",({"D":"Thêm lần rà soát","C":"Thêm bệnh phẩm","H08":"Thêm kết quả creatinin","B11":"Thêm lần định lượng","F05":"Thêm thuốc","I08":"Thêm bệnh phẩm"})[g.key]||"Thêm dòng");
    add.disabled=!current||rows.length>=g.maxRows;add.onclick=()=>{(vals[g.key]??=[]).push({});recompute();recordChange();draw();};box.append(add);
  }
}
function downloadFile(name,text,type){
  const url=URL.createObjectURL(new Blob([text],{type})),a=element("a");
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
function reviewTools(parent){
  const v=current.values;
  parent.append(element("p","Điều phối viên rà soát bằng chứng trước khi tải hai phiếu HTML độc lập. Mỗi bác sĩ tự mở tệp của mình và trả về tệp JSON. Mỗi bác sĩ tải tệp kết quả khi hoàn tất."));
  const evidence=element("details"), sum=element("summary","Xem đúng gói bằng chứng sẽ gửi");
  evidence.append(sum);
  const note=element("textarea");note.name="reviewNote";note.value=v.reviewNote||"";
  note.setAttribute("aria-label","Bằng chứng lâm sàng đã che nhóm");
  const noteLabel=element("label","Tóm tắt lâm sàng, vị trí bệnh phẩm và nguyên nhân cạnh tranh đã che thông tin điều trị");noteLabel.append(note);
  note.disabled=!!v.packetEvidence;
  note.oninput=()=>{v.reviewNote=note.value;recordChange();preview.textContent=JSON.stringify(prepared(),null,2);};
  function prepared(){return v.packetEvidence?JSON.parse(v.packetEvidence):{...BlindReview.snapshot(v),...(v.reviewNote?{"Tóm tắt đã che nhóm":v.reviewNote}:{})};}
  const preview=element("pre",JSON.stringify(prepared(),null,2));evidence.append(preview);parent.append(noteLabel,evidence);
  for(const slot of [1,2]){
    const box=element("div",null,"reviewBox");box.append(element("h3","Bác sĩ thẩm định "+slot));
    const btn=element("button","Tải Phiếu 11B cho bác sĩ "+slot);
    btn.onclick=()=>{
      const evidence=prepared();
      v.packetEvidence??=JSON.stringify(evidence);
      const packet=v["packet"+slot]??=token()+token();
      recordChange();note.disabled=true;
      downloadFile(current.id+"-11B-"+slot+".html",BlindReview.html({case:current.id,slot,packet,evidence,fields:schema.review}),"text/html;charset=utf-8");
    };
    box.append(btn);
    const label=element("label","Nhập kết quả JSON của bác sĩ "+slot),upload=element("input");
    upload.type="file";upload.accept=".json,application/json";upload.name="review"+slot;
    upload.onchange=async()=>{
      const target=current;
      try{
        const file=upload.files[0];if(!file||file.size>45000)throw Error("Tệp kết quả quá lớn hoặc chưa được chọn.");
        const r=JSON.parse(await file.text());
        if(current!==target||r.case!==target.id||r.slot!==slot||!v["packet"+slot]||r.packet!==v["packet"+slot]||r.version!==1)throw Error("Tệp không khớp với mã ca, người nhận hoặc phiên bản phiếu đã gửi.");
        const fields=schema.review, answers=r.values;
        if(!answers||typeof answers!=="object"||Array.isArray(answers)||Object.entries(answers).some(([k,x])=>{
          const f=fields.find(f=>f.id===k);return !f||typeof x!=="string"||x.length>4000||(f.options&&x&&!Object.hasOwn(f.options,x)&&!["NA","UNK"].includes(x));
        }))throw Error("Dữ liệu Phiếu 11B không hợp lệ.");
        if(!answers.J01?.trim()||!answers.J02||!answers.J03||!answers.J08)throw Error("Phiếu thiếu mã bác sĩ hoặc kết luận.");
        const other=v["review"+(3-slot)];
        if(other && other.J01.trim().toLowerCase()===answers.J01.trim().toLowerCase())throw Error("Hai phiếu phải do hai bác sĩ khác nhau ghi.");
        if(v["review"+slot]&&!confirm("Cập nhật kết quả đã nhập của bác sĩ "+slot+"?"))return;
        v["review"+slot]=answers;recordChange();draw();announce("Đã nhập kết quả của bác sĩ "+slot+".");
      }catch(e){announce(e.message);}
    };
    label.append(upload);box.append(label);
    if(v["review"+slot]){
      const detail=element("details");detail.append(element("summary","Kết quả đã nhập · "+v["review"+slot].J01),fieldGrid(schema.review,v["review"+slot],true));box.append(detail);
    }
    parent.append(box);
  }
}
function draw() {
  const panel=el("panel"),nav=el("sections");panel.replaceChildren();nav.replaceChildren();outputs.length=0;validations.length=0;conditional.length=0;
  el("caseID").textContent=current?.id||"Chưa mở ca";
  el("managedID").textContent=el("caseID").textContent;
  el("exportCase").disabled=!current;
  el("clearSheet").hidden=el("deleteCase").hidden=!current;
  const active=eligibleSections();if(tab>=active.length)tab=0;
  renderCards(nav);
  const s=active[tab];panel.append(element("h2","Phiếu "+s.id+" · "+s.title));
  panel.append(element("p",phaseNotes[s.id],"lead"));
  if(s.lead && s.id!=="0"){const more=element("details");more.append(element("summary","Hướng dẫn chi tiết"),element("p",s.lead));panel.append(more);}
  if(s.id==="11B"&&current)reviewTools(panel);
  if(s.id==="11A"&&current){
    const b=element("button","Mở 10 mốc lâm sàng ở Phiếu 5");
    b.onclick=()=>{tab=active.findIndex(x=>x.id==="5");draw();};panel.append(b);
  }
  if(s.id!=="0")for(const g of s.groups)renderGroup(g,panel);
  if(s.id==="0"&&current){
    const fs=s.groups[0].fields;
    panel.append(element("h3","1. Ghi thông tin sàng lọc"),fieldGrid(fs.filter(f=>Number(f.id.slice(1,3))<=10),current.values));
    const assessment=element("details");
    assessment.append(element("summary","2. Đánh giá bốn tiêu chí ở giờ 48–72 (xác định T0)"));
    const screenSection=sections.find(item=>item.id==="4");
    for(const g of screenSection.groups)renderGroup(g,assessment);
    assessment.open=Boolean(current.values.D?.length);
    panel.append(assessment,element("h3","3. Ghi kết quả sàng lọc"),fieldGrid(fs.filter(f=>Number(f.id.slice(1,3))>=11),current.values));
    const legacy=legacyFields.flatMap(s=>s.fields).filter(([k])=>current.values[k]);
    if(legacy.length){
      const d=element("details");d.append(element("summary","Dữ liệu đã nhập ở phiên bản trước"));
      for(const [key,label] of legacy)d.append(element("p",label+" · "+current.values[key]));
      panel.append(d);
    }
  }
  if(s.id==="5"||s.id==="10"){
    const d=element("details");d.append(element("summary","Bảng đối chiếu "+(s.id==="5"?"SOFA":"KDIGO")));
    const table=element("table");for(const row of schema.references[s.id==="5"?"BI":"KDIGO"]){const tr=element("tr");for(const c of row)tr.append(element("td",c));table.append(tr);}d.append(table);panel.append(d);
  }
  if(s.id==="13"&&current){const audit=element("div");audit.id="audit";panel.append(audit);}
  refreshOutputs();
  el("prev").disabled=tab===0;el("next").disabled=tab===active.length-1;
}
function updateSummary() {
  const v=current?.values||{},active=eligibleSections();
  const touched=active.filter(s=>s.groups.some(g=>g.fields.some(f=>!["note","auto"].includes(f.type)&&(g.key?(v[g.key]||[]).some(row=>row[f.id]):v[f.id])))).length;
  el("sectionCount").textContent=touched+" / "+sections.length;el("sectionBar").max=sections.length;el("sectionBar").value=touched;
  function formatMoment(value){
    if(!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value))return "Chưa có dữ liệu";
    const [day,time]=value.split("T");
    return day.split("-").reverse().join("/")+" · "+time.slice(0,5);
  }
  el("clockFirst").textContent=formatMoment(v.B01||v.S02);
  el("clockZero").textContent=formatMoment(v.D07);
  el("clockGroup").textContent=formatMoment(v.D10);
  el("timeDue").textContent=v.D10?formatMoment(v.D10):"Chưa có giờ đủ tiêu chí";
}
function recordChange(){
  if(!current)return;
  current.dirty=true;updateSummary();
  showStatus("Có thay đổi chưa lưu trên GitHub");
}
async function save(){
  if(!online||busy||opening||!current?.dirty)return;
  const issues=Dictionary.errors(schema,current.values);
  if(issues.length){announce(issues.join(" "));showStatus("Cần sửa trước khi lưu",true);return;}
  const target=current,sent=copy(target.values);
  busy=true;announce("");showStatus("Đang lưu lên GitHub…");
  let message="Chưa lưu được lên GitHub",bad=true;
  try{
    const r=await post("/api/cases/"+target.id,{sha:target.sha,values:sent});
    if(!/^[a-f0-9]{40}$/.test(r.sha))throw Error("Chưa xác minh được phiên bản trên GitHub.");
    target.sha=r.sha;target.dirty=!sameValues(current.values,sent);bad=false;
    message=target.dirty?"Đã lưu phiên bản vừa gửi. Còn thay đổi mới chưa lưu.":"Đã lưu trên GitHub · "+target.id;
    el("controls").hidden=true;
    if(el("cases").open)listRecent();
  }catch(e){announce(e.message);el("controls").hidden=e.status!==409;}
  finally{busy=false;showStatus(message,bad);}
}
function canSwitch(){
  if(busy||opening)return false;
  return !current?.dirty||confirm("Ca "+current.id+" còn thay đổi chưa lưu. Bỏ thay đổi và chuyển hồ sơ?");
}
async function openCase(id,fresh=false,oldValues=null){
  if(!online||!caseFormat.test(id)){announce("Kiểm tra kết nối và mã NC gồm 12 ký tự.");return false;}
  if(!canSwitch())return false;
  opening=true;el("panel").inert=true;
  try{
    let data={sha:null,values:oldValues||{}};
    if(!fresh)data=await request("/api/cases/"+id);
    current={id,sha:data.sha,values:data.values,dirty:Boolean(oldValues)};
    el("controls").hidden=true;el("lookup").value=id;
    tab=0;recompute();draw();announce("");
    if(el("cases").open)el("cases").close();
    showStatus(oldValues?"Ca cũ đã mở · bấm Lưu lên GitHub để chuyển":fresh?"Ca mới · chưa lưu":"Đã mở từ GitHub · "+id);
    return true;
  }catch(e){announce(e.message);return false;}
  finally{opening=false;el("panel").inert=false;}
}
function releaseCase(){
  current=null;tab=0;el("lookup").value="";el("controls").hidden=true;
  if(el("editor").open)el("editor").close();draw();
}
function clearedValues(values,section,id){
  const result=copy(values);
  const parts=section.id==="0"?[section,sections.find(s=>s.id==="4")]:[section];
  for(const part of parts)for(const group of part.groups){
    if(group.legacy)continue;
    if(group.key)delete result[group.key];
    else for(const f of group.fields)delete result[f.id];
  }
  if(section.id==="0" || section.id==="2"){delete result.S02;delete result.B01;}
  if(section.id==="5")delete result.I01; // Older cases stored the daily observations here.
  if(section.id==="11B"){
    for(const k of ["review1","review2","reviewNote","packet1","packet2","packetEvidence"])delete result[k];
  }
  return CRFCalc.derive(result,id);
}
function askDelete(id,section=null){
  if(busy||opening||current?.id!==id)return;
  deleteTarget={id,section,sha:current.sha};
  const name=section?"Phiếu "+section.id+" · "+section.title:"";
  el("deleteTitle").textContent=section?"Xóa dữ liệu "+name+"?":"Xóa toàn bộ ca "+id+"?";
  const shared={
    "0":"Bao gồm các lần đánh giá ở Phiếu 4 và giờ truyền liều đầu dùng chung với Phiếu 2. Các phiếu theo dõi sẽ mở lại khi bạn nhập lại kết quả sàng lọc đủ điều kiện.",
    "2":"Giờ truyền liều đầu dùng chung với Phiếu 0 cũng sẽ được xóa.",
    "4":"Các lần đánh giá này cũng sẽ được xóa khỏi Phiếu 0. Hãy rà lại kết quả sàng lọc sau khi nhập lại.",
    "11B":"Kết quả của cả hai bác sĩ và gói bằng chứng trong ca sẽ được xóa."
  };
  el("deleteDetail").textContent=section
    ? "Bạn đang xóa các mục đã nhập trong phiếu này của ca "+id+". "+(shared[section.id]||"Các phiếu khác vẫn giữ phần bạn đã nhập.")+" Bấm Lưu lên GitHub để ghi thay đổi."
    : (current.sha?"Tất cả các phiếu của ca "+id+" sẽ bị xóa khỏi sổ trên GitHub. Lịch sử Git có thể còn các phiên bản trước.":"Bỏ toàn bộ phần nhập chưa lưu của ca "+id+"?");
  el("doDelete").textContent=section?"Xóa dữ liệu phiếu":"Xóa toàn bộ ca";
  el("deleteError").textContent="";el("confirmDelete").showModal();el("keepData").focus();
}
async function confirmRemoval(){
  if(!deleteTarget||busy||opening)return;
  const {id,sha,section}=deleteTarget;if(current?.id!==id||current.sha!==sha)return;
  busy=true;el("doDelete").disabled=true;
  try{
    if(section){
      current={...current,values:clearedValues(current.values,section,id)};
      recompute();draw();recordChange();announce("Đã xóa dữ liệu Phiếu "+section.id+". Bấm Lưu lên GitHub để ghi thay đổi.");
    }else{
      if(sha){
        const r=await post("/api/cases/"+id+"/delete",{sha});if(r.removed!==true)throw Error("Chưa xác nhận xóa trên GitHub.");
      }
      releaseCase();showStatus(sha?"Đã xóa ca khỏi GitHub":"Đã bỏ ca chưa lưu");announce("Đã xóa ca "+id+".");listRecent();
    }
    el("confirmDelete").close();
  }catch(e){el("deleteError").textContent=e.message;}
  finally{busy=false;el("doDelete").disabled=false;el("saveGit").disabled=el("saveBottom").disabled=!current?.dirty;}
}
el("clearSheet").onclick=()=>{if(current)askDelete(current.id,sections[tab]);};
el("deleteCase").onclick=()=>{if(current)askDelete(current.id);};
el("keepData").onclick=()=>el("confirmDelete").close();
el("confirmDelete").onclose=()=>{deleteTarget=null;};
el("doDelete").onclick=confirmRemoval;
el("exportCase").onclick=()=>{if(current)downloadFile(current.id+"-bang-v01.json",JSON.stringify(Dictionary.tables(schema,current.values),null,2),"application/json");};
el("guideBtn").onclick=()=>el("guide").showModal();
el("find").onsubmit=e=>{e.preventDefault();openCase(el("lookup").value.trim().toUpperCase());};
el("new").onclick=()=>openCase("NC-"+token(),true);
el("prev").onclick=()=>{if(tab>0){tab--;draw();el("editor").scrollTop=0;}};
el("next").onclick=()=>{if(tab<eligibleSections().length-1){tab++;draw();el("editor").scrollTop=0;}};
el("saveGit").onclick=el("saveBottom").onclick=save;
el("loadCloud").onclick=()=>{if(current)openCase(current.id);};
window.addEventListener("beforeunload",e=>{if(current?.dirty){e.preventDefault();e.returnValue="";}});
const cardData=[
['clipboard','Sàng lọc và tuyển ca'],['person','Thông tin khi nhập ICU'],['vial','Liều dùng và thời điểm'],['lens','Bệnh phẩm và kết quả'],['list','Rà soát trong giờ 48–72'],['pulse','Diễn biến và điểm SOFA'],['vial','Phối hợp điều trị'],['branch','Ghi nhận tại T24'],['pulse','Theo dõi trước phân nhóm'],['calendar','Theo dõi từng ngày'],['drop','Creatinin và AKI'],['pulse','Diễn tiến nhiễm khuẩn'],['people','Hai bác sĩ thẩm định'],['lens','Theo dõi sau phân nhóm'],['list','Ra viện và đối chiếu']
];
const glyphs={clipboard:'M8 5H5v16h14V5h-3 M9 3h6v4H9z M8 13l2 2 5-5',person:'M15 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M5 20v-2a7 6 0 0 1 14 0v2',vial:'M9 3h6v3H9z M10 6v3l-3 3v8h10v-8l-3-3V6 M8 14h8',lens:'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M15 15l6 6 M8 10h4 M10 8v4',list:'M8 5h12 M8 12h12 M8 19h12 M3 5h1 M3 12h1 M3 19h1',pulse:'M2 13h5l3-8 4 15 3-7h5',branch:'M6 4v7q0 2 3 2h7 M6 11v9 M13 9l4 4-4 4',calendar:'M4 6h16v15H4z M8 3v5 M16 3v5 M4 11h16 M8 16h3',drop:'M12 3Q4 12 5 16a7 7 0 0 0 14 0q1-4-7-13z',people:'M12 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M2 21v-3a7 5 0 0 1 14 0v3 M16 6a3 3 0 0 1 0 6 M18 15q4 1 4 5'};
const colors=[['#e4eefe','#265bc2'],['#dcf2eb','#23795d'],['#f0e9fa','#7653ab'],['#ffedde','#a86224']];
function searchable(v){return v.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d');}
function openSheet(i){
 if(!current){
  if(online && sections && !opening)openCase("NC-"+token(),true).then(ok=>{if(ok)openSheet(i);});
  return;
 }
 if(i && !eligible()){
  const s=sections[i];el('peekTitle').textContent='Phiếu '+s.id+' · '+s.title;
  const list=el('peekFields');list.replaceChildren();
  const fields=s.groups.filter(g=>!g.legacy).flatMap(g=>g.fields).filter(f=>!f.oldOnly&&f.label);
  for(const f of fields)list.append(element('li',f.label));
  el('peek').showModal();return;
 }
 tab=i;draw();
 if(!el('editor').open)el('editor').showModal();
 el('editor').scrollTop=0;
}
function renderCards(nav){
 nav.replaceChildren();let matches=0;
 const q=searchable(el('searchCards').value.trim());
 sections.forEach((s,i)=>{
  const [glyph,hint]=cardData[i];if(!searchable('Phiếu '+s.id+' '+s.title+' '+hint).includes(q))return;
  matches++;const card=element('button',null,'form-card');card.type='button';
  const top=element('span',null,'card-top'),icon=element('span',null,'iconbox');
  icon.style.setProperty('--tint',colors[i%4][0]);icon.style.setProperty('--accent',colors[i%4][1]);
  icon.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[glyph]+'"/></svg>';
  top.append(icon,element('small','Phiếu '+s.id+(i&&!eligible()?' · Xem trước':'')));card.append(top,element('strong',s.title),element('span',hint,'hint'));
  card.onclick=()=>openSheet(i);nav.append(card);
 });
 el('noHits').hidden=matches>0;
 el('editorLabel').textContent='Phiếu '+sections[tab].id+' · '+(current?.id||'Hồ sơ');
}
document.body.classList.toggle("with-codes",el("showCodes").checked);
el("showCodes").onchange=()=>document.body.classList.toggle("with-codes",el("showCodes").checked);
el("timeHelp").onclick=()=>el("guide").showModal();
el('manage').onclick=()=>{el('cases').showModal();if(online)listRecent();};
el("previousLocal").ontoggle=()=>{if(el("previousLocal").open)showOldCases();};
el('homeBtn').onclick=()=>{el('searchCards').value='';if(sections)renderCards(el('sections'));el('sections').scrollIntoView({behavior:'smooth',block:'start'});};
el('searchCards').oninput=()=>{if(sections)renderCards(el('sections'));};
el('start').onclick=()=>openSheet(0);
el('peekStart').onclick=()=>{el('peek').close();openSheet(0);};
el('new').onclick=async()=>{if(await openCase('NC-'+token(),true))openSheet(0);};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

async function connect(){
  el("reconnect").disabled=true;
  try{
    if(!sections){[schema,legacyFields]=await Promise.all([request("/crf.json"),request("/fields.json")]);sections=schema.sections;draw();}
    const cfg=await request("/api/config");if(cfg.repo!=="nhatlong12311/2027")throw Error("Chưa xác minh được kho nghiên cứu.");
    online=true;el("connect").hidden=el("reconnect").hidden=true;
    el("mode").textContent="Đã kết nối GitHub · "+cfg.repo;
    el("register").disabled=el("new").disabled=el("open").disabled=el("start").disabled=false;
    el("dest").textContent="Kho riêng tư · "+cfg.repo;
    el("how").textContent="Chọn Ca mới cho mỗi đợt nghiên cứu. Bấm Lưu lên GitHub sau khi nhập hoặc sửa, rồi chờ thông báo Đã lưu trên GitHub. Mở lại bằng mã NC hoặc Sổ sàng lọc.";
  }catch(e){
    el("mode").textContent=e.message;el("reconnect").hidden=false;
  }finally{el("reconnect").disabled=false;}
}
el("start").disabled=true;
el("reconnect").onclick=connect;
connect();

el("register").onclick=async()=>{
  const dlg=el("registry"), body=el("registerBody");
  dlg.showModal();body.textContent="Đang tải sổ sàng lọc…";
  try {
    const {ids}=await request("/api/register");
    const fields=sections[0].groups[0].fields.filter(f=>/^S\d\d$/.test(f.id));
    async function page(offset){
      try{
        body.textContent="Đang tải các dòng…";
        const selected=ids.slice(offset,offset+10);
        const records=await Promise.all(selected.map(async id=>(await request("/api/cases/"+id)).values));
        body.replaceChildren(element("p",ids.length+" đợt sàng lọc"+(ids.length?" · dòng "+(offset+1)+"–"+(offset+selected.length):"")));
        const scroll=element("div",null,"scrollTable"),table=element("table"),head=element("tr");
        head.append(element("th","Mở phiếu"));for(const f of fields)head.append(element("th",f.id+" · "+f.label));table.append(head);
        selected.forEach((id,i)=>{
          const tr=element("tr"),cell=element("td"),b=element("button",id);b.onclick=()=>{dlg.close();openCase(id);};cell.append(b);tr.append(cell);
          const vals=records[i]||{};for(const f of fields){const val=vals[f.id];tr.append(element("td",f.options?.[val]||val||"—"));}table.append(tr);
        });scroll.append(table);body.append(scroll);
        if(offset===0&&ids.length){
          const check=element("button","Đối chiếu mã trùng toàn sổ");
          check.onclick=async()=>{
            check.disabled=true;const seen=new Map(),issues=[];
            try{
              for(const id of ids){
                const r=(await request("/api/cases/"+id)).values;
                for(const [k,value] of [["S01",r?.S01],["S14",r?.S13==="1"&&r.S14]]){
                  if(!value||["NA","UNK"].includes(value))continue;
                  const key=k+"/"+(k==="S01"?String(Number(value)):value);
                  if(seen.has(key))issues.push(key+" · "+seen.get(key)+" và "+id);else seen.set(key,id);
                }
              }
              body.append(element("p",issues.length?"R01 · Mã trùng: "+issues.join(" | "):"Đã đối chiếu "+ids.length+" đợt. Không có mã trùng trong các mã đã nhập."));
            }catch(e){body.append(element("p","Chưa kiểm tra được toàn sổ. "+e.message));}
            finally{check.disabled=false;}
          };body.append(check);
        }
        for(const [caption,step] of [["Trang trước",-10],["Trang sau",10]]){
          const b=element("button",caption);b.disabled=offset+step<0||offset+step>=ids.length;b.onclick=()=>page(offset+step);body.append(b);
        }
      }catch(e){body.textContent=e.message;}
    }
    await page(0);
  }catch(e){body.textContent=e.message;}
};
