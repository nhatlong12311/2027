import { normalQuantile } from './statistics-exact.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
const f=(v,d=1)=>finite(v)?Number(v).toLocaleString('vi-VN',{maximumFractionDigits:d}):'Chưa có';
const COLORS=['#b7791f','#147d85','#b54747'];
const W=760,H=380,L=88,R=24,T=32,B=75;
const start=(h=H,label='Biểu đồ nghiên cứu')=>`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}"><rect width="100%" height="100%" fill="white"/><g font-family="Arial, sans-serif" font-size="14" fill="#18343e">`;
const end='</g></svg>';
const text=(x,y,t,extra='')=>`<text x="${x}" y="${y}" ${extra}>${esc(t)}</text>`;
function range(vals,zero=false){const a=vals.filter(finite).map(Number);if(!a.length)return [0,1];let lo=zero?Math.min(0,...a):Math.min(...a),hi=Math.max(...a);if(hi===lo){const d=Math.max(Math.abs(lo)*.1,1);lo-=d;hi+=d;}const p=(hi-lo)*.07;return [zero&&lo===0?0:lo-p,hi+p];}
function plot(points,{xLabel,yLabel,zeroX=false,zeroY=false,xLines=[],yLines=[],bands=[],diagonal=false,referenceLine=null,label='',formatterX=f,formatterY=f}={}){
  points=points.filter(p=>finite(p.x)&&finite(p.y));if(!points.length)return start(H,label)+text(W/2,H/2,'Chưa có dữ liệu hợp lệ để vẽ biểu đồ.','text-anchor="middle"')+end;
  let xr=range([...points.map(p=>p.x),...xLines.map(l=>l.value)],zeroX),yr=range([...points.map(p=>p.y),...yLines.map(l=>l.value),...bands.flatMap(l=>l.bounds||[])],zeroY);
  if(diagonal){const shared=range([...xr,...yr],true);xr=shared;yr=shared;}
  const sx=x=>L+(x-xr[0])/(xr[1]-xr[0])*(W-L-R),sy=y=>H-B-(y-yr[0])/(yr[1]-yr[0])*(H-T-B);
  let out=start(H,label)+`<defs><clipPath id="plotclip"><rect x="${L}" y="${T}" width="${W-L-R}" height="${H-T-B}"/></clipPath></defs>`;
  for(let i=0;i<=5;i++){const x=xr[0]+i*(xr[1]-xr[0])/5,y=yr[0]+i*(yr[1]-yr[0])/5;out+=`<path d="M${sx(x)},${T}V${H-B} M${L},${sy(y)}H${W-R}" stroke="#e2e8ec" fill="none"/>`+text(sx(x),H-B+25,formatterX(x),'text-anchor="middle"')+text(L-10,sy(y)+5,formatterY(y),'text-anchor="end"');}
  out+=`<g clip-path="url(#plotclip)">`;
  for(const band of bands)if(band.bounds?.every(finite)){out+=`<rect x="${L}" y="${sy(band.bounds[1])}" width="${W-L-R}" height="${Math.max(0,sy(band.bounds[0])-sy(band.bounds[1]))}" fill="${band.color||'#d7e7ec'}" opacity="0.6"/>`;}
  for(const line of xLines)if(finite(line.value))out+=`<line x1="${sx(line.value)}" y1="${T}" x2="${sx(line.value)}" y2="${H-B}" stroke="${line.color||'#9b6c30'}" stroke-dasharray="5 4"/>`;
  for(const line of yLines)if(finite(line.value)){out+=`<line x1="${L}" y1="${sy(line.value)}" x2="${W-R}" y2="${sy(line.value)}" stroke="${line.color||'#637680'}" stroke-dasharray="${line.dash||'5 4'}"/>`;if(line.label)out+=text(W-R-4,sy(line.value)-5,line.label,'text-anchor="end" font-size="12"');}
  if(referenceLine&&finite(referenceLine.slope)&&finite(referenceLine.intercept))out+=`<line x1="${sx(xr[0])}" y1="${sy(referenceLine.intercept+referenceLine.slope*xr[0])}" x2="${sx(xr[1])}" y2="${sy(referenceLine.intercept+referenceLine.slope*xr[1])}" stroke="#657985" stroke-dasharray="5 4"/>`;
  if(diagonal)out+=`<line x1="${sx(xr[0])}" y1="${sy(xr[0])}" x2="${sx(xr[1])}" y2="${sy(xr[1])}" stroke="#657985" stroke-dasharray="5 4"/>`;
  for(const p of points)out+=`<circle cx="${sx(p.x)}" cy="${sy(p.y)}" r="3.8" fill="${p.color||'#147d85'}" opacity="0.68"><title>${esc(p.id||'')} — x=${f(p.x,3)}; y=${f(p.y,3)}</title></circle>`;
  out+='</g>'+`<path d="M${L},${T}V${H-B}H${W-R}" fill="none" stroke="#344e59"/>`+text((L+W-R)/2,H-16,xLabel,'text-anchor="middle"')+text(22,(T+H-B)/2,yLabel,`transform="rotate(-90 22 ${(T+H-B)/2})" text-anchor="middle"`)+text(L,T-12,`n = ${points.length}`,'font-size="12"');return out+end;
}
export function categorySvg(a={}){
  const rows=a.categories||[],h=250,barH=34,left=170,width=525;
  let out=start(h,'Tỷ lệ ba nhóm AUC');
  rows.forEach((r,i)=>{const y=25+i*58;out+=text(12,y+23,r.label||r.key)+`<rect x="${left}" y="${y}" width="${width}" height="${barH}" fill="#edf2f5"/><rect x="${left}" y="${y}" width="${finite(r.percent)?Math.max(0,Math.min(100,r.percent))*width/100:0}" height="${barH}" fill="${COLORS[i]}"/>`+text(left+9,y+23,`${finite(r.percent)?f(r.percent)+'%':'Chưa ước tính'} (n=${r.n??0})`);});
  out+=text(left,227,`Mẫu số: ${a.counts?.main??rows.reduce((s,r)=>s+(r.n||0),0)} ca; khoảng tin cậy xem bảng.`,'font-size="12"');return out+end;
}
function stacked(groups,label){
  const h=Math.max(250,groups.length*56+95),left=235,width=465;let out=start(h,label);
  groups.forEach((g,i)=>{const y=25+i*56;out+=text(8,y+22,`${g.label} (n=${g.n??0})`,'font-size="13"');let x=left;for(const [j,c]of (g.categories||[]).entries()){const pct=finite(c.percent)?Number(c.percent):0,w=pct/100*width;out+=`<rect x="${x}" y="${y}" width="${w}" height="33" fill="${COLORS[j]}"/>`;if(pct>=12)out+=text(x+w/2,y+22,`${f(pct)}%`,'text-anchor="middle" fill="white" font-size="12"');x+=w;}if(!g.n)out+=text(left,y+22,'Chưa có dữ liệu.');});
  ['Dưới đích','Đạt đích','Vượt đích'].forEach((v,i)=>{const x=130+i*190;out+=`<rect x="${x}" y="${h-36}" width="15" height="15" fill="${COLORS[i]}"/>`+text(x+23,h-23,v,'font-size="13"');});return out+end;
}
function histogram(a){const vals=(a.records||[]).filter(d=>d.eligibleMain&&finite(d.pk?.aucTdm)).map(d=>d.pk.aucTdm);if(!vals.length)return plot([],{label:'Phân bố AUC24,TDM'});const max=Math.max(...vals,800),step=Math.max(100,Math.ceil(max/9/50)*50),count=Math.ceil(max/step)+1,bins=Array.from({length:count},(_,i)=>({lo:i*step,hi:(i+1)*step,n:0}));for(const v of vals)bins[Math.min(count-1,Math.floor(v/step))].n++;const ymax=Math.max(4,Math.ceil(Math.max(...bins.map(b=>b.n),1)/4)*4),sx=v=>L+v/(count*step)*(W-L-R),sy=v=>H-B-v/ymax*(H-T-B);let out=start(H,'Phân bố AUC24,TDM');for(let i=0;i<=4;i++){const y=i*ymax/4;out+=`<line x1="${L}" y1="${sy(y)}" x2="${W-R}" y2="${sy(y)}" stroke="#e2e8ec"/>`+text(L-10,sy(y)+4,f(y,0),'text-anchor="end"');}for(const b of bins)out+=`<rect x="${sx(b.lo)+1}" y="${sy(b.n)}" width="${sx(b.hi)-sx(b.lo)-2}" height="${H-B-sy(b.n)}" fill="#147d85"/>`+text(sx((b.lo+b.hi)/2),sy(b.n)-5,String(b.n),'text-anchor="middle" font-size="12"')+text(sx(b.lo),H-B+22,f(b.lo,0),'text-anchor="middle" font-size="12"');out+=text((L+W-R)/2,H-18,'AUC24,TDM (mg·h/L)','text-anchor="middle"')+text(22,(T+H-B)/2,'Số bệnh nhân',`transform="rotate(-90 22 ${(T+H-B)/2})" text-anchor="middle"`)+text(L,T-12,`n = ${vals.length}`,'font-size="12"');return out+end;}
function flow(a,s={}){
  const value=v=>finite(v)?String(v):'Chưa xác nhận',h=510;let out=start(h,'Sơ đồ chọn mẫu');
  const box=(x,y,w,lines,color='#e7f1f2')=>{out+=`<rect x="${x}" y="${y}" width="${w}" height="${lines.length*20+22}" rx="3" fill="${color}" stroke="#82979f"/>`;lines.forEach((line,i)=>out+=text(x+w/2,y+24+i*20,line,'text-anchor="middle" font-size="13"'));};
  const arrow=(path)=>{out+=`<path d="${path}" fill="none" stroke="#607b85" stroke-width="1.5"/>`;};
  box(115,12,530,['Sổ nguồn: bệnh nhân ICU dùng vancomycin = '+value(a.screening?.verified?a.screening.totalIcuVancomycin:null),'Trong đó có TDM đỉnh–đáy = '+value(a.screening?.verified?a.screening.withTdmPair:null)],'#f0f3f5');
  arrow('M380,74V110m-4,-4l4,4l4,-4');
  box(165,110,430,['Hồ sơ đã nhập và sàng lọc',value(a.counts?.screened)]);
  arrow('M380,172V205H177V235m-4,-4l4,4l4,-4 M380,205H577V235m-4,-4l4,4l4,-4');
  box(22,235,310,['Loại / chưa đủ điều kiện tham chiếu',value(a.counts?.excluded)],'#f6eeee');
  box(400,235,354,['Quần thể độ nhạy mở rộng',value(a.counts?.sensitivity)]);
  arrow('M577,297V345H302V390m-4,-4l4,4l4,-4 M577,345H612V390m-4,-4l4,4l4,-4');
  box(158,390,288,['Quần thể phân tích chính',value(a.counts?.main)]);
  box(475,390,275,['Chỉ bổ sung trong độ nhạy',value(a.counts?.sensitivityOnly)]);
  out+=text(380,488,'Tổng từ sổ nguồn xác nhận riêng; tập mở rộng gồm ca chính và ca chỉ độ nhạy.','text-anchor="middle" font-size="12"');return out+end;
}

