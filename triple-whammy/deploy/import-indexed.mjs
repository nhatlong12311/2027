// Hospital-only immutable snapshot. Never copy the SQLite file or its inbox into static assets.
import {createReadStream} from 'node:fs';
import {readFile,mkdtemp,mkdir,link,rm,lstat,chmod} from 'node:fs/promises';
import {join,resolve,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {parseCSV,codeOk} from '../public/schema.mjs';
import {convertFormA,COLUMNS} from '../public/form-a.mjs';
import {analyze,sourceCheck} from '../public/engine.mjs';

const keys={patient:'study_id',encounter:'enc_id',admission:'adm_id',diagnosis:null,prescription:'rx_id',lab:'lab_id',procedure:'proc_id'};
const digest=()=>createHash('sha256');
async function regular(f){
 const s=await lstat(f);
 if(!s.isFile())throw Error('Cần tệp thường, không dùng liên kết.');
 return s.size;
}
// Quote parity is preserved across chunks, including escaped double quotes and CRLF.
export async function* records(stream,hash=digest()){
 const decoder=new TextDecoder('utf-8',{fatal:true});
 let record='',quoted=false;
 for await(const buf of stream){
  hash.update(buf);
  const str=decoder.decode(buf,{stream:true});
  let offset=0;
  for(let i=0;i<str.length;i++){
   const c=str[i];
   if(c==='"')quoted=!quoted;
   if((c==='\r'||c==='\n')&&!quoted){
    record+=str.slice(offset,i);
    if(record.length>4*1024*1024)throw Error('Dòng CSV quá dài.');
    if(record)yield record;
    record='';offset=i+1;
   }
  }
  record+=str.slice(offset);
  if(record.length>4*1024*1024)throw Error('Dòng CSV quá dài.');
 }
 record+=decoder.decode();
 if(quoted)throw Error('Thiếu dấu ngoặc kép.');
 if(record)yield record;
}
function total(target,src){
 for(const [k,v] of Object.entries(src)){
  if(typeof v==='number')target[k]=(target[k]??0)+v;
  else if(v&&typeof v==='object')total(target[k]??={},v);
  else if(typeof v==='boolean')target[k]=v;
 }
}
const empty=x=>['','-97','-98','-99'].includes(x);
export async function indexBatch({input,dir,actor,approval,queryHash,demo=false,batchSize=200}){
 if(!isAbsolute(input)||!isAbsolute(dir)||!codeOk(actor)||!approval?.trim()||!Number.isInteger(batchSize)||batchSize<1)throw Error('Cần cấu hình lô và phê duyệt tại cơ sở.');
 const pub=fileURLToPath(new URL('../public/',import.meta.url));
 if([dir,input].some(p=>(resolve(p)+'/').startsWith(pub)))throw Error('Không được dùng thư mục web.');
 await mkdir(dir,{recursive:true,mode:0o700});
 const work=await mkdtemp(join(dir,'.staging-')),tmp=join(work,'pending.sqlite');
 let db;
 try{
  db=new DatabaseSync(tmp);await chmod(tmp,0o600);
  db.exec('PRAGMA journal_mode=DELETE;PRAGMA synchronous=FULL;PRAGMA temp_store=FILE;PRAGMA cache_size=-8192;BEGIN IMMEDIATE;'+
   'CREATE TABLE source(seq INTEGER PRIMARY KEY,kind TEXT,patient TEXT,original TEXT);'+
   'CREATE TABLE ids(kind TEXT,id TEXT,patient TEXT,PRIMARY KEY(kind,id)) WITHOUT ROWID;'+
   'CREATE TABLE normalized(kind TEXT,id TEXT,patient TEXT,payload TEXT,PRIMARY KEY(kind,id)) WITHOUT ROWID;'+
   'CREATE TABLE metadata(k TEXT PRIMARY KEY,v TEXT);');
  const meta=db.prepare('INSERT INTO metadata VALUES(?,?)');
  const hashes={},headers={};
  async function json(name){
   const f=join(input,name);if(await regular(f)>32*1024*1024)throw Error('A0/A8 quá lớn, cần rà soát.');
   const raw=await readFile(f);
   hashes[name]=digest().update(raw).digest('hex');
   const content=new TextDecoder('utf-8',{fatal:true}).decode(raw);
   meta.run(name,content);
   return JSON.parse(content);
  }
  const a=await json('A0.json'),d=await json('A8.json');
  if(!demo&&(approval!==d.approval_ref||!queryHash||queryHash!==a.query_sha256))throw Error('Tham chiếu A8 hoặc mã truy vấn chưa khớp.');
  if(!demo&&[a.query_ref,d.approval_ref].some(x=>String(x).startsWith('SIM-')))throw Error('Tách riêng nguồn thử.');
  const put=db.prepare('INSERT INTO source(kind,patient,original) VALUES(?,?,?)');
  const idInsert=db.prepare('INSERT INTO ids VALUES(?,?,?)');
  const who=db.prepare('SELECT patient FROM ids WHERE kind=? AND id=?');
  for(const [kind,idcol] of Object.entries(keys)){
   const name=kind+'.csv',path=join(input,name),hash=digest();await regular(path);
   let header,ordinal=0;
   for await(const raw of records(createReadStream(path),hash)){
    ordinal++;
    const [values]=parseCSV(raw+'\n');if(!values)continue;
    if(!header){
     const cols=COLUMNS[kind].split(' ');
     if(values.length!==cols.length||!cols.every(x=>values.includes(x)))throw Error('Sai tiêu đề '+name);
     header=values;headers[kind]=raw;continue;
    }
    if(values.length!==header.length)throw Error('Sai số cột '+name+' dòng '+ordinal);
    const get=k=>values[header.indexOf(k)]?.trim();
    let patient=get('study_id');
    if(kind==='diagnosis'){
     const enc=get('enc_id'),adm=get('adm_id');
     if(empty(enc)===empty(adm))throw Error('A3 phải trỏ đến đúng một lượt.');
     patient=empty(enc)?who.get('admission',adm)?.patient:who.get('encounter',enc)?.patient;
    }
    if(!codeOk(patient)||(kind!=='patient'&&!who.get('patient',patient)))throw Error('Khóa chưa liên kết '+name+' dòng '+ordinal);
    if(idcol){
     const id=get(idcol);if(!codeOk(id))throw Error('Sai khóa '+name+' dòng '+ordinal);
     const exists=who.get(kind,id);
     if(!exists)idInsert.run(kind,id,patient);
     else if(exists.patient!==patient||!['prescription','lab'].includes(kind))throw Error('Trùng khóa '+name+' dòng '+ordinal);
     // Repeated A4/A5 rows of one person are adjudicated by the shared converter.
    }
    put.run(kind,patient,raw);
   }
   if(!header)throw Error('Thiếu tiêu đề '+name);
   hashes[name]=hash.digest('hex');
  }
  const version=digest().update(JSON.stringify({format:1,demo,approval,hashes})).digest('hex');
  db.exec('CREATE INDEX ix_source ON source(patient,seq);CREATE INDEX ix_normalized ON normalized(patient,kind);');
  const next=db.prepare("SELECT id FROM ids WHERE kind='patient' AND id>? ORDER BY id LIMIT ?");
  const fetchRows=db.prepare('SELECT kind,original FROM source WHERE patient=? ORDER BY seq');
  const save=db.prepare('INSERT INTO normalized VALUES(?,?,?,?)');
  let last='',batch=0;
  const summary={version,demo,created:new Date().toISOString(),quality:{},pooled:{},pending:{}};
  for(;;){
   const people=next.all(last,batchSize);if(!people.length)break;
   batch++;
   const texts=Object.fromEntries(Object.entries(headers).map(([k,v])=>[k,v+'\n']));
   for(const {id} of people){
    for(const {kind,original} of fetchRows.iterate(id))texts[kind]+=original+'\n';
    last=id;
   }
   const {data,quality}=convertFormA(texts,a,d,{demo});
   if(batch===1)meta.run('settings',JSON.stringify(data.settings));
   total(summary.quality,quality);total(summary.pending,sourceCheck(data.tables));total(summary.pooled,analyze(data,{demo}));
   for(const [kind,table] of Object.entries(data.tables))for(const r of table){
    if(['reviews','covariates'].includes(kind))r.id=r.id.replace('-', '-'+batch+'-');
    save.run(kind,r.id,r.patient_id||r.id,JSON.stringify(r));
   }
  }
  if(!batch)throw Error('A1 không có dữ liệu.');
  meta.run('headers',JSON.stringify(headers));meta.run('audit',JSON.stringify({actor,approval,hashes}));
  meta.run('summary',JSON.stringify(summary));db.exec('COMMIT');
  if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Lỗi toàn vẹn SQLite.');
  db.close();db=null;
  const target=join(dir,version+'.sqlite');
  try{await link(tmp,target);}catch(e){
   if(e.code!=='EEXIST')throw e;
   const existing=new DatabaseSync(target,{readOnly:true});
   try{
    const stored=JSON.parse(existing.prepare("SELECT v FROM metadata WHERE k='summary'").get().v);
    if(stored.version!==version||existing.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Cần kiểm tra bản đã lưu.');
    return {...stored,reused:true};
   }finally{existing.close();}
  }
  return {...summary,reused:false};
 }finally{
  db?.close();
  await rm(work,{recursive:true,force:true});
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const {TW_HIS_INBOX:input,TW_DATA_DIR:root,TW_HIS_APPROVAL_REF:approval,TW_ETHICS_REF:ethics,TW_IMPORT_ACTOR:actor}=process.env;
 if(!ethics?.trim()||!root||!isAbsolute(root))throw Error('Chưa có tham chiếu và kho.');
 try{const result=await indexBatch({input,dir:join(root,'indexed'),approval,queryHash:process.env.TW_HIS_QUERY_SHA256,actor});console.log(JSON.stringify(result));}
 catch{console.error('Lô chưa được ghi. Kiểm tra nguồn A0–A8 tại cơ sở.');process.exitCode=1;}
}
