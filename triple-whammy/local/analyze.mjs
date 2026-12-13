// Runs entirely on the institution's approved workstation. No HTTP listener.
import {readFile,writeFile,mkdtemp,rm,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,join,resolve,isAbsolute} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {validateData} from '../public/schema.mjs';
import {analyze} from '../public/engine.mjs';
import {seal,unseal} from './vault.mjs';
import {runAnalysis,modelConfigHash,implementationHash,cohortHash,verifyRelease,inputHash} from '../analysis/run.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
const required=(v,label)=>{if(typeof v!=='string'||!v.trim()||v!==v.trim()||/^SIM-/i.test(v))throw Error('Cần tham chiếu đã duyệt cho '+label+'.');return v;};
export function prepared(book,config,stage,diagnosis=null){
 if(book.analysis||book.data.settings.locked||!['diagnostics','final'].includes(stage))throw Error('Chọn sổ nguồn, không chọn bản phân tích.');
 const {local,...model}=config;
 const d=validateData(book.data),s=d.settings;
 for(const k of ['ethics_ref','dictionary_ref','independent_check_ref','sap_ref','registration_ref']){
  const ref=required(k==='sap_ref'||k==='registration_ref'?model[k]:(local?.[k]||s[k]),k);
  if(s[k]&&s[k]!==ref)throw Error('Tham chiếu không khớp sổ nguồn ở '+k);
  s[k]=ref;
 }
 if(!Number.isInteger(model.maxit)||model.maxit<1||!Number.isInteger(model.seed)||!(model.bootstrap_min_success>0&&model.bootstrap_min_success<=1))throw Error('Chưa khóa số vòng lặp, hạt giống và ngưỡng bootstrap trong SAP.');
 const a=analyze(d);
 if(!a.configured||!a.primary||!a.counts.systemic||!a.counts.paracetamol||a.pending||a.readiness.unreviewed||a.primary!==a.complete)throw Error('Kiểm tra kỳ dữ liệu, hai nhánh, phiếu A, hiệp biến, đợt chờ và thời gian theo dõi.');
 if(stage==='final'){
  required(local?.lock_ref,'biên bản khóa sổ');
  s.diagnostic_ref=required(model.diagnostic_ref,'biên bản chẩn đoán');
  if(!['pass','moderate','fail'].includes(model.diagnostic_grade))throw Error('Thiếu mức đánh giá chứng đã được duyệt.');
  if(!Number.isInteger(model.bootstrap)||model.bootstrap<1000)throw Error('Cần ít nhất 1.000 lần bootstrap.');
  if(model.stage5_ref)required(model.stage5_ref,'giai đoạn 5');
  const r=diagnosis?.analysis;
  if(!r||diagnosis.id!==book.id||diagnosis.version!==book.version||r.source_version!==book.version||r.source_hash!==hash(JSON.stringify(diagnosis.data))||r.implementation_hash!==implementationHash||r.model_config_hash!==modelConfigHash(model)||r.cohort_hash!==cohortHash(d)||r.primary?.status!=='diagnostics_only')throw Error('Chọn đúng bản chẩn đoán của sổ, phiên bản và mô hình này. Nếu đã sửa sổ, chạy lại chẩn đoán.');
  verifyRelease(r,'diagnostics',model);
  s.locked=true;
 }
 for(const k of ['b_candidates_csv','qba_input_json','bias_scenarios_csv'])if(model[k]&&(!isAbsolute(model[k])||/^[\\/]{2}/.test(model[k])))throw Error('Đường dẫn bổ sung phải là tệp nội bộ tuyệt đối.');
 return {data:d,model};
}
async function readLocal(path){
 if(!path?.toLowerCase().endsWith('.twdb')||/^[\\/]{2}/.test(path)||(await stat(path)).size>64*1024*1024)throw Error('Chọn sổ .twdb tại cơ sở, tối đa 64 MiB.');
 return readFile(path);
}
export async function offlineRun({source,config,stage,password,diagnosis},run=runAnalysis){
 const bytes=await readLocal(source),session=await unseal(bytes,password),book=session.book;
 const cfg=await readFile(config,'utf8');
 const diag=stage==='final'?(await unseal(await readLocal(diagnosis),password)).book:null;
 const {data,model}=prepared(book,JSON.parse(cfg),stage,diag);
 const dest=dirname(source),dir=await mkdtemp(join(dest,'.tw-run-'));
 try{
  const configPath=join(dir,'sap.json'),outputPath=join(dir,'result.json');
  await writeFile(configPath,JSON.stringify(model),{mode:0o600});
  const analysis=await run({data,version:book.version,stage,configPath,outputPath,workDir:dir});
  verifyRelease(analysis,stage,model);
  if(analysis.primary?.status!==(stage==='final'?'computed_review_required':'diagnostics_only'))throw Error('Chưa thể ước lượng mô hình chính.');
  if(analysis.implementation_hash!==implementationHash||analysis.source_hash!==hash(JSON.stringify(data))||analysis.source_version!==book.version||analysis.config_hash!==hash(JSON.stringify(model))||analysis.additional_inputs_hash!==inputHash(stage,model)||analysis.model_config_hash!==modelConfigHash(model)||analysis.cohort_hash!==cohortHash(data))throw Error('Kết quả không khớp phiên bản phân tích.');
  if(hash(await readLocal(source))!==hash(bytes)||await readFile(config,'utf8')!==cfg)throw Error('Sổ hoặc cấu hình đã thay đổi trong khi chạy. Chạy lại với bản mới.');
  const archived={...session,book:{...book,data,analysis,archive:{source:hash(bytes),at:new Date().toISOString(),lock:stage==='final'?JSON.parse(cfg).local.lock_ref:null}}};
  const raw=await seal(archived);
  const file=(stage==='final'?'Ket-qua':'Chan-doan')+'-v'+book.version+'-'+randomUUID().slice(0,8)+'.twdb';
  await writeFile(join(dest,file),raw,{mode:0o600,flag:'wx'});
  if(hash(await readFile(join(dest,file)))!==hash(raw))throw Error('Bản kết quả chưa được xác minh.');
  return join(dest,file);
 }finally{await rm(dir,{recursive:true,force:true});}
}
// Resolve files via a native OS dialog. Never put the password or a study path on a command line.
function choose(stage){
 const gui=String.raw`$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Windows.Forms
function Select-StudyFile($title,$filter){
 $box=New-Object System.Windows.Forms.OpenFileDialog
 $box.Title=$title
 $box.Filter=$filter
 if($box.ShowDialog() -ne 'OK'){exit 1}
 return $box.FileName
}
$source=Select-StudyFile 'Chọn sổ nhập liệu gốc' 'Sổ gốc|*.twdb'
$config=Select-StudyFile 'Chọn cấu hình SAP được duyệt' 'SAP|*.json'
$diagnosis=$null
if('STAGE' -eq 'final'){$diagnosis=Select-StudyFile 'Chọn bản chẩn đoán đã đối chiếu của sổ này' 'Bản chẩn đoán|*.twdb'}
$win=New-Object System.Windows.Forms.Form
$win.Text='Mật khẩu sổ nghiên cứu'
$win.ClientSize=New-Object System.Drawing.Size(370,104)
$win.StartPosition='CenterScreen'
$field=New-Object System.Windows.Forms.TextBox
$field.UseSystemPasswordChar=$true
$field.SetBounds(15,16,335,26)
$button=New-Object System.Windows.Forms.Button
$button.Text='Tiếp tục'
$button.SetBounds(245,54,105,32)
$button.DialogResult=[System.Windows.Forms.DialogResult]::OK
$win.AcceptButton=$button
$win.Controls.AddRange(@($field,$button))
if($win.ShowDialog() -ne 'OK'){exit 1}
[Console]::Write((@{source=$source;config=$config;password=$field.Text;diagnosis=$diagnosis} | ConvertTo-Json -Compress))
$field.Clear()
$win.Dispose()
`.replace('STAGE',stage);
 const result=spawnSync('powershell.exe',['-NoProfile','-STA','-Command',gui],{encoding:'utf8',stdio:['ignore','pipe','inherit']});
 if(result.status!==0||!result.stdout.trim())throw Error('Đã hủy hoặc không mở được cửa sổ chọn tệp.');
 return {...JSON.parse(result.stdout.replace(/^\uFEFF/,'').trim()),stage};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const stage=process.argv[2];
  if(!['diagnostics','final'].includes(stage)||process.platform!=='win32')throw Error('Hãy dùng trình khởi chạy trên Windows.');
  const options=choose(stage);
  console.log('Đang tính trên máy này. Giữ cửa sổ mở đến khi hoàn tất.');
  const path=await offlineRun(options);
  console.log('Đã ghi bản phân tích mã hóa. Mở sổ sau trong ứng dụng HTML và chọn Kết quả & bàn luận.');
  console.log(path);
 }catch(e){console.error(e.code?'Kiểm tra quyền thư mục, tệp dữ liệu và chương trình R.':e instanceof SyntaxError?'Cấu hình JSON không hợp lệ.':e.message);process.exitCode=1;}
}
