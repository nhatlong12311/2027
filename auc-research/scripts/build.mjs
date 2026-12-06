import { readFile,writeFile,mkdir,readdir,cp } from 'node:fs/promises';
import { resolve,dirname,extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(root,'dist');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8'};
const assets={};
for(const file of await readdir(resolve(root,'public'))){assets['/'+file]={body:await readFile(resolve(root,'public',file),'utf8'),type:mime[extname(file)]||'text/plain; charset=utf-8'};}
assets['/']=assets['/index.html'];
const { DEFAULT_SETTINGS } = await import('../public/engine.js');
let engine='const DEFAULT_SETTINGS='+JSON.stringify(DEFAULT_SETTINGS)+';';
let api=await readFile(resolve(root,'server/api.js'),'utf8');
let storage=await readFile(resolve(root,'server/cloud-store.js'),'utf8');
api=api.replace(/^import .*;\n/gm,'');storage=storage.replace(/^import .*;\n/gm,'');
const worker=`${engine}\n${api}\n${storage}\nconst STATIC_ASSETS=${JSON.stringify(assets)};\nexport default {async fetch(request,env){const url=new URL(request.url);if(url.pathname.startsWith('/api/')){if(!env.DB)return json({error:'Cơ sở dữ liệu chưa sẵn sàng.'},503);return handleApi(request,new CloudStore(env.DB),request.headers.get('oai-authenticated-user-id'));}const asset=STATIC_ASSETS[url.pathname];if(!asset)return new Response('Không tìm thấy trang',{status:404});return new Response(asset.body,{headers:{'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'}});}};\n`;
await mkdir(resolve(out,'server'),{recursive:true});await writeFile(resolve(out,'server/index.js'),worker);
try{await cp(resolve(root,'.openai'),resolve(out,'.openai'),{recursive:true});}catch(e){if(e.code!=='ENOENT')throw e;}
await cp(resolve(root,'drizzle'),resolve(out,'drizzle'),{recursive:true});
console.log(JSON.stringify({output:resolve(out,'server/index.js'),bytes:Buffer.byteLength(worker),assetCount:Object.keys(assets).length}));
