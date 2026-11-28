"use strict";
// Export the coded records in this checkout into a new directory.
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {derive}=require("./dist/calculations.js");
const {tables}=require("./dist/dictionary.js");
const schema=require("./dist/crf.json");

function cell(value){
  const s=String(value??"");
  // Excel may interpret free text beginning with a formula marker when it opens CSV.
  const text=/^[\s]*[=+@-]/.test(s)&&!/^[-+]?\d+(\.\d+)?$/.test(s)?"'"+s:s;
  return '"'+text.replaceAll('"','""')+'"';
}
function exportCohort(input,output){
  const tableNames=Object.keys(schema.dictionary.tables);
  const cohorts=Object.fromEntries(tableNames.map(name=>[name,[]]));
  const seen=new Map();
  for(const file of fs.readdirSync(input).filter(f=>/^NC-[A-F0-9]{12}\.json$/.test(f)).sort()){
    const record=JSON.parse(fs.readFileSync(path.join(input,file),"utf8"));
    if(file!==record.case+".json"||![1,2,3].includes(record.version))throw Error("Sai mã hoặc phiên bản của "+file);
    const v=record.values;
    if(record.version===1&&!v.S01)throw Error("Mở và đối chiếu phiếu phiên bản 1 trước khi xuất: "+record.case);
    const enrolled=v.S13==="1"&&v.S11==="1";
    for(const [k,value] of [["S01",v.S01],["S14",enrolled?v.S14:null]]){
      if(k==="S14"&&!enrolled)continue;
      if(!value||["NA","UNK"].includes(value))throw Error("Thiếu "+k+" ở "+record.case);
      const id=k+"/"+(k==="S01"?String(Number(value)):value);
      if(seen.has(id))throw Error("Trùng "+id+" ở "+seen.get(id)+" và "+record.case);
      seen.set(id,record.case);
    }
    derive(v,record.case);
    const data=tables(schema,v);
    for(const name of tableNames)cohorts[name].push(...data[name]);
  }
  if(!cohorts.sangloc.length)throw Error("Chưa tìm thấy phiếu NC trong thư mục dữ liệu.");
  const parent=path.dirname(path.resolve(output));
  const staging=fs.mkdtempSync(path.join(parent,".xuat-icu-"));
  try{
    for(const [name,rows] of Object.entries(cohorts)){
      if(!rows.length)continue;
      const keys=Object.keys(rows[0]);
      const lines=[keys.map(cell).join(","),...rows.map(row=>keys.map(k=>cell(row[k])).join(","))];
      fs.writeFileSync(path.join(staging,name+".csv"),"\uFEFF"+lines.join("\r\n")+"\r\n",{mode:0o600});
    }
    fs.mkdirSync(output,{mode:0o700});
    try{fs.renameSync(staging,output);}catch(e){fs.rmdirSync(output);throw e;}
  }finally{fs.rmSync(staging,{force:true,recursive:true});}
  return cohorts.sangloc.length;
}
if(require.main===module){
  try{
    const output=process.argv[2]||path.join(os.tmpdir(),"vancomycin-"+Date.now());
    const count=exportCohort(path.join(__dirname,"vancomycin-icu","ca"),output);
    console.log("Đã xuất "+count+" đợt sàng lọc vào "+path.resolve(output));
  }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={exportCohort};
