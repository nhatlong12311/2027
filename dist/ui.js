"use strict";
const el = id => document.getElementById(id);
const local = document.documentElement.dataset.server === "true";
const sessionParam = new URLSearchParams(location.hash.slice(1)).get("session");
if(local && sessionParam) {
  sessionStorage.setItem("icu-access", sessionParam);
  history.replaceState(null, "", location.pathname + location.search);
}
const token = () => [...crypto.getRandomValues(new Uint8Array(6))].map(x => x.toString(16).padStart(2,"0")).join("").toUpperCase();
const writer = token();
const caseFormat = /^NC-[A-F0-9]{12}$/;
let schema, legacyFields;
let scope, sections, current, tab = 0, timer, inFlight, opening = false, blocked = false;
const prefix = () => "icu-form-v1:" + scope + ":";
const draftKey = id => prefix() + "draft:" + id + ":" + writer;
const localKey = id => prefix() + "case:" + id;
const copy = x => JSON.parse(JSON.stringify(x));
function sameValues(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
  return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&sameValues(a[k],b[k]));
}
function showStatus(msg, bad=false) { el("status").textContent=msg; el("status").dataset.error=String(bad); }
function announce(text) { el("alert").textContent=text; }
async function request(path, options) {
  const headers = new Headers(options?.headers);
  const session = local && sessionStorage.getItem("icu-access");
  if (session && path.startsWith("/api/")) headers.set("X-ICU-Session",session);
  const r=await fetch(path,{cache:"no-store",...options,headers});
  const res=await r.json();
  if(!r.ok) throw Object.assign(new Error(res.error || "Lỗi kết nối"),{status:r.status});
  return res;
}
function drafts(id) {
  const start=prefix()+"draft:"+id+":";
  return Object.keys(localStorage).filter(k=>k.startsWith(start)).map(key=>({key,record:JSON.parse(localStorage.getItem(key))}))
    .sort((a,b)=>b.record.at-a.record.at);
}
function persist() {
  current.at=Date.now();
  try { localStorage.setItem(draftKey(current.id), JSON.stringify(current)); return true; }
  catch { announce("Trình duyệt chưa lưu được bản nháp. Tải bản nháp trước khi đóng trang."); el("controls").hidden=false; return false; }
}
function listRecent() {
  const root=el("recent"); root.replaceChildren();
  for(const id of JSON.parse(localStorage.getItem(prefix()+"recent")||"[]").slice(0,5)){
    const b=document.createElement("button"); b.textContent=id; b.onclick=()=>openCase(id); root.append(b);
  }
}
function remember(id) {
  const key=prefix()+"recent", old=JSON.parse(localStorage.getItem(key)||"[]");
  localStorage.setItem(key,JSON.stringify([id,...old.filter(x=>x!==id)].slice(0,20)));
  listRecent();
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
function fieldControl(f,obj,readonly=false){
  const wrap=element("div",null,"field"), label=element("label",f.id+" · "+f.label);
  wrap.append(label);
  if(f.name)wrap.append(element("small",f.name+(f.required?" · bắt buộc khi áp dụng":""),"fieldHint"));
  if(f.condition)wrap.append(element("small",f.condition,"fieldHint"));
  if(f.help){
    const hint=element("small",f.help,"fieldHint");wrap.append(hint);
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
    Object.entries(f.options||{}).forEach(([k,v])=>input.add(new Option(k+" · "+v,k)));
    if(!Object.values(f.options||{}).some(x=>/không rõ|chưa xác định|không ghi$/.test(x)))input.add(new Option(Object.hasOwn(f.options,"9")?"UNK · Thiếu thông tin":"9 · Thiếu thông tin","UNK"));
    if(!Object.values(f.options||{}).some(x=>/không áp dụng/.test(x)))input.add(new Option(Object.hasOwn(f.options,"8")?"NA · Không áp dụng":"8 · Không áp dụng","NA"));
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
    [["","Giá trị quan sát"],["UNK","UNK · Thiếu thông tin"],["NA","NA · Không áp dụng"]].forEach(([k,v])=>state.add(new Option(v,k)));
    state.value=missing?obj[f.id]:"";state.disabled=!current;
    state.onchange=()=>{input.value="";input.disabled=Boolean(state.value);change(state.value);};wrap.append(state);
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
    const add=element("button","Thêm dòng · "+g.key);
    add.disabled=!current||rows.length>=g.maxRows;add.onclick=()=>{(vals[g.key]??=[]).push({});recompute();recordChange();draw();};box.append(add);
  }
}
function downloadFile(name,text,type){
  const url=URL.createObjectURL(new Blob([text],{type})),a=element("a");
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
function reviewTools(parent){
  const v=current.values;
  parent.append(element("p","Điều phối viên rà soát bằng chứng trước khi tải hai phiếu HTML độc lập. Mỗi bác sĩ tự mở tệp của mình và trả về tệp JSON. Bản nháp thẩm định được giữ trên thiết bị của bác sĩ."));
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
  const active=eligibleSections();if(tab>=active.length)tab=0;
  for(const [i,s] of active.entries()){
    const b=element("button","Phiếu "+s.id+" · "+s.title);b.setAttribute("aria-current",String(tab===i));b.onclick=()=>{tab=i;draw();};nav.append(b);
  }
  const s=active[tab];panel.append(element("h2","Phiếu "+s.id+" · "+s.title));
  if(s.lead)panel.append(element("p",s.lead,"lead"));
  if(s.id==="11B"&&current)reviewTools(panel);
  if(s.id==="11A"&&current){
    const b=element("button","Mở 10 mốc lâm sàng ở Phiếu 5");
    b.onclick=()=>{tab=active.findIndex(x=>x.id==="5");draw();};panel.append(b);
  }
  for(const g of s.groups)renderGroup(g,panel);
  if(s.id==="0"&&current){
    const assessment=element("details");
    assessment.append(element("summary","Ghi lần rà soát trong giờ 48–72 và xác định T0"));
    const screenSection=sections.find(item=>item.id==="4");
    for(const g of screenSection.groups)renderGroup(g,assessment);
    if(!eligible())assessment.open=true;
    panel.append(assessment);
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
  el("sectionCount").textContent=touched+" / "+active.length;el("sectionBar").max=active.length;el("sectionBar").value=touched;
  el("timeDue").textContent=v.D10?v.D10.replace("T"," "):"Chờ T0";
}
function recordChange(){
  updateSummary();
  current.dirty=true;
  const saved=persist();
  if(blocked) return;
  showStatus(saved?"Đã giữ bản nháp · đang chờ lưu":"Đang chờ lưu");
  clearTimeout(timer);timer=setTimeout(sync,1400);
}
function sync(){
  if(!current?.dirty||blocked||inFlight||opening) return inFlight;
  const issues=Dictionary.errors(schema,current.values);
  if(issues.length){showStatus("Bản nháp · cần sửa trước khi lưu",true);announce(issues.join(" "));return;}
  const sent=copy(current);
  showStatus(local?"Đang lưu lên GitHub…":"Đang lưu trên trình duyệt…");
  inFlight=(async()=>{
    try {
      let sha=null;
      if(local) {
        const r=await request("/api/cases/"+sent.id,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sha:sent.sha,values:sent.values})});
        if(!/^[0-9a-f]{40}$/.test(r.sha)) throw Error("Chưa xác minh được phiên bản trên GitHub.");
        sha=r.sha;
      } else localStorage.setItem(localKey(sent.id),JSON.stringify(sent.values));
      current.sha=sha;
      current.dirty=!sameValues(current.values,sent.values);
      if(current.dirty) persist();
      else{
        for(const d of drafts(sent.id)){
          if(sameValues(d.record.values,sent.values)) localStorage.removeItem(d.key);
        }
      }
      showStatus(current.dirty?"Đang chờ lưu thay đổi mới":local?"Đã lưu trên GitHub":"Đã lưu bản thử trên trình duyệt");
      el("controls").hidden=true;announce("");
    } catch(e) {
      blocked=true;showStatus("Chưa đồng bộ",true);el("controls").hidden=false;announce(e.message);
    } finally {
      inFlight=null;
      if(current?.dirty&&!blocked&&!opening){clearTimeout(timer);timer=setTimeout(sync,1000);}
    }
  })();
  // The demo storage path is synchronous inside the async operation.
  const task=inFlight; Promise.resolve(task).then(()=>{if(inFlight===task)inFlight=null;});
  return task;
}
async function openCase(id, fresh=false, skipDraft=false) {
  if(opening||!caseFormat.test(id)){if(!caseFormat.test(id))announce("Nhập mã NC- và 12 ký tự đúng như trên phiếu.");return;}
  if(current?.dirty&&!persist()) return;
  el("panel").inert=true; clearTimeout(timer);
  if(current?.dirty && !blocked && !skipDraft) {
    if(inFlight) await inFlight;
    if(current.dirty && !blocked) await sync();
  }
  if(opening){return;}
  opening=true;
  let opened=false;
  try {
    if(inFlight) await inFlight;
    const pending=skipDraft?null:drafts(id)[0]?.record;
    let remote;
    if(local) remote=await request("/api/cases/"+id);
    else {const s=localStorage.getItem(localKey(id));remote={exists:s!==null,values:s===null?{}:JSON.parse(s),sha:null};}
    if(fresh && (remote.exists||pending))throw Error("Mã đã tồn tại. Chọn Ca mới để tạo mã khác.");
    if(!fresh && !remote.exists&&!pending)throw Error("Chưa tìm thấy ca theo mã này.");
    blocked=!!(pending && pending.sha!==(remote.sha||null) && !sameValues(pending.values,remote.values));
    current=pending?copy(pending):{id,sha:remote.sha||null,values:remote.values||{},dirty:false};
    if(pending && remote.exists && sameValues(pending.values,remote.values)){
      current.sha=remote.sha;current.dirty=false;blocked=false;
    }
    if(skipDraft){for(const d of drafts(id))localStorage.removeItem(d.key);}
    remember(id);tab=0;recompute();draw();el("lookup").value=id;el("controls").hidden=!blocked;
    showStatus(blocked?"Có bản cập nhật khác":current.dirty?"Đã khôi phục bản nháp":fresh?"Sẵn sàng nhập":local?"Đã mở bản GitHub":"Đã mở bản thử",blocked);
    announce(blocked?"Bản trên GitHub đã thay đổi. Tải bản nháp trước khi đối chiếu với bản trên GitHub.":"");
    opened=true;
  } catch(e){announce(e.message);}
  finally{opening=false;el("panel").inert=false;if(current?.dirty&&!blocked)timer=setTimeout(sync,1200);}
  return opened;
}
el("exportCase").onclick=()=>{if(current)downloadFile(current.id+"-bang-v01.json",JSON.stringify(Dictionary.tables(schema,current.values),null,2),"application/json");};
el("guideBtn").onclick=()=>el("guide").showModal();
el("find").onsubmit=e=>{e.preventDefault();openCase(el("lookup").value.trim().toUpperCase());};
el("new").onclick=()=>openCase("NC-"+token(),true);
el("prev").onclick=()=>{if(tab>0){tab--;draw();}};
el("next").onclick=()=>{if(tab<eligibleSections().length-1){tab++;draw();}};
el("retry").onclick=()=>{if(!current)return;blocked=false;sync();};
el("downloadDraft").onclick=()=>{
  if(!current)return;const a=document.createElement("a");
  const url=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:"application/json"}));
  a.href=url;a.download=current.id+"-nhap.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
