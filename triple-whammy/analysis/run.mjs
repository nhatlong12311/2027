import {readFileSync} from 'node:fs';
import {readFile,writeFile,mkdtemp,rm,rename,mkdir} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {spawn} from 'node:child_process';
import {validateData} from '../public/schema.mjs';import {buildRiskSets,alternativeCohorts,baselineScreen,prepareAnalysis} from '../public/engine.mjs';
const codeFiles=['./run.mjs','./run.R','./core.R','./nested.R','./protocol.R','./qba.R','./followup.R','./publication.R','../public/engine.mjs','../public/schema.mjs','../public/review.mjs','../validation.mjs'];
export const implementationHash=createHash('sha256').update(JSON.stringify(codeFiles.map(k=>[k,createHash('sha256').update(readFileSync(new URL(k,import.meta.url))).digest('hex')]))).digest('hex');
export function inputHash(stage,cfg){
 const h=createHash('sha256');
 if(releaseStage(stage,cfg)===5)for(const k of ['b_candidates_csv','qba_input_json','bias_scenarios_csv']){
  if(!cfg[k])continue;
  h.update(k);h.update(createHash('sha256').update(readFileSync(cfg[k])).digest());
 }
 return h.digest('hex');
}
export function modelConfigHash(config){const {diagnostic_ref,diagnostic_grade,stage5_ref,b_candidates_csv,bias_scenarios_csv,qba_input_json,...model}=config;return createHash('sha256').update(JSON.stringify(model)).digest('hex');}
export function cohortHash(data){const {locked,diagnostic_ref,...s}=data.settings;return createHash('sha256').update(JSON.stringify({schema:data.schema,tables:data.tables,settings:s})).digest('hex');}
export const releaseStage=(stage,config)=>stage==='diagnostics'?3:stage==='final'?(typeof config?.stage5_ref==='string'&&config.stage5_ref.trim()?5:4):0;
export function verifyRelease(result,stage,config){
 const level=releaseStage(stage,config);
 if(!level||result?.stage!==stage||result.release_stage!==level)throw Error('Sai giai đoạn phân tích.');
 const comparisons=[result.primary,result.topical].filter(Boolean);
 if(level<5&&(['validation','qba','nested','bias_scenarios'].some(k=>result[k]!=null)||comparisons.some(x=>x.sensitivity!=null||x.followup?.per_protocol_sensitivity!=null)))throw Error('Chưa mở giai đoạn 5.');
 if(level<4&&(result.s8||comparisons.some(x=>x.main||x.secondary||x.bootstrap||x.followup||x.groups||x.followup_counts)))throw Error('Chưa mở giai đoạn 4.');
 return result;
}
export async function runAnalysis({data,version,reviewAudit=null,stage,configPath,outputPath,workDir=null,timeout=3600000}){
 const clean=validateData(data),packet=prepareAnalysis(clean,{stage});packet.source_version=version;packet.source_hash=createHash('sha256').update(JSON.stringify(clean)).digest('hex');packet.cohort_hash=cohortHash(clean);
 if(!configPath||!outputPath)throw Error('Cần đường dẫn cấu hình SAP và kết quả nội bộ.');
 const configText=await readFile(configPath,'utf8'),config=JSON.parse(configText);const configHash=createHash('sha256').update(configText).digest('hex');
 if(releaseStage(stage,config)<5)delete packet.validation;
 else if(reviewAudit)packet.validation.registry=reviewAudit;
 packet.screen=baselineScreen(clean);
 if(stage==='final')Object.assign(packet,alternativeCohorts(clean,config,{late:releaseStage(stage,config)===5}));
 if(releaseStage(stage,config)===5&&config.b_source){
  if(config.b_candidates_csv)throw Error('Chỉ chọn một nguồn phần B.');
  packet.risksets=buildRiskSets(clean,config);
 }
 const base=workDir||(process.env.TW_DATA_DIR?join(process.env.TW_DATA_DIR,'.analysis-tmp'):tmpdir());await mkdir(base,{recursive:true,mode:0o700});const tmp=await mkdtemp(join(base,'tw-private-'));
 try{
  const inputs=inputHash(stage,config);
  const inp=join(tmp,'packet.json'),out=join(tmp,'result.json'),configFile=join(tmp,'sap.json');await writeFile(inp,JSON.stringify(packet),{mode:0o600});await writeFile(configFile,JSON.stringify(config),{mode:0o600});
  await new Promise((ok,bad)=>{const child=spawn(process.env.TW_RSCRIPT||'Rscript',['--vanilla',fileURLToPath(new URL('./run.R',import.meta.url)),inp,configFile,out],{stdio:['ignore','ignore','pipe'],env:{...process.env,TMPDIR:tmp,TMP:tmp,TEMP:tmp}});let error='',done=false;const finish=e=>{if(done)return;done=true;clearTimeout(timer);e?bad(e):ok();};const timer=setTimeout(()=>{child.kill();finish(Error('Phân tích quá thời hạn máy chủ. Dữ liệu đã lưu.'));},timeout);child.stderr.on('data',x=>{error=(error+x.toString()).slice(-3000);});child.on('error',()=>finish(Error('Không chạy được Rscript trên máy chủ cơ sở.')));child.on('exit',code=>finish(code===0?null:Error('R chưa hoàn tất; xem kiểm tra SAP, hiệp biến và chẩn đoán tại máy chủ. '+error.split('\n').filter(l=>/^Error/.test(l)).map(l=>l.slice(0,200)).join(' '))));});
  const result=JSON.parse(await readFile(out,'utf8'));if(result.source_hash!==packet.source_hash||result.stage!==stage||result.source_version!==version)throw Error('Sai provenance kết quả.');
  verifyRelease(result,stage,config);
  if(inputs!==inputHash(stage,config)||configText!==await readFile(configPath,'utf8'))throw Error('Đầu vào đã thay đổi trong lúc phân tích.');
  result.implementation_hash=implementationHash;result.additional_inputs_hash=inputs;
  result.cohort_hash=packet.cohort_hash;result.config_hash=configHash;result.model_config_hash=modelConfigHash(config);const pending=outputPath+'.tmp';await writeFile(pending,JSON.stringify(result),{mode:0o600});await rename(pending,outputPath);return result;
 }finally{await rm(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){const [backup,config,output,stage='diagnostics']=process.argv.slice(2);if(!backup||!config||!output)throw Error('Usage: node run.mjs backup.json sap-config.json result.json diagnostics|final');const s=JSON.parse(await readFile(backup,'utf8'));await runAnalysis({data:s.data,version:s.version,stage,configPath:config,outputPath:output});console.log('Aggregate report saved on institution machine.');}
