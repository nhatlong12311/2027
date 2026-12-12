// Narrow, numeric input for the ICU study. Never pass notes, IDs or dates to the worker.
import {CRFCalc} from './stop-crf.js';
const date=CRFCalc.instant;
const num=x=>x!=null&&String(x).trim()!==''&&Number.isFinite(+x)?+x:null;
const bit=x=>x==='0'||x==='1'?+x:null;
const inside=(x,end)=>x>0&&x<=end;
const first=(a,b)=>a==null?b:b==null?a:Math.min(a,b);
export function studyRow({v,group,issues=[]}){
 const origin=date(v.D10),t0=date(v.D07),a=+(group==='1'),lab=v.E?.[1]||{};
 if(!['1','2'].includes(group)||origin==null||t0==null||origin-t0!==86400000)throw Error('Cần đối chiếu T24.');
 const hours=d=>date(d)==null?null:(date(d)-origin)/36e5;
 const age=num(v.A02),firstDose=date(v.B01),lastDose=date(v.B06);
 const duration=v.B07==='1'&&firstDose!=null&&lastDose!=null&&lastDose>=firstDose?(lastDose-firstDose)/36e5:null;
 const when=hours(v.K06),death=hours(v.K08),exit=first(when,death);
 const through=h=>h>0&&(exit==null||h<=exit);
 const at0=k=>{
   const dt=date(lab[k+'at']),x=num(lab[k]),unit=lab[k+'unit']||'standard';
   if(dt==null||dt>t0||dt<=t0-86400000||x==null||!['standard','mgdl'].includes(unit))return null;
   return unit==='standard'?x:k==='E15'?x*88.4:x/9.008;
 };
 // The externally verified status after transfer is retained when explicitly documented.
 const verified=['4','5'].includes(v.K07)&&v.K12==='2';
 const died=v.K11==='3'&&(v.K07==='2'||verified)&&inside(death,672);
 const left=v.K11==='4'&&v.K07==='3'&&inside(when,672);
 const alive=(v.K11==='1'&&(v.K07==='6'||when>672||verified)||v.K11==='2'&&(v.K07==='1'&&inside(when,672)||verified))&&!inside(death,672);
 const h2=died||left?1:alive?0:null,h2time=died?death:left?when:h2===0?672:null;
 const component=(k,end)=>{
   const time=hours(v[k+'at']);
   return v[k]==='0'?0:v[k]==='1'&&inside(time,end)&&through(time)?1:null;
 };
 const severe=component('J12',168),mrsa=component('J13',720);
 const h3=severe===1||mrsa===1?1:severe===0&&mrsa===0?0:null;
 const h3time=h3===0?720:first(severe?hours(v.J12at):null,mrsa?hours(v.J13at):null);
 const risk=bit(v.H06),end=hours(v.H17at),onset=hours(v.H12);
 let cause=null,akiTime=null;
 if(risk===1){
   if(v.H11confirm==='1'&&inside(onset,336)&&through(onset)&&(end==null||onset<=end)){
     cause=1;akiTime=onset;
   }else if(v.H11confirm==='0'){
     if(v.H17==='1'&&through(336)&&(end==null||end>=336)){cause=0;akiTime=336;}
     if(['2','3','4'].includes(v.H17)&&inside(end,336)&&through(end)){
       cause=({'2':3,'3':2,'4':4})[v.H17];akiTime=end;
     }
   }
 }
 // Zero means a documented absence of departure. Blank/UNK is unknown.
 const field=a?v.G15:v.G13,at=hours(field);
 const deviation=field==='NA'?0:!through(at)?null:!a&&at>48?0:at;
 const startLab=v.E?.[0]||{};
 const late=(r,t)=>date(r.E15at)!=null&&date(r.E15at)>t;
 const validScore=!late(lab,t0)&&!late(startLab,firstDose);
 return {a,duration,h2,h2time,h3,h3time,severe,mrsa,risk,cause,akiTime,deviation,
   transfer:v.K07==='4'&&inside(when,672)?1:h2,strict:h2==null?null:+died,
   delta:validScore?num(v.E21):null,sofa:late(lab,t0)?null:num(lab.E20),pressor:bit(lab.E09),
   ventilation:/^[0-3]$/.test(lab.E05)?+(lab.E05==='3'):null,cr:at0('E15'),
   pip:/^[0-7]$/.test(v.F01)?+(v.F01==='1'):null,lung:/^([1-9]|10)$/.test(v.A11)?+(+v.A11<=3):null,
   age,ckd:bit(v.A08),lactate:at0('E17'),toT0:num(v.D08),review:bit(v.G01),
   proposal:/^[1238]$/.test(v.G03)?+(v.G03!=='8'):null,accepted:/^[123]$/.test(v.G04)?+(v.G04==='1'):null,
   crCount:risk===1?num(v.H09):null,
   check:+(issues.length>0||v.J12==='1'&&severe==null||v.J13==='1'&&mrsa==null)};
}
export function stopSource(inv,{demo=false,locked=false,illustrate=false,ref='',margin=null}={}){
 if(illustrate&&!demo||!demo&&!locked)throw Error('Chỉ phân tích sau khóa dữ liệu.');
 const source=illustrate?'simulation':demo?'demo':'locked';
 const {screened,enrolled,classified,early,continued,flagged}=inv;
 return {source,flow:illustrate?null:{screened,enrolled,classified,early,continued,flagged},
   rows:illustrate?[]:inv.rows.filter(x=>x.group).sort((x,y)=>x.v.S14.localeCompare(y.v.S14)).map(studyRow),
   plan:illustrate?{ref:'Giả lập',margin:10}:{ref:String(ref||'').trim(),margin:num(margin)}};
}
