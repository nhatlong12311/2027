import {assignSample,validationAudit,formProgress,v2Link} from './validation.mjs';
import {releaseStage,implementationHash,inputHash} from './analysis/run.mjs';
import {execFile} from 'node:child_process';
import {roles,appendReview,worklist} from './public/review.mjs';
import {codeOk} from './public/schema.mjs';
// Institution-only pilot. No hosting or cloud credentials are embedded.
import http from 'node:http';import {DatabaseSync} from 'node:sqlite';import {mkdirSync,readFileSync,chmodSync} from 'node:fs';import {resolve,isAbsolute,join} from 'node:path';import {fileURLToPath} from 'node:url';import {timingSafeEqual} from 'node:crypto';import {emptyData,validateData,validateLedger} from './public/schema.mjs';import {runAnalysis,cohortHash,modelConfigHash,verifyRelease} from './analysis/run.mjs';import {createHash} from 'node:crypto';import {existsSync} from 'node:fs';
const {TW_DATA_DIR:dir,TW_PROXY_SECRET:secret,TW_APPROVED_ACTORS:actors,TW_ETHICS_REF:ethics,TW_PUBLIC_ORIGIN:origin}=process.env;
if(!dir||!isAbsolute(dir)||!secret||secret.length<32||!actors||!ethics||!origin||!origin.startsWith('https://'))throw Error('Institution mode requires absolute approved data directory, trusted proxy secret, actor allowlist, ethics reference and HTTPS origin.');
const allowed=new Set(actors.split(',').map(x=>x.trim()).filter(Boolean)),publicDir=fileURLToPath(new URL('./public/',import.meta.url));
const {TW_V1_PLAN:planPath,TW_V1_SECRET:sampleSecret,TW_V2_ETHICS_REF:v2Ref,TW_V2_FRAME:v2Path}=process.env;
for(const p of [planPath,v2Path])if(p&&(!isAbsolute(p)||resolve(p).startsWith(resolve(publicDir))))throw Error('Keep validation inputs outside public assets.');
const canAssign=!!(planPath&&sampleSecret?.length>=32);
const formRoles=JSON.parse(process.env.TW_FORM_ROLES||'{}');
if(!formRoles||typeof formRoles!=='object'||Array.isArray(formRoles)||Object.entries(formRoles).some(([a,r])=>allowed.has(a)||!codeOk(a)||typeof r!=='string'||!Object.hasOwn(roles,r)))throw Error('Invalid or overlapping form roles.');
if(resolve(dir).startsWith(resolve(publicDir)))throw Error('Data directory must not be public.');
mkdirSync(dir,{recursive:true,mode:0o700});const dbpath=join(dir,'triple-whammy.sqlite');const db=new DatabaseSync(dbpath);chmodSync(dbpath,0o600);
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1),version INTEGER NOT NULL,payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS audit (version INTEGER PRIMARY KEY,actor TEXT NOT NULL,at TEXT NOT NULL);');
db.exec('CREATE TABLE IF NOT EXISTS form_entries (version INTEGER PRIMARY KEY,payload TEXT NOT NULL)');
function registry(){
 const entries=db.prepare('SELECT payload FROM form_entries ORDER BY version').all().map(x=>JSON.parse(x.payload));
 return {version:entries.at(-1)?.version||0,entries};
}
const blank=emptyData();blank.settings.ethics_ref=ethics;db.prepare('INSERT OR IGNORE INTO workspace VALUES(1,0,?)').run(JSON.stringify(blank));
const assets={'/forms.html':'forms.html','/forms.mjs':'forms.mjs','/review.mjs':'review.mjs','/':'index.html','/index.html':'index.html','/app.mjs':'app.mjs','/schema.mjs':'schema.mjs','/engine.mjs':'engine.mjs','/form-a.mjs':'form-a.mjs','/output-catalog.mjs':'output-catalog.mjs','/report.mjs':'report.mjs','/style.css':'style.css'};
const same=(a,b)=>{const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&timingSafeEqual(x,y);};
const json=(res,status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(obj));};
const load=()=>{const r=db.prepare('SELECT version,payload FROM workspace WHERE id=1').get();return {version:r.version,data:JSON.parse(r.payload)};};
let runningAnalysis=false,indexing=false;
const indexEnabled=!!(process.env.TW_HIS_INBOX&&process.env.TW_HIS_APPROVAL_REF?.trim()&&process.env.TW_HIS_QUERY_SHA256);
db.exec('CREATE TABLE IF NOT EXISTS indexed_runs (id INTEGER PRIMARY KEY,actor TEXT,at TEXT,status TEXT,summary TEXT)');
function indexState(){
 const last=db.prepare('SELECT at,status,summary FROM indexed_runs ORDER BY id DESC LIMIT 1').get();
 return {enabled:indexEnabled,running:indexing,status:last?.status,at:last?.at,summary:last?.summary?JSON.parse(last.summary):null};
}
function startIndex(actor){
 const script=fileURLToPath(new URL('./deploy/import-indexed.mjs',import.meta.url));
 const env=Object.fromEntries(['TW_HIS_INBOX','TW_DATA_DIR','TW_HIS_APPROVAL_REF','TW_HIS_QUERY_SHA256','TW_ETHICS_REF'].map(k=>[k,process.env[k]]));
 indexing=true;
 const id=db.prepare("INSERT INTO indexed_runs(actor,at,status) VALUES(?,?,'started')").run(actor,new Date().toISOString()).lastInsertRowid;
 execFile(process.execPath,[script],{env:{...env,TW_IMPORT_ACTOR:actor},maxBuffer:4*1024*1024},(err,text)=>{
  let result=null;
  if(!err)try{result=JSON.parse(text);}catch{}
  try{
   db.prepare('UPDATE indexed_runs SET status=?,summary=? WHERE id=?').run(result?'complete':'rejected',result?JSON.stringify(result):null,id);
  }finally{indexing=false;}
 });
}
const analysisFile=stage=>join(dir,'tw-analysis-'+stage+'.json');
const currentConfig=()=>{try{return JSON.parse(readFileSync(process.env.TW_SAP_CONFIG,'utf8'));}catch{return null;}};
const matchingResult=(stage,s)=>{const file=analysisFile(stage);if(!existsSync(file))return null;try{const r=JSON.parse(readFileSync(file,'utf8'));const cfg=currentConfig();return cfg&&r.implementation_hash===implementationHash&&r.additional_inputs_hash===inputHash(stage,cfg)&&r.model_config_hash===modelConfigHash(cfg)&&r.source_version===s.version&&r.source_hash===createHash('sha256').update(JSON.stringify(validateData(s.data))).digest('hex')&&(!s.data.settings.locked||stage!=='final'||r.config_hash===createHash('sha256').update(readFileSync(process.env.TW_SAP_CONFIG,'utf8')).digest('hex'))?verifyRelease(r,stage,cfg):null;}catch{return null;}};
async function body(req){let n=0,chunks=[];for await(const chunk of req){n+=chunk.length;if(n>20*1024*1024)throw Error('Pilot giới hạn 20 MB/bộ dữ liệu. Cần pipeline HIS quy mô lớn.');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
http.createServer(async(req,res)=>{
 const actor=req.headers['x-tw-actor'];if(typeof actor!=='string'||(!allowed.has(actor)&&!Object.hasOwn(formRoles,actor))||!same(req.headers['x-tw-proxy-secret'],secret)){json(res,403,{error:'Tài khoản chưa được cấp quyền.'});return;}
 let path;try{path=new URL(req.url,'http://localhost').pathname;}catch{return json(res,400,{error:'URL không hợp lệ.'});}
 const role=Object.hasOwn(formRoles,actor)?formRoles[actor]:null;
 if(path==='/api/forms'){
  if(!role)return json(res,403,{error:'Cần tài khoản riêng theo vai trò.'});
  if(['coordinator','interviewer','pharmacist'].includes(role)&&(!v2Ref?.trim()||!v2Path))return json(res,403,{error:'Chưa cấu hình phê duyệt riêng hoặc danh sách V2.'});
  if(req.method==='GET'){
   const q=worklist(registry(),role,actor);
   if(planPath)q.blanks=q.blanks.filter(t=>t!=='B');
   return json(res,200,q);
  }
  if(req.method!=='POST')return json(res,405,{error:'Chỉ hỗ trợ nộp phiếu mới.'});
  if(req.headers.origin!==origin)return json(res,403,{error:'Origin không được phép.'});
  try{
   const cmd=await body(req);
   if(!cmd||Object.keys(cmd).some(k=>!['type','key','values','ack'].includes(k)))throw Error('Sai cấu trúc yêu cầu.');
   db.exec('BEGIN IMMEDIATE');
   try{
    if(load().data.settings.locked)throw Error('Bộ dữ liệu đã khóa.');
    if(planPath&&cmd.type==='B')throw Error('V1 đã cấu hình lấy mẫu tự động.');
    const next=appendReview(registry(),role,actor,cmd);
    if(cmd.type==='F'){
     const row=next.entries.at(-1);
     row.link=v2Link(JSON.parse(readFileSync(v2Path,'utf8')),row.key,row.v);
     row.ethics=v2Ref;
    }
    db.prepare('INSERT INTO form_entries VALUES(?,?)').run(next.version,JSON.stringify(next.entries.at(-1)));
    db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,201,{saved:true});
  }catch(e){return json(res,400,{error:e instanceof SyntaxError||e instanceof TypeError||e.code?'Kiểm tra nội dung phiếu và thử lại.':e.message});}
 }
 if(role){
  if(path==='/')path='/forms.html';
  if(!['/forms.html','/forms.mjs','/review.mjs','/style.css','/schema.mjs'].includes(path))return json(res,403,{error:'Ngoài phân công.'});
 }
 if(path==='/api/validation'){
  const status=()=>({canAssign,...formProgress(registry())});
  if(req.method==='GET')return json(res,200,status());
  if(req.method!=='POST'||!canAssign||req.headers.origin!==origin)return json(res,403,{error:'Cần kế hoạch đã duyệt và quyền dữ liệu.'});
  try{
   const input=await body(req),plan=JSON.parse(readFileSync(planPath,'utf8'));
   db.exec('BEGIN IMMEDIATE');
   try{
    const s=load();
    if(input.expectedVersion!==s.version)throw Error('Bộ dữ liệu vừa thay đổi.');
    const rows=assignSample(s.data,registry(),plan,sampleSecret,actor);
    const put=db.prepare('INSERT INTO form_entries VALUES(?,?)');
    for(const x of rows)put.run(x.version,JSON.stringify(x));
    db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,201,status());
  }catch(e){return json(res,400,{error:e instanceof SyntaxError||e.code||e instanceof TypeError?'Cần kiểm tra kế hoạch lấy mẫu.':e.message});}
 }
 if(path==='/api/index'){
  if(!indexEnabled)return json(res,200,{enabled:false});
  if(req.method==='GET')return json(res,200,indexState());
  if(req.method!=='POST'||req.headers.origin!==origin)return json(res,403,{error:'Origin không được phép.'});
  if(indexing||runningAnalysis||load().data.settings.locked)return json(res,409,{error:'Đang xử lý hoặc đã khóa.'});
  startIndex(actor);return json(res,202,indexState());
 }
 if(req.method==='GET'&&path==='/api/state'){json(res,200,load());return;}
 if(req.method==='GET'&&path==='/api/analysis'){const s=load();json(res,200,{enabled:!!process.env.TW_SAP_CONFIG,diagnostics:matchingResult('diagnostics',s),final:s.data.settings.locked?matchingResult('final',s):null,running:runningAnalysis});return;}
 if(req.method==='POST'&&path==='/api/analysis'){
  if(req.headers.origin!==origin){json(res,403,{error:'Origin không được phép.'});return;}if(runningAnalysis||indexing){json(res,409,{error:'Đang phân tích.'});return;}
  if(!process.env.TW_SAP_CONFIG){json(res,503,{error:'Chưa cấu hình SAP và R trên máy chủ cơ sở.'});return;}
  runningAnalysis=true;try{const input=await body(req),s=load();if(input.expectedVersion!==s.version||!['diagnostics','final'].includes(input.stage))throw Error('Phiên bản/giai đoạn không hợp lệ.');if(input.stage==='final'){const df=analysisFile('diagnostics');if(!existsSync(df))throw Error('Cần chạy chẩn đoán trước.');const d=JSON.parse(readFileSync(df,'utf8'));verifyRelease(d,'diagnostics',currentConfig());if(d.implementation_hash!==implementationHash||d.cohort_hash!==cohortHash(validateData(s.data))||d.primary?.status!=='diagnostics_only'||!currentConfig()||d.model_config_hash!==modelConfigHash(currentConfig()))throw Error('Chẩn đoán chưa khớp bộ dữ liệu đã khóa.');}const reviewAudit=releaseStage(input.stage,currentConfig())===5?validationAudit(s.data,registry()):null;const result=await runAnalysis({data:s.data,version:s.version,reviewAudit,stage:input.stage,configPath:process.env.TW_SAP_CONFIG,outputPath:analysisFile(input.stage)});if(load().version!==s.version||!matchingResult(input.stage,s)){json(res,409,{error:'Nguồn đã đổi; kết quả cũ không hiển thị.'});return;}json(res,200,{result});}catch(e){json(res,400,{error:e.message});}finally{runningAnalysis=false;}return;
 }
 if(req.method==='PUT'&&path==='/api/state'){
  if(req.headers.origin!==origin){json(res,403,{error:'Origin không được phép.'});return;}
  try{const incoming=await body(req),data=validateData(incoming.data);if(data.settings.ethics_ref!==ethics)throw Error('Tham chiếu đạo đức không khớp cấu hình cơ sở.');if(data.settings.locked&&indexing)throw Error('Đang xử lý lô HIS.');if(data.settings.locked&&!['dictionary_ref','registration_ref','sap_ref','independent_check_ref','diagnostic_ref'].every(k=>data.settings[k]))throw Error('Chưa đủ tham chiếu cổng để khóa.');db.exec('BEGIN IMMEDIATE');try{const old=load();if(old.version!==incoming.expectedVersion){db.exec('ROLLBACK');json(res,409,{error:'Phiên bản đã thay đổi; tải mới trước khi lưu.'});return;}if(old.data.settings.locked)throw Error('Bộ dữ liệu đã khóa.');validateLedger(old.data,data);const v=old.version+1;db.prepare('UPDATE workspace SET version=?,payload=? WHERE id=1').run(v,JSON.stringify(data));db.prepare('INSERT INTO audit VALUES(?,?,?)').run(v,actor,new Date().toISOString());db.exec('COMMIT');json(res,200,{version:v,data});}catch(e){db.exec('ROLLBACK');throw e;}}catch(e){json(res,400,{error:e.message});}return;
 }
 if(req.method==='GET'&&Object.hasOwn(assets,path)){const file=assets[path],type=file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript';let content=readFileSync(join(publicDir,file),'utf8');if(file.endsWith('.html'))content=content.replace('name="tw-mode" content="demo"','name="tw-mode" content="institution"');res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});res.end(content);return;}
 json(res,404,{error:'Không tìm thấy.'});
}).listen(Number(process.env.TW_PORT||8791),'127.0.0.1');
