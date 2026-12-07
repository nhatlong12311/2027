import {exactInternals} from './statistics-exact.js';

// Lu et al. 2016, DOI 10.1515/ijb-2015-0039, equation 5.
// Planning uses the approximate Bland–Altman interval. The reported analysis
// uses exact Carkeet intervals; this planner does not estimate their power.
const {normalCdf,gammaQ}=exactInternals;
const Z=1.959963984540054;
const clamp=x=>Math.min(1,Math.max(0,x));
const criticalCache=new Map();

function integrate(fn,a,b,tolerance=2e-10) {
  if(!(b>a))return 0;
  const c=(a+b)/2,fa=fn(a),fb=fn(b),fc=fn(c),whole=(b-a)*(fa+4*fc+fb)/6;
  function refine(a,b,fa,fc,fb,whole,tol,depth) {
    const c=(a+b)/2,l=(a+c)/2,r=(c+b)/2,fl=fn(l),fr=fn(r);
    const left=(c-a)*(fa+4*fl+fc)/6,right=(b-c)*(fc+4*fr+fb)/6,diff=left+right-whole;
    if(depth<=0||Math.abs(diff)<15*tol)return left+right+diff/15;
    return refine(a,c,fa,fl,fc,left,tol/2,depth-1)+refine(c,b,fc,fr,fb,right,tol/2,depth-1);
  }
  return refine(a,b,fa,fc,fb,whole,tolerance,22);
}

// Integrate over the independent N(0,1) numerator. Splitting at the gamma-tail
// transition protects accuracy at high df, where its width becomes small.
export function noncentralTCdfPositive(t,df,nc=0) {
  if(!(t>0&&df>0&&Number.isFinite(nc)))return NaN;
  const lo=Math.max(-10,-nc),hi=10;
  if(lo>=hi)return normalCdf(-nc);
  const density=z=>Math.exp(-z*z/2)/Math.sqrt(2*Math.PI);
  const fn=z=>density(z)*gammaQ(df/2,df*(z+nc)**2/(2*t*t));
  const center=t-nc,width=Math.max(.002,t/Math.sqrt(2*df));
  const breaks=[lo,hi,0,...[-8,-4,-1,0,1,4,8].map(k=>center+k*width)].filter(x=>x>=lo&&x<=hi).sort((a,b)=>a-b);
  let sum=normalCdf(-nc);
  for(let i=1;i<breaks.length;i++)sum+=integrate(fn,breaks[i-1],breaks[i],1e-10/breaks.length);
  return clamp(sum);
}

function tCritical(df) {
  if(criticalCache.has(df))return criticalCache.get(df);
  let lo=0,hi=2;
  while(noncentralTCdfPositive(hi,df)<.975)hi*=2;
  for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(noncentralTCdfPositive(mid,df)<.975)lo=mid;else hi=mid;}
  const result=(lo+hi)/2;criticalCache.set(df,result);return result;
}

export function luPower(n,{mu,sigma,delta=Math.log(1.25)}={}) {
  if(!Number.isInteger(n)||n<3||![mu,sigma,delta].every(Number.isFinite)||sigma<=0||delta<=0)return null;
  const se=sigma*Math.sqrt(1/n+Z*Z/(2*(n-1))),t=tCritical(n-1);
  const tau1=(delta-mu-Z*sigma)/se,tau2=(delta+mu-Z*sigma)/se;
  return clamp(1-noncentralTCdfPositive(t,n-1,tau1)-noncentralTCdfPositive(t,n-1,tau2));
}

