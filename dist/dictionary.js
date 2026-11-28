"use strict";
const Dictionary = (() => {
  function sections(schema) {
    return schema.sections.flatMap(s=>s.groups.filter(g=>!g.legacy));
  }
  function sources(table, v) {
    if(table.source==="review")return [v.review1,v.review2].filter(Boolean);
    return table.source?v[table.source]||[]:[v];
  }
  function originalUnit(value, unit, factor) {
    if (unit==="NA" || unit==="UNK") return unit;
    if (unit!=="mgdl" || !Number.isFinite(Number(value))) return value;
    return String(Math.round(Number(value)*factor*100)/100);
  }
  function tables(schema, v) {
    const groups=sections(schema);
    const fieldsBySource=new Map(groups.filter(g=>g.key).map(g=>[g.key,g.fields]));
    fieldsBySource.set("review",schema.review);
    const scalars=groups.filter(g=>!g.key).flatMap(g=>g.fields);
    const result={};
    for(const [name,table] of Object.entries(schema.dictionary.tables)){
      const fields=fieldsBySource.get(table.source)||scalars;
      const records=name==="sangloc"||v.S13==="1"&&v.S11==="1"?sources(table,v):[];
      result[name]=records.filter(r=>!(name==="docthan"&&r.used==="0")).map((r,i)=>{
        const row=name==="sangloc"?{}:{study_id:v.S14||""};
        for(const [column,key] of Object.entries(table.fields)){
          const f=fields.find(f=>f.id===key);
          let value=key==="#"?String(i+1):r[key]??"";
          if(name==="sangloc"&&column==="study_id"&&v.S13!=="1")value="";
          if(name==="lamsang"&&i>=3&&["2","3"].includes(r.ls_tinhtrang)&&
            !["ls_moc","ls_tinhtrang","e01_moc_dt"].includes(column))value=f?.type==="auto"?"":"NA";
          if(value!=="" && !["NA","UNK"].includes(value)){
            if(f?.dictionaryType==="d"&&typeof value==="string")value=value.slice(0,10);
            if(column==="dt_thuoc"&&Object.hasOwn(f.options,value))value=String(Object.keys(f.options).indexOf(value)+1);
            if(["h01_donvi","cr_donvi"].includes(column))value=({umol:"1",mgdl:"2"})[value]||value;
            if(column==="h03_cr_truoc")value=originalUnit(value,r.H03unit,88.4);
            if(column==="e07_bili")value=originalUnit(value,r.E07unit,17.1);
            if(column==="e15_cr")value=originalUnit(value,r.E15unit,88.4);
            if(column==="e17_lactat")value=originalUnit(value,r.E17unit,1/9.008);
          }
          if(f?.type==="multi"){
            const selected=String(value).split(",");
            for(const option of Object.keys(f.options))row[column+"___"+option]=!value?"":value==="UNK"||value==="NA"?value:String(Number(selected.includes(option)));
          }else if(column==="i04_tp"){
            const parts=["Hô hấp","Đông máu","Gan","Tuần hoàn","Thần kinh","Thận"];
            parts.forEach((part,j)=>{row[column+"___"+(j+1)]=value?String(Number(value.split(", ").includes(part))):"";});
          }else{
            if((f?.dictionaryType==="r"||f?.dictionaryType==="yn")&&["UNK","NA"].includes(value)){
              const code=value==="UNK"?"9":"8";
              // Some categorical fields use 8 or 9 for actual clinical categories.
              if(!Object.hasOwn(f.options||{},code)||/không rõ|không áp dụng|chưa xác định|chưa rõ|không ghi|thiếu/i.test(f.options[code]))value=code;
            }
            row[column]=value;
          }
        }
        return row;
      });
    }
    return result;
  }
  function numericIssue(f,r,advisory=false){
    const raw=r[f.id];
    if(!raw||["NA","UNK"].includes(raw)||f.type!=="number")return "";
    let value=Number(raw);
    if(!Number.isFinite(value)||(f.dictionaryType==="int"&&!Number.isInteger(value)))return "Cần nhập số hợp lệ.";
    let bounds=f.bounds;
    if(["E15","E07","E17","H01","value"].includes(f.id)){
      const unit=r[f.id==="value"?"unit":f.id+"unit"];
      if(unit==="mgdl")value*=f.id==="E07"?17.1:f.id==="E17"?1/9.008:88.4;
      if(["H01","value"].includes(f.id)&&unit&&["umol","mgdl"].includes(unit))bounds=[10,2500];
    }
    if(advisory){
      if(["H01","value"].includes(f.id)&&f.warnBounds&&!r.unit&&!r.H01unit&&f.name!=="nd_kq")return "";
      const [low,high]=f.warnBounds||[];
      return low!=null&&value<low||high!=null&&value>high?"Giá trị bất thường theo từ điển. Đối chiếu với hồ sơ gốc và ghi kết quả ở Q07.":"";
    }
    return bounds&&(value<bounds[0]||value>bounds[1])?"Ngoài giới hạn "+bounds.join("–")+" của từ điển (đơn vị chuẩn).":"";
  }
  function errors(schema,v){
    const issues=[];
    for(const g of sections(schema)){
      const rows=g.key?v[g.key]||[]:[v];
      rows.forEach((r,i)=>g.fields.forEach(f=>{
        const error=numericIssue(f,r);
        if(error)issues.push([f.name||f.id,g.key?"dòng "+(i+1):"",error].filter(Boolean).join(" · "));
      }));
    }
    if(v.S14 && !/^VAN-\d{3}$|^NC-[A-F0-9]{12}$/.test(v.S14))issues.push("Mã nghiên cứu cần có dạng VAN-000.");
    return issues;
  }
  return {tables,numericIssue,errors};
})();
if(typeof module!=="undefined")module.exports=Dictionary;
