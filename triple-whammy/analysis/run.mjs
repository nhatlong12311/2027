import {readFile,writeFile,mkdtemp,rm,rename} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {spawn} from 'node:child_process';
import {validateData} from '../public/schema.mjs';import {prepareAnalysis} from '../public/engine.mjs';
export function cohortHash(data){const {locked,diagnostic_ref,...s}=data.settings;return createHash('sha256').update(JSON.stringify({schema:data.schema,tables:data.tables,settings:s})).digest('hex');}
export async function runAnalysis({data,version,stage,configPath,outputPath,timeout=3600000}){
 const clean=validateData(data),packet=prepareAnalysis(clean,{stage});packet.source_version=version;packet.source_hash=createHash('sha256').update(JSON.stringify(clean)).digest('hex');packet.cohort_hash=cohortHash(clean);
 if(!configPath||!outputPath)throw Error('Cần đường dẫn cấu hình SAP và kết quả nội bộ.');
 const configText=await readFile(configPath,'utf8'),config=JSON.parse(configText);const configHash=createHash('sha256').update(configText).digest('hex');
 const tmp=await mkdtemp(join(tmpdir(),'tw-private-'));
 try{
  const inp=join(tmp,'packet.json'),out=join(tmp,'result.json'),configFile=join(tmp,'sap.json');await writeFile(inp,JSON.stringify(packet),{mode:0o600});await writeFile(configFile,JSON.stringify(config),{mode:0o600});
  await new Promise((ok,bad)=>{const child=spawn(process.env.TW_RSCRIPT||'Rscript',[fileURLToPath(new URL('./run.R',import.meta.url)),inp,configFile,out],{stdio:['ignore','ignore','pipe']});let error='',done=false;const finish=e=>{if(done)return;done=true;clearTimeout(timer);e?bad(e):ok();};const timer=setTimeout(()=>{child.kill();finish(Error('Phân tích quá thời hạn máy chủ. Dữ liệu đã lưu.'));},timeout);child.stderr.on('data',x=>{error=(error+x.toString()).slice(-3000);});child.on('error',()=>finish(Error('Không chạy được Rscript trên máy chủ cơ sở.')));child.on('exit',code=>finish(code===0?null:Error('R chưa hoàn tất; xem kiểm tra SAP, hiệp biến và chẩn đoán tại máy chủ. '+error.split('\n').filter(l=>/^Error/.test(l)).map(l=>l.slice(0,200)).join(' '))));});
  const result=JSON.parse(await readFile(out,'utf8'));if(result.source_hash!==packet.source_hash||result.stage!==stage||result.source_version!==version)throw Error('Sai provenance kết quả.');
  result.cohort_hash=packet.cohort_hash;result.config_hash=configHash;const pending=outputPath+'.tmp';await writeFile(pending,JSON.stringify(result),{mode:0o600});await rename(pending,outputPath);return result;
 }finally{await rm(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){const [backup,config,output,stage='diagnostics']=process.argv.slice(2);if(!backup||!config||!output)throw Error('Usage: node run.mjs backup.json sap-config.json result.json diagnostics|final');const s=JSON.parse(await readFile(backup,'utf8'));await runAnalysis({data:s.data,version:s.version,stage,configPath:config,outputPath:output});console.log('Aggregate report saved on institution machine.');}
