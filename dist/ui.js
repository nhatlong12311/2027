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
let scope, sections, current, tab = 0, timer, inFlight, opening = false, blocked = false;
const prefix = () => "icu-form-v1:" + scope + ":";
const draftKey = id => prefix() + "draft:" + id + ":" + writer;
const localKey = id => prefix() + "case:" + id;
const copy = x => JSON.parse(JSON.stringify(x));
const sameValues = (a,b) => !!a && !!b && Object.keys(a).length===Object.keys(b).length && Object.keys(a).every(k=>a[k]===b[k]);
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
function draw() {
  const panel=el("panel"), nav=el("sections"); panel.replaceChildren(); nav.replaceChildren();
  el("caseID").textContent=current?.id||"Chưa mở ca";
  for(const [i,s] of sections.entries()){
    const b=document.createElement("button"); b.textContent=s.title; b.setAttribute("aria-current",String(tab===i));
    b.onclick=()=>{tab=i;draw()}; nav.append(b);
  }
  const s=sections[tab], title=document.createElement("h2"), lead=document.createElement("p"), grid=document.createElement("div");
  title.textContent=s.title; lead.className="lead"; lead.textContent=s.lead; grid.className="grid";
  panel.append(title,lead,grid);
  for(const [key,label,type] of s.fields){
    const wrap=document.createElement("label"); wrap.textContent=label;
    const input=document.createElement(Array.isArray(type)?"select":type==="long"?"textarea":"input");
    if(Array.isArray(type)){
      input.add(new Option("Chọn khi có thông tin","")); type.forEach(v=>input.add(new Option(v,v)));
    } else if(type==="number"){input.type="number";input.step="any";input.min="0";}
    else if(type==="long"){wrap.className="wide";}
    input.name=key; input.autocomplete="off"; input.disabled=!current; input.value=current?.values[key]||"";
    input.addEventListener("input",()=>{current.values[key]=input.value; recordChange(); if(tab===1||tab===2) metric();});
    wrap.append(input); grid.append(wrap);
  }
  if(tab===1||tab===2) {const m=document.createElement("p");m.className="metric";m.id="landmark";panel.append(m);metric();}
  updateSummary();
  el("prev").disabled=tab===0; el("next").disabled=tab===sections.length-1;
}
function metric(){
  const values=current?.values||{}, t=values.t0;
  const good=t!==undefined && t!=="" && Number.isFinite(Number(t)) && Number(t)>=48 && Number(t)<=72 &&
    ["micro","site_criteria","clinical","other"].every(k=>values[k]==="Đạt");
  el("landmark").textContent=good?"T24 dự kiến ở giờ "+(+t+24)+" từ liều đầu.":t?"Kiểm tra T0 trong giờ 48–72 và đủ cả bốn tiêu chí.":"T24 sẽ hiện khi đã xác nhận T0.";
}
function updateSummary() {
  const values=current?.values||{};
  const touched=sections.filter(section=>section.fields.some(([key])=>Boolean(values[key]))).length;
  el("sectionCount").textContent=touched+" / "+sections.length;
  el("sectionBar").value=touched;
  el("sectionBar").max=sections.length;
  const t=Number(values.t0);
  const valid=t>=48 && t<=72 && ["micro","site_criteria","clinical","other"].every(k=>values[k]==="Đạt");
  el("timeDue").textContent=valid?"H"+(t+24):"Chờ T0";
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
    remember(id);tab=0;draw();el("lookup").value=id;el("controls").hidden=!blocked;
    showStatus(blocked?"Có bản cập nhật khác":current.dirty?"Đã khôi phục bản nháp":fresh?"Sẵn sàng nhập":local?"Đã mở bản GitHub":"Đã mở bản thử",blocked);
    announce(blocked?"Bản trên GitHub đã thay đổi. Tải bản nháp trước khi đối chiếu với bản trên GitHub.":"");
    opened=true;
  } catch(e){announce(e.message);}
  finally{opening=false;el("panel").inert=false;if(current?.dirty&&!blocked)timer=setTimeout(sync,1200);}
  return opened;
}
el("guideBtn").onclick=()=>el("guide").showModal();
el("find").onsubmit=e=>{e.preventDefault();openCase(el("lookup").value.trim().toUpperCase());};
el("new").onclick=()=>openCase("NC-"+token(),true);
el("prev").onclick=()=>{if(tab>0){tab--;draw();}};
el("next").onclick=()=>{if(tab<sections.length-1){tab++;draw();}};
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
    sections=await request("/fields.json");scope=local?cfg.repo.toLowerCase():"demo";
    el("mode").textContent=local?"Tự lưu vào GitHub · "+cfg.repo:"Bản thử trên trình duyệt · Chỉ nhập dữ liệu giả lập";
    el("dest").textContent=local?"Dùng mã nghiên cứu. Khi bạn ngừng nhập, thay đổi được ghi vào repo riêng tư.":"Bản thử lưu trên thiết bị này. Mở biểu mẫu trong repo để ghi ca vào GitHub.";
    el("how").textContent=local?"Giữ ứng dụng đang chạy. Sau mỗi thay đổi, chờ trạng thái Đã lưu trên GitHub trước khi đóng.":"Phiên bản thử lưu trên trình duyệt của thiết bị này. Dữ liệu thử và dữ liệu nghiên cứu được lưu riêng.";
    el("launch").hidden=local;
    if(local)document.querySelectorAll(".local-tip").forEach(n=>n.hidden=true);
    el("loadCloud").hidden=!local;
    el("new").disabled=el("open").disabled=false;listRecent();draw();
    const prior=JSON.parse(localStorage.getItem(prefix()+"recent")||"[]")[0];
    if(prior){const ok=await openCase(prior);if(!ok) await openCase("NC-"+token(),true);}
    else await openCase("NC-"+token(),true);
  }catch(e){showStatus("Chưa mở được biểu mẫu",true);announce(e.message);}
})();
