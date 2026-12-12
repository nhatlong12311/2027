/** Exact normal-theory confidence limits described by Carkeet (2015).
 * DOI 10.1097/OPX.0000000000000513; author manuscript, Table 1, Table 2.
 * "Exact" describes the parametric distribution, evaluated by numerical
 * quadrature/root finding. It does not assert normality of the observed data.
 * No stochastic bootstrap or large-sample Bland–Altman approximation is used.
 */
const SQRT_2PI = Math.sqrt(2 * Math.PI);
const Z975 = 1.959963984540054;
const cache = new Map();
function logGamma(z) {
  const c = [676.5203681218851,-1259.1392167224028,771.3234287776531,-176.6150291621406,12.507343278686905,-.13857109526572012,9.984369578019572e-6,1.5056327351493116e-7];
  if (z < .5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI*z)) - logGamma(1-z);
  z -= 1; let x = .9999999999998099;
  for(let i=0;i<c.length;i++) x += c[i]/(z+i+1);
  const t = z+c.length-.5;
  return .5*Math.log(2*Math.PI)+(z+.5)*Math.log(t)-t+Math.log(x);
}
function gammaQ(a,x) {
  if(!(a>0)||x<0) return NaN;
  if(x===0) return 1;
  if(!Number.isFinite(x)) return 0;
  const pref = Math.exp(a*Math.log(x)-x-logGamma(a));
  if(x<a+1) {
    let term=1/a,sum=term;
    for(let k=1;k<20000;k++){term*=x/(a+k);sum+=term;if(Math.abs(term)<=Math.abs(sum)*2e-15)break;}
    return Math.max(0,Math.min(1,1-pref*sum));
  }
  let b=x+1-a,c=1e300,d=1/b,h=d;
  for(let k=1;k<20000;k++){
    const v=-k*(k-a); b+=2; d=v*d+b;if(Math.abs(d)<1e-300)d=1e-300;
    c=b+v/c;if(Math.abs(c)<1e-300)c=1e-300;d=1/d;const delta=d*c;h*=delta;
    if(Math.abs(delta-1)<2e-15)break;
  }
  return Math.max(0,Math.min(1,pref*h));
}
export function normalCdf(x) {const tail=.5*gammaQ(.5,x*x/2);return x<0?tail:1-tail;}
export function normalQuantile(p) {if(p===0)return -Infinity;if(p===1)return Infinity;if(!(p>0&&p<1))return NaN;let lo=-10,hi=10;for(let k=0;k<70;k++){const mid=(lo+hi)/2;if(normalCdf(mid)<p)lo=mid;else hi=mid;}return (lo+hi)/2;}
function gaussLegendre(count,a,b) {
  const nodes=[];
  for(let i=0;i<Math.ceil(count/2);i++){
    let z=Math.cos(Math.PI*(i+.75)/(count+.5)),derivative;
    for(let k=0;k<30;k++){
      let p0=1,p1=z;
      for(let j=2;j<=count;j++){const next=((2*j-1)*z*p1-(j-1)*p0)/j;p0=p1;p1=next;}
      derivative=count*(z*p1-p0)/(z*z-1);const next=z-p1/derivative;
      if(Math.abs(next-z)<2e-15){z=next;break;}z=next;
    }
    const weight=(b-a)/((1-z*z)*derivative*derivative),mid=(a+b)/2,half=(b-a)/2;
    nodes.push({x:mid-half*z,w:weight});
    if(count-1-i!==i)nodes.push({x:mid+half*z,w:weight});
  }
  return nodes.sort((x,y)=>x.x-y.x);
}
function invertIncreasing(fn,p,allowNegative=false) {
  let lo=0,hi=2;
  if(allowNegative&&fn(0)>p){lo=-2;while(fn(lo)>p&&lo>-1e10)lo*=2;}
  while(fn(hi)<p&&hi<1e10)hi*=2;
  if(hi>=1e10)throw new RangeError('Unable to bracket exact confidence factor.');
  for(let k=0;k<70;k++){
    const mid=(lo+hi)/2;if(fn(mid)<p)lo=mid;else hi=mid;
    if(hi-lo<2e-12*Math.max(1,mid))break;
  }
  return (lo+hi)/2;
}
function radius(x,coverage,z) {
  let lo=z,hi=z+x+1;
  // Solve Phi(x+r)-Phi(x-r)=P. Both tails are retained, even at x=0.
  for(let k=0;k<60;k++){
    const r=(lo+hi)/2,prob=normalCdf(x+r)-normalCdf(x-r);
    if(prob<coverage)lo=r;else hi=r;
  }
  return (lo+hi)/2;
}
/**
 * Carkeet Table 1/2 coefficients. pair: exact two-sided normal-tolerance
 * factors for gamma=.025/.975 and content P=.95; individual: noncentral-t
 * quantiles with df=n-1, delta=Phi^-1(.975)*sqrt(n), divided by sqrt(n).
 */
