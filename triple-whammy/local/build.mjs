import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
const read=path=>readFile(new URL(path,import.meta.url),'utf8');
export async function buildLocal(out){
 // A single file works directly from the approved computer without a server or CDN.
 let code="(function(){'use strict';\nconst lib=Object.create(null);\n";
 for(const name of ['schema','engine','form-a','output-catalog','report','archive','vault','entry']){
  let src=await read((['schema','engine','form-a','output-catalog','report'].includes(name)?'../public/':'./')+name+'.mjs');
  if(name==='engine'){
   const start=src.indexOf('export function demoData('),end=src.indexOf('function countUnclearInpatient('),stop=src.indexOf('export const COVARIATE_NAMES');
   if(start<0||end<start||stop<end)throw Error('Review the engine bundle before publishing.');
   src=src.slice(0,start)+src.slice(end,stop);
  }
  if(name==='form-a'){
   const stop=src.indexOf('export function sampleFormFiles(');
   if(stop<0)throw Error('Review the form bundle before publishing.');
   src=src.slice(0,stop);
  }
  const keys=[...src.matchAll(/^export (?:const|function|async function) (\w+)/gm)].map(x=>x[1]);
  src=src.replace(/^import (\{[^}]+\}) from '[^']*\/([^'/]+)\.mjs';/gm,"const $1=lib['$2'];").replace(/^export /gm,'');
  if(/^(import|export)\b/m.test(src)||/<\/script/i.test(src))throw Error('Unsafe or unsupported module '+name);
  code+="lib['"+name+"']=(()=>{\n"+src+"\nreturn {"+keys.join(',')+"};\n})();\n";
 }
 code=(code+'})();').replaceAll('\r\n','\n');
 const hash=createHash('sha256').update(code).digest('base64');
 const csp="default-src 'none'; script-src 'sha256-"+hash+"'; style-src 'unsafe-inline'; connect-src 'none'; img-src data:; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'";
 const html='<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><title>PharmaDesk · Sổ ngoại trú 2027</title><style>'+await read('entry.css')+await read('paper.css')+'</style></head><body><main id="app" spellcheck="false"><p>Đang mở sổ ngoại trú…</p></main><script>'+code+'</script></body></html>';
 await mkdir(out,{recursive:true});
 await writeFile(join(out,'index.html'),html);
 await writeFile(join(out,'PharmaDesk-NgoaiTru.html'),html);
}

// Fixed allowlist, never package local data, real configurations or analysis output.
import {zipTextFiles} from './archive.mjs';
export async function buildKit(out){
 const files={'PharmaDesk-NgoaiTru.html':await readFile(join(out,'PharmaDesk-NgoaiTru.html'),'utf8'),'HUONG-DAN.md':await read('HUONG-DAN.md')};
 for(const path of ['analysis/core.R','analysis/protocol.R','analysis/publication.R','analysis/nested.R','analysis/qba.R','analysis/followup.R','analysis/run.R','analysis/run.mjs','analysis/qba-input.example.json','public/engine.mjs','public/schema.mjs','public/review.mjs','validation.mjs','local/analyze.mjs','local/vault.mjs'])files[path]=await read('../'+path);
 const template=JSON.parse(await read('../analysis/sap-config.example.json'));
 Object.assign(template,{local:{ethics_ref:'',dictionary_ref:'',independent_check_ref:'',lock_ref:''},subgroup_reference:{},seed:null});
 files['sap-mau.json']=JSON.stringify(template,null,2);
 for(const [name,stage] of [['01-Chan-doan','diagnostics'],['02-Phan-tich','final']]){
  files[name+'.cmd']='@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\nnode "local\\analyze.mjs" '+stage+'\r\npause\r\n';
 }
 await writeFile(join(out,'Phan-tich-noi-bo.zip'),new Uint8Array(await zipTextFiles(files).arrayBuffer()));
}