el("loadCloud").onclick=()=>{
  if(current && confirm("Mở lại bản đã lưu và bỏ bản nháp hiện tại? Bạn có thể tải bản nháp trước khi tiếp tục.")) openCase(current.id,false,true);
};
window.addEventListener("beforeunload",e=>{if(current?.dirty){e.preventDefault();e.returnValue="";}});
(async()=>{
  try{
    const cfg=local?await request("/api/config"):null;
    [schema,legacyFields]=await Promise.all([request("/crf.json"),request("/fields.json")]);sections=schema.sections;scope=local?cfg.repo.toLowerCase():"demo";
    el("mode").textContent=local?"Tự lưu vào GitHub · "+cfg.repo:"Bản thử trên trình duyệt · Chỉ nhập dữ liệu giả lập";
    el("dest").textContent=local?"Dùng mã nghiên cứu. Khi bạn ngừng nhập, thay đổi được ghi vào repo riêng tư.":"Bản thử lưu trên thiết bị này. Mở biểu mẫu trong repo để ghi ca vào GitHub.";
    el("how").textContent=local?"Giữ ứng dụng đang chạy. Sau mỗi thay đổi, chờ trạng thái Đã lưu trên GitHub trước khi đóng.":"Phiên bản thử lưu trên trình duyệt của thiết bị này. Dữ liệu thử và dữ liệu nghiên cứu được lưu riêng.";
    el("launch").hidden=local;
    if(local)document.querySelectorAll(".local-tip").forEach(n=>n.hidden=true);
    el("loadCloud").hidden=!local;
    el("register").disabled=el("new").disabled=el("open").disabled=false;listRecent();draw();
    const prior=JSON.parse(localStorage.getItem(prefix()+"recent")||"[]")[0];
    if(prior){const ok=await openCase(prior);if(!ok) await openCase("NC-"+token(),true);}
    else await openCase("NC-"+token(),true);
  }catch(e){showStatus("Chưa mở được biểu mẫu",true);announce(e.message);}
})();
el("register").onclick=async()=>{
  const dlg=el("registry"), body=el("registerBody");
  dlg.showModal();body.textContent="Đang tải sổ sàng lọc…";
  try {
    if(current?.dirty && !blocked)await sync();
    const ids=local?(await request("/api/register")).ids:
      Object.keys(localStorage).filter(k=>k.startsWith(prefix()+"case:")).map(k=>k.slice((prefix()+"case:").length));
    if(current?.dirty&&!ids.includes(current.id))ids.push(current.id);
    const fields=sections[0].groups[0].fields.filter(f=>/^S\d\d$/.test(f.id));
    async function page(offset){
      try{
        body.textContent="Đang tải các dòng…";
        const selected=ids.slice(offset,offset+10);
        const records=await Promise.all(selected.map(async id=>id===current?.id?current.values:local?(await request("/api/cases/"+id)).values:JSON.parse(localStorage.getItem(localKey(id)))));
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
                const r=id===current?.id?current.values:local?(await request("/api/cases/"+id)).values:JSON.parse(localStorage.getItem(localKey(id)));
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
