import { readFile,writeFile,mkdir,readdir,cp } from 'node:fs/promises';
import { resolve,dirname,extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(root,'dist');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
const assets={};
for(const file of await readdir(resolve(root,'public'))){const binary=['.xlsx','.png'].includes(extname(file));const data=await readFile(resolve(root,'public',file));assets['/'+file]={body:data.toString(binary?'base64':'utf8'),type:mime[extname(file)]||'application/octet-stream',binary};}
assets['/']=assets['/index.html'];
const { DEFAULT_SETTINGS } = await import('../public/engine.js');
const {clock,SPLIT,BAE_ID,validBayesianPlan}=await import('../public/bayesian-validation.js');
const {MODEL_IDS}=await import('../public/candidate-models.js');
// Inline the exact shared plan validator and its dependencies, not an unresolved stripped import.
const planValidator='const validBayesianPlan=(()=>{const BAE_ID='+JSON.stringify(BAE_ID)+',MODEL_IDS='+JSON.stringify(MODEL_IDS)+',SPLIT='+JSON.stringify(SPLIT)+';'+clock.toString()+';return '+validBayesianPlan.toString()+';})();';
let engine='const DEFAULT_SETTINGS='+JSON.stringify(DEFAULT_SETTINGS)+';\n'+planValidator;
let api=await readFile(resolve(root,'server/api.js'),'utf8');
let storage=await readFile(resolve(root,'server/cloud-store.js'),'utf8');
api=api.replace(/^import .*;\n/gm,'');storage=storage.replace(/^import .*;\n/gm,'');
const worker=`${engine}\n${api}\n${storage}\nconst STATIC_ASSETS=${JSON.stringify(assets)};\nexport default {async fetch(request,env){const url=new URL(request.url);if(url.pathname.startsWith('/api/')){if(!env.DB)return json({error:'Cơ sở dữ liệu chưa sẵn sàng.'},503);return handleApi(request,new CloudStore(env.DB),request.headers.get('oai-authenticated-user-id'));}const asset=STATIC_ASSETS[url.pathname];if(!asset)return new Response('Không tìm thấy trang',{status:404});const body=asset.binary?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body;return new Response(body,{headers:{'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'}});}};\n`;
await mkdir(resolve(out,'server'),{recursive:true});await writeFile(resolve(out,'server/index.js'),worker);
try{await cp(resolve(root,'.openai'),resolve(out,'.openai'),{recursive:true});}catch(e){if(e.code!=='ENOENT')throw e;}
await cp(resolve(root,'drizzle'),resolve(out,'drizzle'),{recursive:true});
console.log(JSON.stringify({output:resolve(out,'server/index.js'),bytes:Buffer.byteLength(worker),assetCount:Object.keys(assets).length}));
