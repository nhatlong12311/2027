"use strict";
// Only these data are included in a blinded packet. Clinical narratives may be pasted by the coordinator after redaction.
const BlindReview=(()=>{
  function snapshot(v){
    const obj={};
    const put=(label,val)=>{if(val!=null && val!=="")obj[label]=val;};
    put("T24",v.D10);
    const profiles=(v.E?.length>=10?v.E.slice(2):v.I01||[]).map((r,i)=>[i,r.E20||"—",r.E09||"—",r.E05||"—",r.E17?r.E17+" "+(r.E17unit==="mgdl"?"mg/dL":"mmol/L"):"—",r.E08||"—"].join(" · "));
    if(profiles.length)put("Ngày · SOFA · vận mạch · hỗ trợ hô hấp · lactat · HATB",profiles.join("\n"));
    for(const [key,label] of [["I02","Sốc nhiễm khuẩn mới"],["I02at","Giờ sốc"],["I03","Mới thở máy xâm nhập"],["I03at","Giờ đặt ống"],["I04","SOFA tăng ≥2"],["I04day","Ngày SOFA tăng"],["I05","Dấu hiệu ổ nhiễm (mã)"]])put(label,v[key]);
    const pos=(v.I08||[]).filter(r=>r.taken).map(r=>[r.taken,r.result||"—",r.sign||"—"].join(" · "));
    if(pos.length)put("Bệnh phẩm MRSA · giờ lấy · giờ trả · biểu hiện phù hợp",pos.join("\n"));
    return obj;
  }
  function pageRuntime(packet) {
    const by=id=>document.getElementById(id), storeKey="icu-11b:"+packet.case+":"+packet.slot+":"+packet.packet;
    const say=s=>by("msg").textContent=s;
    by("head").textContent=packet.case+" · Phiếu riêng "+packet.slot;
    const context=by("context");
    for(const [k,v] of Object.entries(packet.evidence)){
      const h=document.createElement("dt"),b=document.createElement("dd");h.textContent=k;b.textContent=v;context.append(h,b);
    }
    let values={};
    try{values=JSON.parse(localStorage.getItem(storeKey)||"{}");}catch{say("Trình duyệt hạn chế lưu nháp. Dùng nút tải kết quả để giữ bản nhập.");}
    for(const f of packet.fields){
      const label=document.createElement("label");label.textContent=f.id+" · "+f.label;
      const input=document.createElement(f.options?"select":f.type==="text"?"textarea":"input");
      if(f.options){
        input.add(new Option("Chọn khi có thông tin",""));
        for(const [k,v] of Object.entries(f.options))input.add(new Option(k+" · "+v,k));
        if(!f.options["9"])input.add(new Option("9 · Không rõ","UNK"));
        input.add(new Option("8 · Không áp dụng","NA"));
      }else input.type=f.type;
      input.name=f.id; input.value=values[f.id]||"";
      input.oninput=()=>{values[f.id]=input.value;try{localStorage.setItem(storeKey,JSON.stringify(values));say("Đã lưu nháp trên thiết bị.");}catch{say("Chưa lưu được trên thiết bị. Tải kết quả để giữ bản nhập.");}};
      label.append(input);by("form").append(label);
    }
    by("export").onclick=()=>{
      if(!values.J01?.trim()||!values.J02||!values.J03||!values.J08){say("Điền mã bác sĩ, tình trạng biết nhóm và hai kết luận J03, J08 trước khi trả phiếu.");return;}
      const data={version:1,case:packet.case,slot:packet.slot,packet:packet.packet,values};
      const a=document.createElement("a"), url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
      a.href=url;a.download=packet.case+"-11B-"+packet.slot+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);say("Đã tạo tệp kết quả cho điều phối viên.");
    };
  }
  function html(packet){
    const safe=JSON.stringify(packet).replaceAll("<","\\u003c").replaceAll(">","\\u003e");
    return `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'"><title>Phiếu 11B · Thẩm định độc lập</title><style>body{max-width:770px;margin:2rem auto;padding:0 1rem;font:16px/1.5 system-ui;color:#182944}dt,label{font-weight:600}dd{margin:0 0 1rem;white-space:pre-wrap}label{display:block;margin:1rem 0}input,select,textarea,button{display:block;font:inherit;padding:.55rem;width:100%;box-sizing:border-box}button{background:#1951bf;color:white;border:0;border-radius:8px}</style><h1>Phiếu 11B · Thẩm định độc lập</h1><p id="head"></p><dl id="context"></dl><div id="form"></div><button id="export">Tải kết quả gửi điều phối viên</button><p role="status" id="msg"></p><script>(${pageRuntime.toString()})(${safe})<\/script></html>`;
  }
  return {snapshot,html};
})();
