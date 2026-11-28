"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {derive}=require("../dist/calculations.js");
const {tables,errors}=require("../dist/dictionary.js");
const schema=require("../dist/crf.json");
const initial={E02:"80",E03:"50",E05:"3",E06:"90",E07:"40",E09:"1",E10:"0.08",E14:"13",E15:"180"};
function patient(){
  return {S11:"1",S13:"1",S14:"VAN-001",S02:"2026-12-01T08:00",D:[{D01:"2026-12-03T14:00",
    D02a:"1",D02b:"1",D02c:"1",D02d:"1",D03:"1",D04:"1",D05:"1"}],
    H01unit:"umol",H02:"1",H04:"0",H05:"0",H16:"0",H17at:"2026-12-18T14:00"};
}
function profile(fields){const v=patient();v.E=[fields];derive(v,"NC-000000000001");return tables(schema,v).lamsang[0];}
test("SOFA A · P/F 160, sáu thành phần và tổng 13",()=>{
 const p=profile({...initial});assert.equal(p.ls_pf,"160");
 assert.deepEqual(["sofa_hh","sofa_dm","sofa_gan","sofa_th","sofa_tk","sofa_than"].map(k=>p[k]),["3","2","2","3","1","2"]);assert.equal(p.e20_sofa,"13");
});
test("SOFA B · không hỗ trợ, hô hấp 2 và tổng 12",()=>{
 const p=profile({...initial,E05:"0"});assert.equal(p.sofa_hh,"2");assert.equal(p.e20_sofa,"12");
});
test("SOFA C · P/F 452 và tổng 1",()=>{
 const p=profile({E02:"95",E03:"21",E05:"0",E06:"210",E07:"15",E08:"65",E09:"0",E14:"15",E15:"95"});
 assert.equal(Math.round(Number(p.ls_pf)),452);assert.equal(p.e20_sofa,"1");
});
test("SOFA D · thiếu bilirubin",()=>{
 const p=profile({...initial,E07:""});assert.equal(p.sofa_gan,"");assert.equal(p.sofa_nmiss,"1");assert.equal(p.e20_sofa,"");
});
function kidney(base,value,prior){
 const v=patient();v.H01=String(base);
 v.H08=prior?[{at:"2026-12-04T16:00",value:String(prior),unit:"umol"}]:[];
 v.H08.push({at:"2026-12-05T08:00",value:String(value),unit:"umol"});derive(v,"NC-000000000001");
 return {row:tables(schema,v).creat.at(-1),summary:v};
}
for(const [n,base,value,prior,delta,ratio,stage] of [
 [1,80,125,95,"30","1.56","1"],[2,80,170,null,"","2.13","2"],
 [3,100,360,null,"","3.6","3"],[4,200,225,205,"20","1.13","0"]]){
 test("AKI "+n+" · so mức tăng, tỷ lệ, giai đoạn và H11",()=>{
   const {row,summary}=kidney(base,value,prior);
   assert.equal(row.cr_tang48,delta);assert.equal(row.cr_tile,ratio);assert.equal(row.cr_gd,stage);
   assert.equal(row.cr_aki,stage==="0"?"0":"1");assert.equal(summary.H11,row.cr_aki);assert.equal(summary.H11confirm,undefined);
 });
}
test("Đơn vị · giữ giá trị gốc và quy đổi 2 mg/dL",()=>{
 const v=patient();v.H01="2";v.H01unit="mgdl";v.H08=[{at:"2026-12-05T08:00",value:"2",unit:"mgdl"}];derive(v,"NC-000000000001");
 const out=tables(schema,v);assert.equal(out.than[0].h01_nen_umol,"176.8");
 assert.equal(out.creat[0].cr_kq,"2");assert.equal(out.creat[0].cr_donvi,"2");assert.equal(out.creat[0].cr_umol,"176.8");
});
test("Thời gian · 54 giờ đến T0 và T24 lúc 14:00 ngày 04/12",()=>{
 const v=patient();derive(v,"NC-000000000001");assert.equal(v.D08,"54");assert.equal(v.D10,"2026-12-04T14:00");assert.equal(v.E[9].E01,"2026-12-11T14:00");
});
test("Xếp hạng · còn sống, biến chứng có, AKI xác nhận không, mức 3",()=>{
 const v={...patient(),H01:"80",K11:"1",J12:"1",H11confirm:"0"};derive(v,"NC-000000000001");
 assert.equal(v.K16,"3");assert.equal(v.k11_tv28,"0");
});
test("Chuyển hồ sơ v2, đếm 10 mốc, giữ T24 và nhật ký độc lập",()=>{
 const v={...patient(),E:[{},{},{E15:"50"}],I01:[{E15:"80"},{E15:"99",E14:"9"}]};
 derive(v,"NC-000000000001");assert.equal(v.E[2].E15,"50");assert.equal(v.E[3].E15,"99");v.E[3].E15="100";derive(v,"NC-000000000001");
 assert.equal(v.E[3].E15,"100");assert.equal(v.I01[1].E15,"99");assert.equal(v.E.length,10);assert.equal(v.E[3].E14,"9");
 v.C=[{C02:"2026-12-01T14:00",Cinc:"UNK"},{C02:"2026-12-01T14:00",Cinc:"2026-12-02T14:00"}];derive(v,"NC-000000000001");assert.deepEqual(v.C.map(r=>r.C10),["48","24"]);
 const out=tables(schema,v);assert.equal(out.lamsang.length,10);assert.equal(out.lamsang[3].e14_gcs,"9");assert.equal(out.lamsang[3].study_id,"VAN-001");
});
test("Mã thiếu, ca sàng lọc, nhóm 0 và tình trạng sống ngày 28",()=>{
 const v={...patient(),A11:"9",A08:"UNK",A02:"UNK",K11:"9",G07:"2"};derive(v,"NC-000000000001");
 const out=tables(schema,v);assert.equal(out.nen[0].a08_ckd,"9");assert.equal(out.nen[0].a02_tuoi,"UNK");assert.equal(out.nen[0].a11_onhiem,"9");
 assert.equal(v.G08,"0");assert.equal(v.K16,"5");assert.equal(v.k11_tv28,undefined);
 delete v.K11;derive(v,"NC-000000000001");assert.equal(v.K16,undefined);
 v.S13="2";assert.deepEqual(tables(schema,v).lamsang,[]);assert.equal(tables(schema,v).sangloc[0].study_id,"");
});
test("Giới hạn số và đơn vị",()=>{
 assert.equal(errors(schema,{A02:"15"}).length,1);
 assert.equal(errors(schema,{E:[{E15:"2",E15unit:"mgdl"}]}).length,0);
 assert.equal(errors(schema,{E:[{E14:"9.5"}]}).length,1);
});
test("Xuất CSV toàn sổ, bắt trùng mã, giữ tệp đã có",()=>{
 const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
 const {exportCohort}=require("../xuat-bang.cjs");
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"dict-qa-"));const out=path.join(dir,"ket-qua");
 try{
   const make=id=>fs.writeFileSync(path.join(dir,id+".json"),JSON.stringify({version:3,case:id,values:{...patient(),S01:"1",Q07:"=1+2"}}));
   make("NC-000000000001");assert.equal(exportCohort(dir,out),1);assert.ok(fs.readFileSync(path.join(out,"hoantat.csv"),"utf8").includes("'=1+2"));
   assert.throws(()=>exportCohort(dir,out),/exist/i);
   make("NC-000000000002");assert.throws(()=>exportCohort(dir,path.join(dir,"second")),/Trùng S01/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