function chartSvgInternal(block){const a=block.analysis||{},m=block.model||{},records=(a.records||[]).filter(d=>d.eligibleMain);switch(block.kind){
case 'categories':return categorySvg(a);
case 'flow':return flow(a,block.settings);
case 'histogram':return histogram(a);
case 'crclCategories':return stacked((a.subgroups||[]).filter(g=>g.key?.startsWith('crcl_')),block.title);
case 'doseCategories':return stacked(a.firstDoseGroups||[],block.title);
case 'aucCrcl':return plot(records.map(d=>({id:d.id,x:d.renal?.crcl,y:d.pk?.aucTdm})),{xLabel:'CrCl nền (mL/phút)',yLabel:'AUC24,TDM (mg·h/L)',zeroX:true,zeroY:true,yLines:[{value:400},{value:600}],label:block.title});
case 'scatter':return plot((m.points||[]).map(p=>({id:p.id,x:p.reference,y:p.predicted})),{xLabel:'AUC tham chiếu (mg·h/L)',yLabel:'AUC dự báo (mg·h/L)',zeroX:true,zeroY:true,diagonal:true,label:block.title});
case 'blandAltman':{const b=m.blandAltman||{},ln=v=>finite(v)&&v>0?Math.log(v):null;return plot((m.points||[]).map(p=>({id:p.id,x:p.meanLog,y:p.logRatio})),{xLabel:'Trung bình ln(AUC dự báo) và ln(AUC tham chiếu)',yLabel:'ln(AUC dự báo / AUC tham chiếu)',yLines:[{value:0,color:'#75858c'},{value:ln(b.biasRatio),label:'Chệch'},{value:ln(b.loaLow),label:'LoA dưới',color:'#b54747'},{value:ln(b.loaHigh),label:'LoA trên',color:'#b54747'},{value:Math.log(.8),color:'#c49025'},{value:Math.log(1.25),color:'#c49025'}],bands:[{bounds:b.ciLow?.map(ln)},{bounds:b.ciHigh?.map(ln)}],label:block.title,formatterX:v=>f(v,2),formatterY:v=>f(v,2)});}
case 'peCrcl':return plot((m.points||[]).map(p=>({id:p.id,x:p.crcl,y:p.pe})),{xLabel:'CrCl nền (mL/phút)',yLabel:'Sai số dự báo PE (%)',zeroX:true,yLines:[{value:0,color:'#435e67'},{value:-20},{value:20},{value:-30,color:'#bc7936'},{value:30,color:'#bc7936'}],label:block.title});
case 'qqLog':{const sorted=(m.points||[]).map(p=>p.logRatio).filter(finite).sort((x,y)=>x-y),b=m.blandAltman||{};return plot(sorted.map((v,i)=>({x:normalQuantile((i+.5)/sorted.length),y:v})),{xLabel:'Phân vị chuẩn lý thuyết',yLabel:'Phân vị quan sát ln(dự báo / tham chiếu)',referenceLine:{intercept:b.logMean,slope:b.logSd},label:block.title,formatterX:v=>f(v,2),formatterY:v=>f(v,2)});}
case 'residuals':return plot((a.regression?.diagnostics?.residuals||[]).map(p=>({id:p.id,x:p.fitted,y:p.residual})),{xLabel:'ln(AUC) dự báo từ hồi quy',yLabel:'Phần dư ln(AUC)',yLines:[{value:0,color:'#435e67'}],label:block.title});
case 'earlyExposure':return plot(records.map(d=>({id:d.id,x:d.dosing?.firstDoseMgKg,y:d.pk?.auc024})),{xLabel:'Liều đầu tiên (mg/kg)',yLabel:'AUC0–24 tái dựng (mg·h/L)',zeroX:true,zeroY:true,label:block.title});
default:return plot([],{label:block.title});}}

export function renderChartGallery(analysis,settings={}){const charts=[{kind:'histogram',title:'Phân bố AUC24,TDM'},{kind:'crclCategories',title:'Phân loại AUC theo CrCl'},{kind:'doseCategories',title:'Phân loại AUC theo liều đầu'},{kind:'aucCrcl',title:'AUC24,TDM theo CrCl'},...(analysis.models||[]).flatMap(model=>[{kind:'scatter',title:'AUC dự báo và tham chiếu: '+model.name,model},{kind:'blandAltman',title:'Bland–Altman log: '+model.name,model},{kind:'peCrcl',title:'Sai số theo CrCl: '+model.name,model}])];return charts.map(b=>`<figure class="analysis-figure">${chartSvg({...b,analysis,settings})}<figcaption>${esc(b.title)}</figcaption></figure>`).join('');}

export function chartSvg(block){const svg=chartSvgInternal(block);return block.analysis?.isDemo?svg.replace('</svg>','<text x="748" y="12" text-anchor="end" font-family="Arial" font-size="10" fill="#a33e28">DỮ LIỆU GIẢ LẬP MINH HỌA</text></svg>'):svg;}
