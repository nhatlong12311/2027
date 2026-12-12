import {simulateRows} from './stop-analysis.js';
import {escapeHtml as esc,toCsv,makeZip,download} from './reports.js';

const f=(v,d=1)=>Number.isFinite(v)?v.toLocaleString('vi-VN',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const range=(x,d=1)=>x?x.map(n=>f(n,d)).join(' đến '):'—';
const pct=x=>x==null?'—':f(x*100)+'%';
const ci=x=>x?' ['+range(x)+']':'';
const rate=(n,d)=>d?`${n}/${d} · ${pct(n/d)}`:'—';
const delta=v=>v?.rd==null?'—':f(v.rd)+ci(v.ci);
const names={h2:'H2 · Tử vong hoặc xin về hấp hối',h2Received:'H2 · Thực nhận',h3:'H3 · Biến chứng gộp',h3Received:'H3 · Thực nhận',
 severe:'Diễn tiến nặng ≤ 7 ngày',mrsa:'MRSA mới ≤ 30 ngày',h4:'H4 · AKI mới ≤ 14 ngày',missingDeath:'H2 · Thiếu bất lợi',transfer:'H2 · Tính chuyển viện nặng',strict:'H2 · Chỉ tử vong',missingInfection:'H3 · Thiếu bất lợi'};
const labels={delta:'Thay đổi SOFA',sofa:'SOFA tại T0',pressor:'Vận mạch',ventilation:'Thở máy xâm nhập',cr:'Creatinin (µmol/L)',pip:'Piperacillin/tazobactam',lung:'Ổ phổi',
 age:'Tuổi',ckd:'Bệnh thận mạn',lactate:'Lactat (mmol/L)',toT0:'Liều đầu đến T0 (giờ)',review:'Dược sĩ rà soát',proposal:'Có đề xuất',accepted:'Chấp nhận toàn bộ đề xuất'};
const main=['h2','h2Received','h3','h3Received','h4'];
const table=(header,body)=>`<div class="table-wrap"><table><thead><tr>${header.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${body.map(row=>`<tr>${row.map((v,i)=>i?`<td>${v}</td>`:`<th scope="row">${v}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
function comparisons(z,keys){
 return table(['Kết cục','Ngừng sớm','Tiếp tục','Hiệu thô [KTC 95%]','Hiệu có trọng số [KTC 95%]'],
   keys.map(k=>{
    const r=z.results[k];
    return [names[k],...r.counts.map((x,i)=>`${pct(r.raw.rates[i])} <small>(${x.events}/${x.n})</small><span class="subtext">Có trọng số ${pct(r.weighted?.rates[i])} · n = ${r.weighted?r.eligible[i].n:'—'}</span>`),delta(r.raw),delta(r.weighted)];
   }));
}
function forest(z){
 const keys=main.filter(k=>z.results[k].weighted?.ci);
 if(!keys.length)return '';
 const max=Math.ceil(Math.max(10,...keys.flatMap(k=>z.results[k].weighted.ci.map(Math.abs)))/5)*5;
 const pos=x=>50+50*x/max;
 return `<figure class="es-plot"><figcaption>Hiệu nguy cơ có trọng số và khoảng tin cậy 95% (điểm %)</figcaption>
 ${keys.map(k=>{
   const v=z.results[k].weighted,[lo,hi]=v.ci;
   const m=k.startsWith('h2')?10:k.startsWith('h3')?z.plan.margin:null;
   return `<div class="es-row"><span>${names[k]}</span><div class="es-scale" aria-hidden="true"><b style="left:${pos(lo)}%;width:${pos(hi)-pos(lo)}%"></b><i style="left:${pos(v.rd)}%"></i>${m!=null?`<u style="left:${pos(m)}%"></u>`:''}</div><strong>${delta(v)}</strong></div>`;
 }).join('')}
 <div class="es-row es-axis"><span></span><div><span>−${max}</span><span>0</span><span>+${max}</span></div></div>
 <p class="table-note">Chấm xanh là ước lượng. Vạch giữa là 0. Nét đứt màu nâu là biên của từng kết cục khi đã có biên.</p></figure>`;
}
function baseline(z){
 const d=z.diagnostics;
 return `<section class="card"><h2>Cân bằng đặc điểm nền</h2>
 <p>Đủ bảy hiệp biến theo nhóm ngừng sớm / tiếp tục · ${d.complete.join(' / ')}. Chưa rõ thời điểm rời chiến lược ở ${d.unknownTreatment} ca.</p>
 ${d.ess?`<p>Cỡ mẫu hiệu dụng (ESS) · <b>${d.ess.map(x=>f(x)).join(' / ')}</b>. Khoảng điểm xu hướng · ${d.ranges.map(v=>range(v,3)).join(' / ')}.</p>`:''}
 ${table(['Biến nền','Ngừng sớm (n)','Tiếp tục (n)','SMD trước','SMD sau'],z.baseline.map(x=>{
   const binary=['ckd','pressor','ventilation','pip','lung'].includes(x.key);
   return [labels[x.key],...x.raw.map(s=>s.n?(binary?pct(s.mean):f(s.mean))+` (${s.n})`:'—'),f(x.before,3),f(x.after,3)];
 }))}
 <p class="table-note">Trung bình hoặc tỷ lệ trong số ca có dữ kiện. Chênh lệch chuẩn hóa (SMD) trên cùng tập đủ hiệp biến, dùng độ lệch chuẩn gộp trước hiệu chỉnh. Xem lại các biến còn mất cân bằng sau hiệu chỉnh.</p></section>`;
}
function gates(z){
 const g=z.sequence,d=z.diagnostics,c=z.clean;
 const check=(k,open)=>!open?'Chỉ ước lượng':g[k]?'Đạt tiêu chí số học':'Chưa đạt tiêu chí';
 const valid=k=>z.results[k].weighted?.ci;
 const both=k=>valid(k)&&valid(k+'Received');
 return `<section class="card"><h2>Thứ tự đối chiếu theo kế hoạch phân tích</h2>
 <p>${z.plan.ref?'Mã kế hoạch do người nhập khai báo · '+esc(z.plan.ref):'Chưa ghi mã kế hoạch đã ký. Chỉ xem ước lượng.'} Biên H3 · ${z.plan.margin!=null?f(z.plan.margin)+' điểm %':'chưa chốt'}.</p>
 ${d.reason?`<p class="es-warning">${d.reason}</p>`:''}
 ${table(['Bước','Điều kiện đối chiếu','Trạng thái'],[
   ['1 · H1','Giảm thời gian, p hai phía < 0,05 và cận trên < 0',check('primary',z.plan.ref&&c.primary&&z.h1.ci)],
   ['1 · H2','Cả hai cận trên < +10 điểm %',check('safety',z.plan.ref&&c.primary&&both('h2'))],
   ['2 · H3',z.plan.margin?'Cả hai cận trên < +'+f(z.plan.margin,2)+' điểm %':'Cần biên đã ký',check('infection',g.open3&&c.secondary&&z.plan.margin&&both('h3'))],
   ['3 · H4','Cận trên của hiệu nguy cơ < 0',check('renal',g.open4&&c.renal&&valid('h4'))]])}
 <p class="table-note">H1 và H2 cùng đạt mới xét H3. H3 đạt mới xét H4. Còn cảnh báo, thiếu dữ liệu cần thiết hoặc chưa xác định được khoảng tin cậy thì dừng đối chiếu ở bước tương ứng. Phần mềm không xác minh chữ ký hay tự kết luận an toàn.</p></section>`;
}
function report(z){
 const {source,flow:t,h1,diagnostics:d,results:r}=z;
 const summary=h1.groups.map(x=>x.n?`${f(x.q[1])} [${f(x.q[0])} – ${f(x.q[2])}] · n = ${x.n}`:'—');
 const renal=r.h4.counts,counts=k=>renal.map(x=>x[k]).join(' / ');
 return `<div class="es-report" id="stop-report">
 <div class="es-note">${source==='simulation'?'GIẢ LẬP · 300 ca tạo riêng để thử phép tính. Biên H3 minh họa là 10 điểm %. Các ca này không lưu vào sổ.':source==='demo'?'MINH HỌA · Tính từ sổ giả lập đang mở.':'BẢN ĐỐI CHIẾU · Tính trên dữ liệu đã khóa. Cần thẩm định trước khi báo cáo.'}</div>
 <section class="card"><h2>Từ sàng lọc đến phân tích</h2>
 <div class="es-flow">${[['Sàng lọc',t.screened],['Vào đoàn hệ',t.enrolled],['Đủ mốc T24',t.classified],['Ngừng sớm',t.early],['Tiếp tục',t.continued]].map(([k,n])=>`<div><span>${k}</span><strong>${n}</strong></div>`).join('')}</div>
 <p>${t.enrolled-t.classified} ca trong đoàn hệ chưa vào tập T24. Có ${t.flagged} đợt cần đối chiếu trong sổ, ${d.checked} ca cần rà soát trong tập phân tích.</p>
 <p>${d.service.map(x=>labels[x.key]+' · '+rate(x.yes,x.n)).join(' &nbsp; | &nbsp; ')}</p></section>
 <section class="card"><h2>H1 · Thời gian dùng vancomycin</h2>
 ${table(['Ngừng sớm (giờ)','Tiếp tục (giờ)','Hodges–Lehmann [KTC 95%]','p hai phía'],[[...summary,h1.shift==null?'—':f(h1.shift)+ci(h1.ci),h1.p!=null&&h1.p<.001?'&lt; 0,001':f(h1.p,3)]])}
 <p class="table-note">Trung vị [Q1 – Q3] tính từ đầu liều đầu đến đầu liều cuối đã xác minh. Hodges–Lehmann là trung vị các chênh lệch theo cặp. Mann–Whitney hai phía xấp xỉ chuẩn, hiệu chỉnh đồng hạng và liên tục. Chỉ tính p và KTC theo hạng khi mỗi nhóm có ít nhất 10 ca và số liệu có biến thiên. H1 gắn với định nghĩa phân nhóm.</p></section>
 <section class="card"><h2>H2–H4 · Hiệu nguy cơ</h2><p>Ngừng sớm trừ tiếp tục, tính theo điểm phần trăm. Giá trị âm tương ứng nguy cơ ước tính thấp hơn ở nhóm ngừng sớm.</p>
 ${comparisons(z,main)}
 <p class="table-note">H2 theo dõi 28 ngày. H3 gộp diễn tiến nặng trong 7 ngày và MRSA mới trong 30 ngày. Tỷ lệ thô kèm số biến cố / số ca. Với dòng thực nhận và H4, ước lượng theo thời gian có xét kiểm duyệt nên có thể khác tỷ số đếm. Dấu — là chưa ước lượng được.</p>
 ${forest(z)}
 <p>Kiểm duyệt khi rời chiến lược, theo thứ tự ngừng sớm / tiếp tục · H2 ${r.h2Received.counts.map(x=>x.censored).join(' / ')}, H3 ${r.h3Received.counts.map(x=>x.censored).join(' / ')}.</p>
 <p>Tập nguy cơ AKI · ${d.risk.join(' / ')}. Còn ${d.riskUnknown} ca chưa xác định. Tử vong hoặc xin về hấp hối · ${counts('deaths')}. Ra viện còn sống · ${counts('discharges')}. Chuyển viện · ${counts('censored')}. Trung vị số lần đo creatinin · ${d.crCount.map(x=>f(x.q[1])).join(' / ')}.</p></section>
 ${gates(z)}
 <section class="card"><h2>Thành phần H3 và phân tích độ nhạy</h2>
 ${comparisons(z,Object.keys(names).filter(k=>!main.includes(k)))}
 <p class="table-note">Kịch bản thiếu bất lợi tính ca chưa rõ là có biến cố ở nhóm ngừng sớm và không có biến cố ở nhóm tiếp tục. Kịch bản chuyển viện nặng tính K07 = 4 trong 28 ngày là biến cố. Kịch bản chỉ tử vong giữ ca xin về hấp hối trong mẫu số và loại khỏi số biến cố.</p></section>
 ${baseline(z)}
 <section class="card"><h2>Độ chính xác và giới hạn</h2>
 <p>Hồi quy logistic với thay đổi SOFA, SOFA tại T0, vận mạch, thở máy xâm nhập, creatinin, piperacillin/tazobactam và ổ phổi. Trọng số chồng lấp lần lượt là 1 − e và e. Khớp mô hình trên tập đủ bảy hiệp biến. Tính nguy cơ trên các ca có đủ dữ kiện của mỗi kết cục.</p>
 <p>Quy ước dự thảo cần xác nhận trong SAP. Phân tích thực nhận dùng 1 − Kaplan–Meier, kiểm duyệt khi khởi lại thuốc kháng MRSA hoặc khi ngừng muộn trong 48 giờ sau T24. Với AKI, Aalen–Johansen tính đến tử vong và ra viện còn sống như biến cố cạnh tranh, kiểm duyệt khi chuyển viện.</p>
 ${z.draws?`<p>KTC 95% lấy từ phân vị 2,5% và 97,5%. Bootstrap phân tầng theo nhóm, khớp lại mô hình mỗi lần nếu có hiệu chỉnh. Hạt giống ${z.seed}. Số lần hợp lệ trên ${z.draws} lần lấy mẫu</p>
 ${table(['Kết cục','Thô','Có trọng số','ESS ngừng sớm / tiếp tục'],main.map(k=>[names[k],r[k].raw.valid||'—',r[k].weighted?.valid||'—',r[k].weighted?.ess.map(n=>f(n)).join(' / ')||'—']))}`:''}
 <p class="table-note">H2–H4 cần ít nhất 30 ca mỗi nhóm ở từng tập để hiệu chỉnh. Không hiển thị KTC bootstrap nếu một nhóm thiếu biến thiên biến cố hoặc dưới 95% lần lặp hợp lệ. Đây là đoàn hệ quan sát. Nhiễu do chỉ định, kiểm duyệt liên quan tiên lượng và khác biệt tần suất đo creatinin có thể làm lệch ước lượng.</p></section></div>`;
}
export function stopResults(state,heading,locked){
 const canRun=state.demo||locked,z=canRun?state.stopResult:null;
 const actions=`<button class="btn" data-nav="early-stop">← Sổ sàng lọc</button>${z?'<button class="btn primary" data-action="stop-report">Tải báo cáo (.zip)</button>':''}`;
 const head=heading('Phân tích ngừng sớm','Nghiên cứu 03 · Đoàn hệ tiến cứu tại ICU',actions);
 if(!canRun)return head+`<section class="card"><h2>Chưa khóa dữ liệu</h2><p>Trong lúc tuyển, sổ chỉ hiển thị tiến độ và mức độ đầy đủ. Ghi kế hoạch đã ký và biên H3 trong Thiết lập. Khóa dữ liệu áp dụng đồng thời cho cả ba nghiên cứu.</p><button class="btn" data-nav="settings">Mở thiết lập</button></section>`;
 return head+`<div class="button-row es-controls"><button class="btn" data-action="stop-run" ${state.stopBusy?'disabled':''}>Phân tích sổ đã lưu</button>
 ${state.demo?`<button class="btn" data-action="stop-sim" ${state.stopBusy?'disabled':''}>Thử với 300 ca giả lập</button>`:''}</div>`+
 (state.stopBusy?'<div class="card loading-inline" role="status"><span class="spinner"></span>Đang phân tích và kiểm tra độ chính xác…</div>':
 state.stopError?`<div role="alert" class="card">${esc(state.stopError)}</div>`:z?report(z):
 `<section class="card"><h2>Đối chiếu bốn kết cục</h2><p>Chọn Phân tích sổ đã lưu để xem thời gian điều trị, tử vong, biến chứng nhiễm khuẩn và tổn thương thận cấp (AKI). Dữ liệu được xử lý trên thiết bị này.</p>${state.demo?'<p>Sổ minh họa chỉ có vài ca để thử nhập phiếu. Chọn 300 ca giả lập để xem đủ bảng, biểu đồ và phân tích độ nhạy.</p>':''}</section>`);
}
export function reportFiles(z){
 const rows=Object.entries(z.results).flatMap(([key,r])=>['raw','weighted'].map(method=>{
   const v=r[method],g=method==='raw'?r.counts:r.eligible;
   return {source:z.source,key,method,early_n:g[0].n,continued_n:g[1].n,early_risk:v?.rates[0],continued_risk:v?.rates[1],rd_pp:v?.rd,lower_pp:v?.ci?.[0],upper_pp:v?.ci?.[1],replicates:v?.valid};
 }));
 const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ngừng sớm vancomycin tại ICU</title><style>body{font:14px/1.5 system-ui;margin:3%;color:#212824}section{margin:24px 0}table{border-collapse:collapse;width:100%}th,td{padding:6px;border-bottom:1px solid #ddd;text-align:left}small,.subtext{display:block}.es-note{font-weight:bold;color:#7a4919}.es-flow{display:flex;gap:20px}.es-flow strong{display:block;font-size:20px}.table-wrap{overflow:auto}.es-plot{break-inside:avoid;margin:18px 0;padding:16px;border:1px solid #ddd}
 .es-row{display:grid;grid-template-columns:minmax(160px,1fr) 2fr minmax(165px,1fr);gap:20px;align-items:center;font-size:12px}
 .es-scale{height:32px;position:relative}.es-scale:before{content:"";position:absolute;left:50%;height:100%;border-left:1px solid #888}
 .es-scale b,.es-scale u,.es-scale i{position:absolute}.es-scale b{top:15px;border-top:2px solid #367154}
 .es-scale i{top:12px;border:4px solid #22593a;border-radius:50%;margin-left:-4px}.es-scale u{height:100%;border-left:2px dashed #95571b}
 .es-axis div{display:flex;justify-content:space-between;margin:0 -7px} .es-flow{flex-wrap:wrap}
 @media(max-width:650px){.es-row{display:block;margin-top:8px}.es-row strong{display:block}}h2{break-after:avoid}tr{break-inside:avoid}@page{size:A4 landscape}</style><h1>Ngừng sớm vancomycin tại ICU</h1>${report(z)}</html>`;
 const files={'bao-cao.html':html,'hieu-nguy-co.csv':toCsv(Object.keys(rows[0]),rows),'ket-qua.json':JSON.stringify(z,null,2)};
 if(z.source==='simulation'){
   const rows=simulateRows();
   files['phan_tich_t24.csv']=toCsv(Object.keys(rows[0]),rows);
 }
 return files;
}
export function downloadResults(z){
 if(z)download(makeZip(reportFiles(z)),(z.source==='locked'?'':'MINH-HOA-')+'bao-cao-ngung-som.zip','application/zip');
}