export function luSampleSize({mu,sigma,delta=Math.log(1.25),power=.8,maxN=100000}={}) {
  if(![mu,sigma,delta,power].every(Number.isFinite)||sigma<=0||delta<=0||power<=0||power>=1)return {status:'invalid_pilot',nRequired:null,reason:'Cần trung bình, SD dương và mức lực thống kê hợp lệ.'};
  if(Math.abs(mu)+Z*sigma>=delta)return {status:'infeasible',nRequired:null,reason:'LoA dự kiến từ mẫu thí điểm đã chạm hoặc vượt giới hạn chấp nhận. Tăng cỡ mẫu không đủ để làm hai phương pháp đạt đồng thuận theo giả định này.'};
  let lo=2,hi=10;
  while(hi<maxN&&luPower(hi,{mu,sigma,delta})<power){lo=hi;hi=Math.min(maxN,hi*2);}
  if(luPower(hi,{mu,sigma,delta})<power)return {status:'limit_reached',nRequired:null,reason:`Chưa đạt lực thống kê yêu cầu trong phạm vi ${maxN} ca.`};
  while(hi-lo>1){const n=Math.floor((lo+hi)/2);if(luPower(n,{mu,sigma,delta})<power)lo=n;else hi=n;}
  return {status:'calculated',nRequired:hi,achievedPower:luPower(hi,{mu,sigma,delta}),reason:'Cỡ mẫu nguyên nhỏ nhất đạt lực thống kê đã khai báo theo công thức Lu (2016).'};
}

export function pilotSampleSizePlanning(models=[],settings={}) {
  const ids=[...new Set(String(settings.pilotRecordIds||'').split(/[\s,;]+/).filter(Boolean))];
  const power=Number(settings.pilotPower??.8),targetN=Number(settings.targetN??97);
  const out={status:'not_configured',ids,pilotDeclaredAt:settings.pilotDeclaredAt||'',pilotSelectionReason:settings.pilotSelectionReason||'',power,alpha:.05,coverage:.95,acceptance:[.8,1.25],results:[],method:'Lu và cộng sự (2016), phương trình 5; quy hoạch theo KTC Bland–Altman xấp xỉ, hiệu số log(AUC dự báo/AUC tham chiếu).',note:'Dùng mẫu thí điểm 10–20 hồ sơ xác định trước, không dùng lực thống kê hậu nghiệm để xác nhận kết quả. Phân tích LoA cuối cùng dùng Carkeet; lực thống kê ở đây không phải lực của KTC Carkeet. Nghiên cứu vẫn lấy toàn bộ ca liên tiếp đủ điều kiện.'};
  if(!ids.length)return {...out,reason:'Chưa khai báo mã hồ sơ thí điểm. Không tự lấy toàn bộ dữ liệu làm mẫu thí điểm.'};
  if(ids.length<10||ids.length>20||!out.pilotDeclaredAt||!out.pilotSelectionReason.trim()||!(power>0&&power<1))return {...out,status:'invalid_pilot',reason:'Khai báo 10–20 mã hồ sơ, ngày chốt danh sách, căn cứ chọn và lực thống kê từ 0 đến 1.'};
  out.results=models.map(model=>{
    const points=(model.points||[]).filter(p=>ids.includes(p.id)),values=points.map(p=>p.logRatio).filter(Number.isFinite),n=values.length;
    const mu=n?values.reduce((s,x)=>s+x,0)/n:null,sigma=n>1?Math.sqrt(values.reduce((s,x)=>s+(x-mu)**2,0)/(n-1)):null;
    const base={id:model.id,name:model.name,pilotN:n,logMean:mu,logSd:sigma,targetN,powerAtTarget:null};
    if(n!==ids.length)return {...base,status:'invalid_pilot',nRequired:null,reason:'Có mã thí điểm chưa tồn tại hoặc chưa đủ điều kiện trong quần thể chính của phương trình này.'};
    const result=luSampleSize({mu,sigma,power});
    return {...base,...result,powerAtTarget:result.status==='invalid_pilot'?null:luPower(targetN,{mu,sigma})};
  });
  return {...out,status:'evaluated',reason:'Ước tính từ danh sách thí điểm đã khai báo; không tự thay đổi cỡ mẫu mục tiêu đã khóa.'};
}
