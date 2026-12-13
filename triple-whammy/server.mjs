// Institution-only pilot. No hosting or cloud credentials are embedded.
import http from 'node:http';import {DatabaseSync} from 'node:sqlite';import {mkdirSync,readFileSync,chmodSync} from 'node:fs';import {resolve,isAbsolute,join} from 'node:path';import {fileURLToPath} from 'node:url';import {timingSafeEqual} from 'node:crypto';import {emptyData,validateData} from './public/schema.mjs';import {runAnalysis,cohortHash} from './analysis/run.mjs';import {createHash} from 'node:crypto';import {existsSync} from 'node:fs';
const {TW_DATA_DIR:dir,TW_PROXY_SECRET:secret,TW_APPROVED_ACTORS:actors,TW_ETHICS_REF:ethics,TW_PUBLIC_ORIGIN:origin}=process.env;
if(!dir||!isAbsolute(dir)||!secret||secret.length<32||!actors||!ethics||!origin||!origin.startsWith('https://'))throw Error('Institution mode requires absolute approved data directory, trusted proxy secret, actor allowlist, ethics reference and HTTPS origin.');
const allowed=new Set(actors.split(',').map(x=>x.trim()).filter(Boolean)),publicDir=fileURLToPath(new URL('./public/',import.meta.url));
if(resolve(dir).startsWith(resolve(publicDir)))throw Error('Data directory must not be public.');
mkdirSync(dir,{recursive:true,mode:0o700});const dbpath=join(dir,'triple-whammy.sqlite');const db=new DatabaseSync(dbpath);chmodSync(dbpath,0o600);
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1),version INTEGER NOT NULL,payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS audit (version INTEGER PRIMARY KEY,actor TEXT NOT NULL,at TEXT NOT NULL);');
const blank=emptyData();blank.settings.ethics_ref=ethics;db.prepare('INSERT OR IGNORE INTO workspace VALUES(1,0,?)').run(JSON.stringify(blank));
const assets={'/':'index.html','/index.html':'index.html','/app.mjs':'app.mjs','/schema.mjs':'schema.mjs','/engine.mjs':'engine.mjs','/form-a.mjs':'form-a.mjs','/style.css':'style.css'};
const same=(a,b)=>{const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&timingSafeEqual(x,y);};
const json=(res,status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(obj));};
const load=()=>{const r=db.prepare('SELECT version,payload FROM workspace WHERE id=1').get();return {version:r.version,data:JSON.parse(r.payload)};};
let runningAnalysis=false;
const analysisFile=stage=>join(dir,'tw-analysis-'+stage+'.json');
const matchingResult=(stage,s)=>{const file=analysisFile(stage);if(!existsSync(file))return null;try{const r=JSON.parse(readFileSync(file,'utf8'));return r.source_version===s.version&&r.source_hash===createHash('sha256').update(JSON.stringify(validateData(s.data))).digest('hex')?r:null;}catch{return null;}};
async function body(req){let n=0,chunks=[];for await(const chunk of req){n+=chunk.length;if(n>20*1024*1024)throw Error('Pilot giới hạn 20 MB/bộ dữ liệu. Cần pipeline HIS quy mô lớn.');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
http.createServer(async(req,res)=>{
 const actor=req.headers['x-tw-actor'];if(typeof actor!=='string'||!allowed.has(actor)||!same(req.headers['x-tw-proxy-secret'],secret)){json(res,403,{error:'Tài khoản chưa được cấp quyền.'});return;}
 const path=new URL(req.url,'http://localhost').pathname;
 if(req.method==='GET'&&path==='/api/state'){json(res,200,load());return;}
 if(req.method==='GET'&&path==='/api/analysis'){const s=load();json(res,200,{enabled:!!process.env.TW_SAP_CONFIG,diagnostics:matchingResult('diagnostics',s),final:s.data.settings.locked?matchingResult('final',s):null,running:runningAnalysis});return;}
 if(req.method==='POST'&&path==='/api/analysis'){
  if(req.headers.origin!==origin){json(res,403,{error:'Origin không được phép.'});return;}if(runningAnalysis){json(res,409,{error:'Đang phân tích.'});return;}
  if(!process.env.TW_SAP_CONFIG){json(res,503,{error:'Chưa cấu hình SAP và R trên máy chủ cơ sở.'});return;}
  runningAnalysis=true;try{const input=await body(req),s=load();if(input.expectedVersion!==s.version||!['diagnostics','final'].includes(input.stage))throw Error('Phiên bản/giai đoạn không hợp lệ.');if(input.stage==='final'){const df=analysisFile('diagnostics');if(!existsSync(df))throw Error('Cần chạy chẩn đoán trước.');const d=JSON.parse(readFileSync(df,'utf8'));if(d.cohort_hash!==cohortHash(validateData(s.data))||d.primary?.status!=='diagnostics_only')throw Error('Chẩn đoán chưa khớp bộ dữ liệu đã khóa.');}const result=await runAnalysis({data:s.data,version:s.version,stage:input.stage,configPath:process.env.TW_SAP_CONFIG,outputPath:analysisFile(input.stage)});if(load().version!==s.version){json(res,409,{error:'Nguồn đã đổi; kết quả cũ không hiển thị.'});return;}json(res,200,{result});}catch(e){json(res,400,{error:e.message});}finally{runningAnalysis=false;}return;
 }
 if(req.method==='PUT'&&path==='/api/state'){
  if(req.headers.origin!==origin){json(res,403,{error:'Origin không được phép.'});return;}
  try{const incoming=await body(req),data=validateData(incoming.data);if(data.settings.ethics_ref!==ethics)throw Error('Tham chiếu đạo đức không khớp cấu hình cơ sở.');if(data.settings.locked&&!['dictionary_ref','registration_ref','sap_ref','independent_check_ref','diagnostic_ref'].every(k=>data.settings[k]))throw Error('Chưa đủ tham chiếu cổng để khóa.');db.exec('BEGIN IMMEDIATE');try{const old=load();if(old.version!==incoming.expectedVersion){db.exec('ROLLBACK');json(res,409,{error:'Phiên bản đã thay đổi; tải mới trước khi lưu.'});return;}if(old.data.settings.locked)throw Error('Bộ dữ liệu đã khóa.');const v=old.version+1;db.prepare('UPDATE workspace SET version=?,payload=? WHERE id=1').run(v,JSON.stringify(data));db.prepare('INSERT INTO audit VALUES(?,?,?)').run(v,actor,new Date().toISOString());db.exec('COMMIT');json(res,200,{version:v,data});}catch(e){db.exec('ROLLBACK');throw e;}}catch(e){json(res,400,{error:e.message});}return;
 }
 if(req.method==='GET'&&Object.hasOwn(assets,path)){const file=assets[path],type=file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript';let content=readFileSync(join(publicDir,file),'utf8');if(file==='index.html')content=content.replace('name="tw-mode" content="demo"','name="tw-mode" content="institution"');res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});res.end(content);return;}
 json(res,404,{error:'Không tìm thấy.'});
}).listen(Number(process.env.TW_PORT||8791),'127.0.0.1');
