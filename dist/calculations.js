"use strict";
// Datetimes represent hospital wall time. Using UTC for arithmetic avoids device timezone shifts.
const CRFCalc = (() => {
  const hour = 3600000;
  const unknown = x => x == null || x === "" || x === "UNK" || x === "NA";
  function number(x) {
    if (unknown(x)) return null;
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }
  function instant(x) {
    if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x)) return null;
    const n = Date.parse(x + ":00Z");
    return Number.isFinite(n) ? n : null;
  }
  const iso = n => n == null ? "" : new Date(n).toISOString().slice(0,16);
  function hours(a,b) {
    const x=instant(a), y=instant(b);
    return x==null || y==null || y<x ? "" : String(Math.round((y-x)/hour*100)/100);
  }
  const has = (x,list) => list.includes(x);
  function sofa(r) {
    const n=k=>{
      const value=number(r[k]);
      if(k==="E15" && instant(r.E01)!=null && instant(r.E15at)>instant(r.E01))return null;
      if(value==null || value<0)return null;
      if(k==="E07"||k==="E15"){
        const unit=r[k+"unit"];
        if(unit==="mgdl")return value*(k==="E07"?17.1:88.4);
        if(unit && unit!=="standard")return null;
      }
      return value;
    };
    const pa=n("E02"), fi=n("E03"), support=number(r.E05);
    let resp=null;
    if(pa!=null && fi>=21 && fi<=100 && pa>=0){
      const pf=pa/(fi/100);
      if(pf>=200 || support!=null){
        resp=pf>=400?0:pf>=300?1:pf>=200?2:support>0?(pf<100?4:3):2;
      }
    }
    const p=n("E06"), b=n("E07"), map=n("E08"), g=n("E14"), cr=n("E15"), u=n("E16");
    const plate=p==null?null:p<20?4:p<50?3:p<100?2:p<150?1:0;
    const liver=b==null?null:b>204?4:b>=102?3:b>=33?2:b>=20?1:0;
    const neuro=!Number.isInteger(g)||g<3||g>15?null:g<6?4:g<10?3:g<13?2:g<15?1:0;
    const creat=cr==null?null:cr>440?4:cr>=300?3:cr>=171?2:cr>=110?1:0;
    const urine=u==null?null:u<200?4:u<500?3:0;
    // A single available renal criterion can be used (appendix B specifies creatinine or urine).
    const renal=creat==null&&urine==null?null:Math.max(creat??0,urine??0);
    const nor=n("E10"), epi=n("E11"), dop=n("E12");
    let cv=null;
    if(nor>0.1||epi>0.1||dop>15) cv=4;
    else if(r.E09==="0" && !(nor>0||epi>0||dop>0||r.E13==="1"||r.E13vas==="1"))
      cv=map==null?null:map<70?1:0;
    else if(r.E09==="1" && [nor,epi,dop].every(x=>x!=null)){
      if(nor>0||epi>0||dop>=5.1) cv=3;
      else if(dop<5 && (dop>0 || r.E13==="1")) cv=2;
      // Appendix B leaves dopamine 5.0–<5.1 and isolated vasopressin unspecified.
    }
    const scores=[resp,plate,liver,cv,neuro,renal];
    return {parts:scores.map(x=>x??"—").join(" / "),total:scores.includes(null)?"":String(scores.reduce((a,b)=>a+b,0))};
  }
  const sum = (rows,k) => rows.length>0 && rows.every(r=>has(r[k],["0","1"])) ? String(rows.filter(r=>r[k]==="1").length) : "";
  const fmt = n=>String(Math.round(n*100)/100);
  function derive(v,id) {
    const enrolled=v.S13==="1" && v.S11==="1";
    const out=(k,value)=>{if(value==null||value==="")delete v[k];else v[k]=String(value);};
    out("S14",enrolled?id:"");out("A01",enrolled?id:"");
    const start=v.B01||v.S02, startMs=instant(start);
    out("A12",has(v.A11,["1","2","3"])?"Phổi":number(v.A11)>=4?"Ngoài phổi":"");
    out("B09",v.B07==="1"?hours(start,v.B06):"");out("B10",hours(start,v.B05));
    const visits=v.D||[], good=[];
    for(const r of visits){
      const values=["D02","D03","D04","D05"].map(k=>r[k]);
      r.D06=values.includes("0")?"0":values.every(x=>x==="1")?"1":"";
      const elapsed=number(hours(start,r.D01));
      if(r.D06==="1"&&elapsed!==null&&elapsed>=48&&elapsed<=72)good.push(r.D01);
    }
    const earliest=good.sort()[0], verified=number(hours(start,v.D07confirmed));
    const verifiedEarlier=earliest && v.D07source?.trim() && verified!=null && verified>=48 && verified<=72 && v.D07confirmed<=earliest;
    out("D07",verifiedEarlier?v.D07confirmed:earliest);out("D08",hours(start,v.D07));
    const t0=instant(v.D07), t=t0==null?null:t0+24*hour;
    out("D10",iso(t));out("D09",t0==null?"":["Chủ nhật","Thứ hai","Thứ ba","Thứ tư","Thứ năm","Thứ sáu","Thứ bảy"][new Date(t0).getUTCDay()]);
    for(const r of v.C||[])r.C10=hours(r.Cinc,r.Creview);
    out("C20",hours(v.C17,v.D07));
    const labs=v.E||[];
    [start,v.D07,v.D10].forEach((when,i)=>{
      if(!labs[i])return;
      labs[i].E01=when||"";
      const score=sofa(labs[i]);labs[i].E19=score.parts;labs[i].E20=score.total;
    });
    const [first={},at0={},at24={}]=labs;
    out("E21",number(first.E20)!=null && number(at0.E20)!=null?Number(at0.E20)-Number(first.E20):"");
    function newFlag(key,target){
      return unknown(first[key])||unknown(at0[key])?"":first[key]!==target&&at0[key]===target?"1":"0";
    }
    out("E22",newFlag("E05","3"));out("E23",newFlag("E09","1"));
    const measurements=(v.H08||[]).map(r=>({time:instant(r.at),value:number(r.value),unit:r.unit})).filter(r=>r.time!=null && r.value>0 && has(r.unit,["umol","mgdl"])).map(r=>({time:r.time,cr:r.value*(r.unit==="mgdl"?88.4:1)})).sort((a,b)=>a.time-b.time);
    const before=measurements.filter(r=>startMs!=null && t0!=null && r.time>=startMs&&r.time<=t0);
    out("E24",before.length>=2?fmt(before[before.length-1].cr-before[0].cr)+" µmol/L":"");
    out("G08",v.G07==="1"?"Ngừng sớm":v.G07==="2"?"Tiếp tục":has(v.G07,["3","4","5"])?"Không phân nhóm":"");
    const late=number(hours(v.D10,v.G13));
    out("G14",v.G07!=="2"?"":late!=null?Number(late<=48):v.G13==="NA"?"0":"");
    out("G16",v.G07==="1"&&hours(v.D10,v.G15)!==""?v.G15:v.G14==="1"?v.G13:"");
    const days=v.Mdays||[];
    const midnight=startMs==null?null:Math.floor(startMs/(24*hour))*24*hour;
    days.forEach((r,i)=>{r.day=midnight==null?"":iso(midnight+i*24*hour).slice(0,10);});
    const dischargeTime=instant(v.K06);
    const afterDischarge=i=>midnight!=null && dischargeTime!=null && midnight+i*24*hour>=dischargeTime;
    out("M01",days.length===14?sum(days.map((r,i)=>afterDischarge(i)&&!r.v?{...r,v:"0"}:r),"v"):"");
    // Boundary calendar days need explicit post-/pre-cutoff dose confirmation.
    const daily7=[];
    if(t!=null && midnight!=null)for(let i=0;i<14;i++){
      const begin=midnight+i*24*hour,end=begin+24*hour,stop=t+168*hour;
      if(end<=t||begin>=stop)continue;
      const r=days[i]||{}, d={};
      for(const key of ["v","l","t","other"]){
        d[key]=afterDischarge(i) && !r[key]?"0":r[key];
        if((begin<t||end>stop) && d[key]==="1")d[key]=r[key+"7"];
      }
      d.any=Object.values(d).includes("1")?"1":Object.values(d).every(x=>x==="0")?"0":"";
      daily7.push(d);
    }
    out("M02",sum(daily7,"any"));const l=sum(daily7,"l"),te=sum(daily7,"t");out("M03",l!==""&&te!==""&&daily7.length?l+" / "+te:"");
    const re=number(hours(v.B05,v.M04at));out("M05",v.M04==="1"&&re!=null?fmt(re/24):"");
    const obs=instant(v.M06), exit=instant(v.K06);
    const lastSeen=Math.max(...[exit,instant(v.K08),instant(v.K13at),instant(v.M08seen)].filter(x=>x!=null));
    out("M08",obs!=null&&lastSeen>=obs&&(exit==null||exit>=obs)?fmt(Math.min(7,((exit??lastSeen)-obs)/(24*hour)))+" ngày":"");
    const exclusions=[];
    if(v.H04==="1")exclusions.push("AKI tại T24");
    if(has(v.H05,["1","2"]))exclusions.push("Đang thay thế thận");
    if(has(v.H02,["9","UNK"]))exclusions.push("Chưa xác định creatinin nền");
    const base=number(v.H01),baseCr=base>0 && has(v.H01unit,["mgdl","umol"])?base*(v.H01unit==="mgdl"?88.4:1):null;
    out("H06",exclusions.length?"0":v.H04==="0"&&v.H05==="0"&&has(v.H02,["1","2"])&&baseCr!=null?"1":"");
    out("H07",exclusions.join(", "));
    const renalEnd=instant(v.H17at);
    const limit=t==null?null:Math.min(t+336*hour,renalEnd??Infinity,exit??Infinity);
    const observed=measurements.filter(r=>limit!=null && r.time>=t && r.time<=limit);
    out("H09",t!=null && (observed.length||renalEnd!=null)?observed.length:"");
    const fixed=[2,3,7,14].map(d=>{
      const target=t+d*24*hour;
      const horizon=Math.min(limit??0,renalEnd??observed.at(-1)?.time??0);
      if(target>horizon)return d+" → —";
      const nearest=observed.reduce((a,b)=>!a||Math.abs(b.time-target)<Math.abs(a.time-target)?b:a,null);
      return d+" → "+(nearest?fmt(nearest.cr)+" ("+iso(nearest.time).replace("T"," ")+")":"—");
    });
    out("H10",observed.length?fixed.join(" · ")+" µmol/L":"");
    const rrt=instant(v.H16at), rrtHit=limit!=null && v.H16==="1" && rrt!=null && rrt>t && rrt<=limit;
    let aki=rrtHit;
    for(const r of observed.filter(r=>r.time>t)){
      const prior=measurements.filter(p=>p.time<r.time && p.time>=r.time-168*hour);
      const jump=prior.some(p=>p.time>=r.time-48*hour && r.cr-p.cr>=26.5-1e-8);
      const nearBase=instant(v.H01at);
      const acute=v.H11acute==="1" || (nearBase!=null&&nearBase<r.time&&r.time-nearBase<=168*hour);
      if(jump||prior.some(p=>r.cr>=1.5*p.cr)||(acute&&baseCr!=null&&r.cr>=1.5*baseCr))aki=true;
    }
    out("H11",v.H06==="0"?"NA":v.H06!=="1"?"":aki?"1":observed.some(r=>r.time>t)&&renalEnd!=null&&v.H16==="0"?"0":"");
    const series=v.I01||[];
    series.forEach((r,i)=>{const data=i===0?at24:r;
      if(i===0) for(const k of ["E09","E05","E17","E17unit","E08"]){if(at24[k]!=null)r[k]=at24[k];else delete r[k];}
      const score=sofa(data);r.E19=score.parts;r.E20=score.total;});
    const initial=number(at24.E20);
    const rise=series.findIndex((r,i)=>i>0&&t!=null&&(exit==null||t+(i-1)*24*hour<exit)&&initial!=null && number(r.E20)!=null && Number(r.E20)>=initial+2);
    const assessDays=Array.from({length:7},(_,i)=>i+1).filter(d=>t!=null && (exit==null||t+(d-1)*24*hour<exit));
    out("I04",rise>0?"1":initial!=null&&assessDays.length&&assessDays.every(d=>number(series[d]?.E20)!=null)?"0":"");
    out("I04day",rise>0?rise:"");
    if(rise>0){
      const a=at24.E19.split(" / ").map(Number),b=series[rise].E19.split(" / ").map(Number);
      out("I04parts",["Hô hấp","Đông máu","Gan","Tuần hoàn","Thần kinh","Thận"].filter((_,i)=>b[i]>a[i]).join(", "));
    }else out("I04parts","");
    const hasMrsa=t!=null && (v.I08||[]).some(r=>{const at=instant(r.taken);return at!=null && at>t && at<=Math.min(t+720*hour,exit??Infinity);});
    out("I07",[v.I02,v.I03,v.I04].includes("1")||hasMrsa?"1":[v.I02,v.I03,v.I04].every(x=>x==="0") && v.I08done==="1"?"0":"");
    out("J14",[v.J12,v.J13].includes("1")?"1":v.J12==="0"&&v.J13==="0"?"0":"");
    const pos=[["J12","J12at"],["J13","J13at"]].filter(([k])=>v[k]==="1").map(([,at])=>v[at]);
    out("J14at",pos.length&&pos.every(x=>instant(x)!=null)?pos.sort()[0]:"");
    const stay=(a,b)=>{const n=number(hours(a,b));return n==null?"—":fmt(n/24)+" ngày";};
    out("K14",instant(v.K02)!=null||exit!=null?"ICU "+stay(v.A06,v.K02)+" · viện "+stay(v.A05,v.K06):"");
    const kind=(x,alive,death)=>alive.includes(x)?"ra sống":death.includes(x)?"biến cố cạnh tranh":"khác/chưa xác định";
    out("K15",t!=null&&(instant(v.K02)!=null||exit!=null)?"ICU "+(v.K01==="1"?stay(v.D10,v.K02)+" ("+kind(v.K03,["1","2"],["3","4"])+")":"ngoài tập/chưa rõ")+" · viện "+stay(v.D10,v.K06)+" ("+kind(v.K07,["1"],["2","3"])+")":"");
    const infection28=pos.some(x=>instant(x)!=null&&t!=null&&instant(x)>=t&&instant(x)<=t+672*hour)?"1":
      v.J14==="0"||(v.J14==="1"&&pos.every(x=>instant(x)!=null&&t!=null&&instant(x)>t+672*hour))?"0":"";
    out("K16",has(v.K11,["3","4"])?"5":has(v.K11,["1","2"])&&v.H06==="1"&&has(v.H11confirm,["0","1"])&&infection28?1+Number(v.H11confirm)+2*Number(infection28):"");
    return v;
  }
  return {derive,sofa,instant};
})();
if(typeof module!=="undefined")module.exports=CRFCalc;