export function carkeetFactors(n,{coverage=.95,confidence=.95}={}) {
  if(!Number.isInteger(n)||n<2) return null;
  if(!(coverage>0&&coverage<1&&confidence>0&&confidence<1))throw new RangeError('Invalid coverage/confidence.');
  const key=[n,coverage,confidence].join(':');if(cache.has(key))return structuredClone(cache.get(key));
  const rootN=Math.sqrt(n),df=n-1,z=coverage===.95?Z975:normalQuantile((1+coverage)/2),alpha=(1-confidence)/2;
  const pairNodes=gaussLegendre(96,0,10).map(({x,w})=>({weight:2*w*Math.exp(-x*x/2)/SQRT_2PI,r2:radius(x/rootN,coverage,z)**2}));
  const pairCdf=k=>pairNodes.reduce((sum,v)=>sum+v.weight*gammaQ(df/2,df*v.r2/(2*k*k)),0);
  const delta=z*rootN,negativeMass=normalCdf(-delta),loZ=Math.max(-10,-delta);
  const individualNodes=gaussLegendre(128,loZ,10).map(({x,w})=>({weight:w*Math.exp(-x*x/2)/SQRT_2PI,r2:(z+x/rootN)**2}));
  const negativeNodes=loZ>-10?gaussLegendre(128,-10,loZ).map(({x,w})=>({weight:w*Math.exp(-x*x/2)/SQRT_2PI,r2:(z+x/rootN)**2})):[];
  const individualCdf=k=>k===0?negativeMass:k>0?negativeMass+individualNodes.reduce((sum,v)=>sum+v.weight*gammaQ(df/2,df*v.r2/(2*k*k)),0):negativeNodes.reduce((sum,v)=>sum+v.weight*(1-gammaQ(df/2,df*v.r2/(2*k*k))),0);
  const out={n,df,coverageP:coverage,confidence,z,
    pair:{inner:invertIncreasing(pairCdf,alpha),outer:invertIncreasing(pairCdf,1-alpha)},
    individual:{inner:invertIncreasing(individualCdf,alpha,true),outer:invertIncreasing(individualCdf,1-alpha,true)},
    calculation:'Carkeet 2015, Table 2 exact two-sided normal-tolerance integral; Table 1 noncentral-t representation; gamma tails (1-confidence)/2 and (1+confidence)/2. Gauss–Legendre quadrature and bracketed root solving.'};
  cache.set(key,out);return structuredClone(out);
}
export function carkeetLimits(mean,sd,n,{logScale=false,coverage=.95,confidence=.95}={}) {
  const factors=Number.isFinite(mean)&&Number.isFinite(sd)&&sd>=0?carkeetFactors(n,{coverage,confidence}):null;
  const transform=x=>logScale?Math.exp(x):x;
  const blank={ciLow:[null,null],ciHigh:[null,null],status:n<2?'insufficient_n':'invalid_input'};
  if(!factors)return {...blank,n,logScale,coverageP:coverage,confidence,method:'Carkeet 2015 exact parametric — LoA considered as a pair'};
  const bounds=coeff=>({ciLow:[transform(mean-coeff.outer*sd),transform(mean-coeff.inner*sd)],ciHigh:[transform(mean+coeff.inner*sd),transform(mean+coeff.outer*sd)]});
  return {...bounds(factors.pair),n,logScale,status:sd===0?'zero_variance':'estimated',method:'Carkeet 2015 exact parametric — LoA considered as a pair',coverageP:coverage,confidence,scope:'pair',factors,calculation:factors.calculation,
    individual:{...bounds(factors.individual),scope:'individual',method:'Carkeet 2015 exact noncentral-t — each LoA considered individually'},
    assumption:'Independent patient-level differences are normally distributed on the analysis scale; exactness is conditional on this assumption.',
    note:sd===0?'Observed variance is zero; collapsed limits are descriptive and do not establish absence of population variability.':null};
}
export const exactInternals = Object.freeze({normalCdf,gammaQ});
