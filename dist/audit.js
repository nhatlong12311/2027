"use strict";
// These comparisons run on demand during prospective entry. Incomplete forms can be saved.
const Audit = (() => {
  const ms=x=>CRFCalc.instant(x), hour=3600000;
  const missing=x=>x==null||["","NA","UNK"].includes(x);
  const set=x=>!missing(x);
  const num=x=>set(x)?Number(x):NaN;
  const knownTime=x=>ms(x)!=null;
  const between=(x,a,b,open=false)=>knownTime(x)&&a!=null&&b!=null&&(open?ms(x)>a:ms(x)>=a)&&ms(x)<=b;
  function check(schema,v) {
    const errors=[];
    const flag=(id,why)=>errors.push(id+" · "+schema.checks[id][1]+" · "+why);
    const enrolled=v.S13==="1", t=ms(v.D10), t0=ms(v.D07), start=ms(v.B01||v.S02);
    const deadline=h=>t==null?null:t+h*hour;
    const visits=v.D||[],labs=v.E||[],cult=v.C||[],days=v.Mdays||[],renal=v.H08||[],base=labs[2]||{};
    if(!v.S01||enrolled&&(!v.S14||v.S14!==v.A01))flag("R01","Kiểm tra số thứ tự sàng lọc và mã nghiên cứu của ca.");
    if(enrolled&&Object.entries({S03:"1",S04:"1",S05:"1",S06:"1",S08:"0",S09:"0",S10:"1",S11:"1"}).some(([k,x])=>v[k]!==x))flag("R02","Đối chiếu S03–S11 trước khi đưa ca vào đoàn hệ.");
    if(!enrolled)return errors;
    if(v.A05>v.A06||knownTime(v.A05)&&start!=null&&start<ms(v.A05)-168*hour)flag("R03","Kiểm tra giờ vào viện, vào ICU và liều đầu.");
    if(start!=null&&(t0!=null&&(t0<start+48*hour||t0>start+72*hour)||visits.some(r=>r.D01&&!between(r.D01,start+48*hour,start+72*hour))))flag("R04","Mốc rà soát hoặc T0 nằm ngoài giờ 48–72.");
    if(!visits.some(r=>r.D06==="1"&&t0!=null&&ms(r.D01)>=t0))flag("R05","Cần lần rà soát đạt cả bốn tiêu chí để xác định T0.");
    if(visits.some(r=>r.D04c==="3"&&r.D04!=="0"))flag("R06","Đối chiếu tiêu chí 3 khi bác sĩ ghi nhận xấu đi.");
    if(t0!=null&&cult.some(r=>["1","5"].includes(r.C13)&&r.C14==="1"&&[r.C08,r.C09].some(x=>knownTime(x)&&ms(x)<=t0)))flag("R07","Có kết quả tác nhân cần vancomycin trước T0. Kiểm tra S08.");
    if(t0!=null&&[v.C17,...cult.flatMap(r=>[r.C02,r.C08])].some(x=>knownTime(x)&&ms(x)>t0))flag("R08","Kiểm tra thời điểm bệnh phẩm và kết quả dùng để xét T0.");
    if(start!=null&&[v.B05,v.B06].some(x=>knownTime(x)&&ms(x)<start)||v.B07==="0"&&v.B06!=="UNK")flag("R09","Đối chiếu giờ liều cuối, y lệnh ngừng và tình trạng xác minh.");
    if(v.G07==="1"&&(v.G06!=="1"||!between(v.G06at,t0,t)||!knownTime(v.B06)||ms(v.B06)>t))flag("R10","Nhóm ngừng sớm cần y lệnh trong T0–T24 và liều cuối đến T24.");
    if(v.G07==="2"&&!days.some(r=>r.v==="1"&&(num(r.nk_sau_t24)>0||r.nk_sau_t24==="0"&&r.v7==="1"))&&!(v.B04==="1"&&v.Q07?.trim()))flag("R11","Kiểm tra liều sau T24 hoặc ghi kế hoạch tiếp tục khi tạm giữ liều.");
    if(set(v.G07)&&((set(v.W01)&&(v.G07==="4")!==(v.W01==="1"))||([v.W02,v.W03].every(set)&&(v.G07==="5")!==[v.W02,v.W03].includes("1"))))flag("R12","Đối chiếu tình trạng tại T24 với tử vong, chuyển viện hoặc xin về.");
    if(set(v.G10)&&v.G08!=="1"||set(v.G11)&&v.G08!=="0"||t!=null&&[v.G13,v.G15].some(x=>knownTime(x)&&ms(x)<=t))flag("R13","Kiểm tra lý do theo nhóm và giờ đổi chiến lược sau T24.");
    if(labs.slice(0,3).length!==3||labs.slice(0,3).some(r=>![r.E05,r.E09,r.E18].every(set))||t0!=null&&[labs[1]?.E15at,labs[1]?.E17at].some(x=>knownTime(x)&&ms(x)>t0))flag("R14","Ba mốc đầu cần dữ liệu lâm sàng. Kiểm tra giờ lấy số liệu tại T0.");
    const active=labs.filter((r,i)=>i<3||!["2","3"].includes(r.ls_tinhtrang)&&Object.keys(r).some(k=>/^E(0[2-9]|1[0-8])$/.test(k)));
    if(active.some(r=>{const doses=[r.E10,r.E11,r.E12];return r.E09==="1"&&!(doses.some(x=>num(x)>0)||[r.E13,r.E13vas].includes("1"))||r.E09==="0"&&(doses.some(set)||[r.E13,r.E13vas].includes("1"));}))flag("R15","Đối chiếu tình trạng dùng vận mạch với liều đã ghi.");
    if(active.some(r=>(set(r.E02)||set(r.E04))&&!set(r.E03)||r.E05==="3"&&(!(num(r.E03)>=21)||![r.E02,r.E04].some(set))))flag("R16","Kiểm tra FiO₂ và nguồn đo oxy.");
    if(v.A09==="1"&&(v.H05!=="1"||active.some(r=>r.E18!=="1")))flag("R17","Đối chiếu lọc máu chu kỳ giữa Phiếu 1, 5 và 10.");
    if(active.some(r=>{const end=ms(r.E01);if(end==null||!set(r.E15))return false;const values=renal.filter(m=>between(m.at,end-24*hour,end,true)&&set(m.cr_umol)).map(m=>num(m.cr_umol));return values.length&&Math.abs(Math.max(...values)-num(r.E15)*(r.E15unit==="mgdl"?88.4:1))>0.1;}))flag("R18","Creatinin của mốc khác giá trị cao nhất trong chuỗi đo 24 giờ.");
    if(renal.some((r,i)=>r.unit==="umol"&&num(r.value)<20||renal.slice(0,i).some(p=>knownTime(r.at)&&knownTime(p.at)&&(p.at===r.at||Math.abs(ms(r.at)-ms(p.at))<=24*hour&&(num(r.cr_umol)>3*num(p.cr_umol)||num(p.cr_umol)>3*num(r.cr_umol))))))flag("R19","Đối chiếu giờ trùng, biến thiên creatinin hoặc đơn vị.");
    if(v.H06==="0"&&set(v.H11confirm)||set(v.H11confirm)&&set(v.H11)&&v.H11!==v.H11confirm&&!v.Q07?.trim())flag("R20","Kiểm tra tập nguy cơ và ghi lý do khi AKI xác nhận khác kết quả tính.");
    if(v.H11confirm==="1"&&(!between(v.H12,t,deadline(336),true)||!set(v.H13)||!set(v.H14)||v.H16==="1"&&v.H14!=="3"))flag("R21","Kiểm tra thời điểm, tiêu chí và giai đoạn của AKI.");
    if(v.I02==="1"){const index=between(v.I02at,t,deadline(168),true)?2+Math.ceil((ms(v.I02at)-t)/(24*hour)):-1;const day=labs[index]||{};
      const lact=r=>num(r.E17)/(r.E17unit==="mgdl"?9.008:1);
      if(day.E09!=="1"||!(lact(day)>2)||base.E09==="1"&&lact(base)>2)flag("R22","Đối chiếu sốc mới với vận mạch và lactat của ngày biến cố và T24.");}
    if(v.I03==="1"&&base.E05==="3")flag("R23","Đã thở máy xâm nhập tại T24. Kiểm tra I03.");
    if(v.J12==="1"&&!between(v.J12at,t,deadline(168),true)||v.J13==="1"&&!(v.I08||[]).some(r=>between(r.taken,t,deadline(720),true)))flag("R24","Đối chiếu cửa sổ biến cố và bệnh phẩm MRSA.");
    if(v.I07==="1"&&(!v.review1||!v.review2)||[v.review1,v.review2].some(r=>r?.J02==="1"))flag("R25","Kiểm tra đủ hai phiếu thẩm định và khai báo biết nhóm.");
    if(days[0]?.v!=="1"||days.some(r=>knownTime(v.K06)&&r.day>v.K06.slice(0,10)&&(r.status==="1"||![r.v,r.l,r.t,r.other].every(x=>x==="0"))))flag("R26","Kiểm tra liều ngày đầu và các dòng nhật ký sau khi ra viện.");
    if(v.M04==="1"&&(!knownTime(v.B05)||!knownTime(v.M04at)||v.M04at<=v.B05)||v.B08==="5"&&v.K13!=="1")flag("R27","Đối chiếu giờ khởi lại với y lệnh ngừng, và tử vong khi dùng thuốc.");
    if(v.K11==="3"&&(v.K07!=="2"||!between(v.K08,t,deadline(672)))||v.K11==="4"&&(v.K07!=="3"||!between(v.K06,t,deadline(672))))flag("R28","Kiểm tra thời điểm và hình thức tử vong hoặc xin về hấp hối.");
    if(v.K11==="2"&&(v.K07!=="1"||!between(v.K06,t,deadline(672)))||v.K11==="1"&&v.K07!=="6"&&(!knownTime(v.K06)||ms(v.K06)<=deadline(672)))flag("R29","Đối chiếu sống ngày 28 với thời điểm và hình thức ra viện.");
    if(["4","5"].includes(v.K07)&&!["9","UNK"].includes(v.K11)&&v.K12!=="2")flag("R30","Kiểm tra nguồn xác minh sau khi chuyển viện hoặc xin về.");
    if(v.K03==="3"&&(!knownTime(v.K08)||v.K08!==v.K02)||knownTime(v.K02)&&knownTime(v.K06)&&v.K02>v.K06)flag("R31","Kiểm tra giờ rời ICU so với tử vong hoặc ra viện.");
    if(num(v.q06_thieu_hc)>0)flag("R32","Còn thiếu "+v.q06_thieu_hc+" trong 7 biến hiệu chỉnh. Rà soát hằng tháng.");
    return errors;
  }
  return {check};
})();
if(typeof module!=="undefined")module.exports=Audit;
