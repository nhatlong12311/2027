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
    return Number.isFinite(n) && new Date(n).toISOString().slice(0,16)===x ? n : null;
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
      if(support!=null){
        resp=pf>=400?0:pf>=300?1:pf>=200?2:support>=2?(pf<100?4:3):support===1&&pf<200?null:2;
      }
    }
    const p=n("E06"), b=n("E07"), map=n("E08"), g=n("E14"), cr=n("E15"), u=n("E16");
    const plate=p==null?null:p<20?4:p<50?3:p<100?2:p<150?1:0;
    const liver=b==null?null:b>204?4:b>=102?3:b>=33?2:b>=20?1:0;
    const neuro=!Number.isInteger(g)||g<3||g>15?null:g<6?4:g<10?3:g<13?2:g<15?1:0;
    const creat=cr==null?null:cr>440?4:cr>=300?3:cr>=171?2:cr>=110?1:0;
    const urine=u==null?null:u<200?4:u<500?3:0;
    const renal=creat==null||["1","2"].includes(r.E18)?null:Math.max(creat,urine??0);
    const nor=n("E10"), epi=n("E11"), dop=n("E12");
    let cv=null;
    if(r.E09==="0")cv=map==null?null:map<70?1:0;
    if(r.E09==="1"){
      if(nor>0.1||epi>0.1||dop>15)cv=4;
      else if(nor>0||epi>0||dop>5)cv=3;
      else if(dop>0||r.E13==="1")cv=2;
    }
    const scores=[resp,plate,liver,cv,neuro,renal];
    const missing=scores.filter(x=>x==null).length;
    return {scores,missing,pf:pa!=null&&fi>=21&&fi<=100?pa/(fi/100):null,
      parts:scores.map(x=>x??"—").join(" / "),total:missing?"":String(scores.reduce((a,b)=>a+b,0))};
  }
  const sum = (rows,k) => rows.length>0 && rows.every(r=>has(r[k],["0","1"])) ? String(rows.filter(r=>r[k]==="1").length) : "";
  const fmt = n=>String(Math.round(n*100)/100);
  function derive(v,id) {
    const enrolled=v.S13==="1" && v.S11==="1";
    const out=(k,value)=>{if(value==null||value==="")delete v[k];else v[k]=String(value);};
    out("A01",enrolled?v.S14:"");
    const start=v.B01||v.S02, startMs=instant(start);
    out("A12",has(v.A11,["1","2","3"])?"1":number(v.A11)>=4?"0":"");
    out("B09",v.B07==="1"?hours(start,v.B06):"");out("B10",hours(start,v.B05));
    const visits=v.D||[], good=[];
    for(const r of visits){
      const criteria=["D02a","D02b","D02c","D02d"].map(k=>r[k]);
      r.d02_tc1=criteria.includes("0")?"0":criteria.every(x=>x==="1")?"1":criteria.some(Boolean)?"9":r.D02||"";

      const values=["d02_tc1","D03","D04","D05"].map(k=>r[k]);
      r.D06=values.includes("0")?"0":values.every(x=>x==="1")?"1":"";
      const elapsed=number(hours(start,r.D01));
      if(r.D06==="1"&&elapsed!==null&&elapsed>=48&&elapsed<=72)good.push(r.D01);
    }
    const earliest=good.sort()[0], verified=number(hours(start,v.D07confirmed));
    const verifiedEarlier=earliest && v.D07source?.trim() && verified!=null && verified>=48 && verified<=72 && v.D07confirmed<=earliest;
    out("D07",verifiedEarlier?v.D07confirmed:earliest);out("D08",hours(start,v.D07));
    const t0=instant(v.D07), t=t0==null?null:t0+24*hour;
    out("D10",iso(t));out("D09",t0==null?"":(new Date(t0).getUTCDay()||7));
    for(const r of v.C||[])r.C10=hours(instant(r.Cinc)!=null?r.Cinc:r.C02,v.D07);
    out("C20",hours(v.C17,v.D07));
    const labs=v.E||(enrolled?(v.E=[]):[]);
    if(enrolled){
      while(labs.length<10){
        const i=labs.length;
        labs.push(i>=3?{...(v.I01?.[i-2]||{})}:{});
      }
    }
    const [first={},at0={},at24={}]=labs;
    const parts=["sofa_hh","sofa_dm","sofa_gan","sofa_th","sofa_tk","sofa_than"];
    labs.forEach((r,i)=>{
      r.E01=([start,v.D07,v.D10][i] || (i>=3&&t!=null?iso(t+(i-2)*24*hour):""));
      const inactive=i>=3 && ["2","3"].includes(r.ls_tinhtrang);
      const score=sofa(inactive?{}:r);
      r.ls_pf=score.pf==null?"":fmt(score.pf);
      parts.forEach((k,j)=>{r[k]=String(score.scores[j]??"");});
      r.sofa_nmiss=String(score.missing);
      r.E19=score.parts;r.E20=score.total;
      r.ls_sofa_tang=i>=3&&r.E20!==""&&number(at24.E20)!=null?String(Number(r.E20)-Number(at24.E20)):"";
    });
    out("E21",number(first.E20)!=null && number(at0.E20)!=null?Number(at0.E20)-Number(first.E20):"");
    function newFlag(key,target){
      return unknown(first[key])||unknown(at0[key])?"":first[key]!==target&&at0[key]===target?"1":"0";
    }
    out("E22",newFlag("E05","3"));out("E23",newFlag("E09","1"));
    const measurements=(v.H08||[]).map(r=>({time:instant(r.at),value:number(r.value),unit:r.unit})).filter(r=>r.time!=null && r.value>0 && has(r.unit,["umol","mgdl"])).map(r=>({time:r.time,cr:r.value*(r.unit==="mgdl"?88.4:1)})).sort((a,b)=>a.time-b.time);
    const before=measurements.filter(r=>t0!=null && r.time<=t0);
    const nearFirst=startMs==null?null:before.reduce((a,b)=>!a||Math.abs(b.time-startMs)<Math.abs(a.time-startMs)?b:a,null);
    const nearT0=before.at(-1);
    out("E24",nearFirst&&nearT0&&nearFirst.time<nearT0.time?fmt(nearT0.cr-nearFirst.cr):"");
    out("G08",v.G07==="1"?"1":v.G07==="2"?"0":"");
    const late=number(hours(v.D10,v.G13));
    out("G14",v.G07!=="2"?"":late!=null?Number(late<=48):v.G13==="NA"?"0":"");
    out("G16",v.G07==="1"&&hours(v.D10,v.G15)!==""?v.G15:v.G14==="1"?v.G13:"");
    const days=v.Mdays||[];
    const midnight=startMs==null?null:Math.floor(startMs/(24*hour))*24*hour;
    days.forEach((r,i)=>{
      r.day=midnight==null?"":iso(midnight+i*24*hour).slice(0,10);
      r.nk_sau_t24=t==null||midnight==null?"":String(i+(midnight/(24*hour))-Math.floor(t/(24*hour)));
      const flags=[r.v,r.l,r.t,r.other];
      r.nk_batky=flags.includes("1")?"1":flags.every(x=>x==="0")?"0":"";
    });
    const dischargeTime=instant(v.K06);
    const afterDischarge=i=>midnight!=null && dischargeTime!=null && midnight+i*24*hour>=dischargeTime;
    out("M01",days.length===14?sum(days.map((r,i)=>afterDischarge(i)&&!r.v?{...r,v:"0"}:r),"v"):"");
    const daily7=days.filter(r=>r.nk_sau_t24!==""&&Number(r.nk_sau_t24)>=1&&Number(r.nk_sau_t24)<=7);
    const countWeek=k=>daily7.length===7?sum(daily7,k):"";
    out("M02",countWeek("nk_batky"));out("m03_ngay_line7",countWeek("l"));out("m03_ngay_teico7",countWeek("t"));
    out("M03",v.m03_ngay_line7!=null&&v.m03_ngay_teico7!=null?v.m03_ngay_line7+" / "+v.m03_ngay_teico7:"");
    const re=number(hours(v.B05,v.M04at));out("M05",v.M04==="1"&&re!=null?fmt(re/24):"");
    const obs=instant(v.M06), exit=instant(v.K06);
    const lastSeen=Math.max(...[exit,instant(v.K08),instant(v.K13at),instant(v.M08seen)].filter(x=>x!=null));
    out("M08",obs!=null&&lastSeen>=obs&&(exit==null||exit>=obs)?fmt(Math.min(7,((exit??lastSeen)-obs)/(24*hour))) :"");
    const exclusions=[];
    if(v.H04==="1")exclusions.push("AKI tại T24");
    if(has(v.H05,["1","2"]))exclusions.push("Đang thay thế thận");
    if(has(v.H02,["9","UNK"]))exclusions.push("Chưa xác định creatinin nền");
    const base=number(v.H01),baseCr=base>0 && has(v.H01unit,["mgdl","umol"])?base*(v.H01unit==="mgdl"?88.4:1):null;
    out("H06",exclusions.length?"0":v.H04==="0"&&v.H05==="0"&&has(v.H02,["1","2"])&&baseCr!=null?"1":"");
    out("h01_nen_umol",baseCr==null?"":fmt(baseCr));
    out("H07",v.H06!=="0"?"":has(v.H05,["1","2"])?"2":has(v.H02,["9","UNK"])?"3":"1");
    const renalEnd=instant(v.H17at);
    const limit=t==null?null:Math.min(t+336*hour,renalEnd??Infinity,exit??Infinity);
    const observed=measurements.filter(r=>limit!=null && r.time>t && r.time<=limit);
    out("H09",t!=null && (observed.length||renalEnd!=null)?observed.length:"");
    const last=observed.at(-1);
    out("h18_cr_cuoi",last?fmt(last.cr):"");out("h18_dt",last?iso(last.time):"");
    const fixed=[2,3,7,14].map(d=>{
      const target=t+d*24*hour;
      const reached=limit!=null && target<=Math.min(limit,renalEnd??last?.time??0);
      const nearest=reached?observed.reduce((a,b)=>!a||Math.abs(b.time-target)<Math.abs(a.time-target)?b:a,null):null;
      out("h10_cr_n"+d,nearest?fmt(nearest.cr):"");
      return d+" → "+(nearest?fmt(nearest.cr):"—");
    });
    out("H10",observed.length?fixed.join(" · ")+" µmol/L":"");
    const rrt=instant(v.H16at),rrtHit=limit!=null&&v.H16==="1"&&rrt!=null&&rrt>t&&rrt<=limit;
    let aki=rrtHit;
    for(const r of v.H08||[]){
      const time=instant(r.at),value=number(r.value);
      const cr=value>0&&has(r.unit,["mgdl","umol"])?value*(r.unit==="mgdl"?88.4:1):null;
      const prior=measurements.filter(p=>time!=null&&p.time<time&&p.time>=time-48*hour);
      const low=prior.length?Math.min(...prior.map(p=>p.cr)):null;
      const delta=cr==null||low==null?null:cr-low, ratio=cr!=null&&baseCr>0?cr/baseCr:null;
      const window=time!=null&&limit!=null&&time>t&&time<=limit;
      const hit=delta!=null&&delta>=26.5-1e-8||ratio!=null&&ratio>=1.5;
      const knownNegative=ratio!=null && delta!=null;
      const flag=!window||cr==null||v.H06!=="1"?"":hit?"1":knownNegative?"0":"";
      r.cr_umol=cr==null?"":fmt(cr);r.cr_min48=low==null?"":fmt(low);
      r.cr_tang48=delta==null?"":fmt(delta);r.cr_tile=ratio==null?"":fmt(ratio);
      r.cr_aki=flag;r.cr_gd=flag==="1"?String(ratio>=3||cr>=353.6?3:ratio>=2?2:1):flag;
      if(flag==="1")aki=true;
    }
    out("H11",v.H06!=="1"?"":aki?"1":(v.H08||[]).some(r=>r.cr_aki==="0")&&renalEnd!=null&&v.H16==="0"?"0":"");
    const series=labs.slice(2);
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
    const duration=(a,b)=>{const x=number(hours(a,b));return x==null?"":fmt(x/24);};
    out("k14_icu_ngay",duration(v.A06,v.K02));out("k14_vien_ngay",duration(v.A05,v.K06));
    out("k15_icu_tg",v.K01==="1"?duration(v.D10,v.K02):"");out("k15_vien_tg",duration(v.D10,v.K06));
    out("k15_icu_bc",v.K01==="1"?({"1":1,"2":1,"3":2,"4":2,"6":3,"7":0})[v.K03]:"");
    out("k15_vien_bc",({"1":1,"2":2,"3":2,"4":3,"6":0})[v.K07]);
    out("k11_tv28",has(v.K11,["3","4"])?"1":has(v.K11,["1","2"])?"0":"");
    out("K16",has(v.K11,["3","4","9","UNK"])?"5":has(v.K11,["1","2"])&&v.H06==="1"&&has(v.H11confirm,["0","1"])&&has(v.J14,["0","1"])?1+Number(v.H11confirm)+2*Number(v.J14):"");
    out("f01_pip",unknown(v.F01)?"":Number(v.F01==="1"));
    out("q06_thieu_hc",enrolled?[v.E21,at0.E20,at0.E09,at0.E05,at0.E15,v.f01_pip,v.A12].filter(unknown).length:"");
    return v;
  }
  return {derive,sofa,instant};
})();
if(typeof module!=="undefined")module.exports=CRFCalc;
