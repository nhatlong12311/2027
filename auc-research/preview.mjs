// Development preview only. Production authentication is implemented by Sites.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,extname} from 'node:path';
import {handleApi} from './server/api.js';
import {LocalStore} from './server/local-store.js';
const root=fileURLToPath(new URL('.',import.meta.url));
const args=process.argv.slice(2), port=Number(process.env.PORT || (args.includes('--port')?args[args.indexOf('--port')+1]:5173));
const store=new LocalStore(join(root,'.preview-data','synthetic-only.json'));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
createServer(async(req,res)=>{try{
  const forwarded=req.headers['x-forwarded-proto']||'http',base=`${forwarded}://${req.headers.host}`,url=new URL(req.url,base);let response;
  if(url.pathname.startsWith('/api/')){const init={method:req.method,headers:req.headers};if(!['GET','HEAD'].includes(req.method)){init.body=req;init.duplex='half';}response=await handleApi(new Request(url,init),store,'preview-user');}
  else{const name=url.pathname==='/'?'index.html':url.pathname.slice(1);if(!/^[a-zA-Z0-9_.-]+$/.test(name))throw new Error('404');response=new Response(await readFile(join(root,'public',name)),{headers:{'Content-Type':mime[extname(name)]||'application/octet-stream','Cache-Control':'no-store'}});}
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
}catch{res.writeHead(404);res.end('Not found');}}).listen(port,'0.0.0.0',()=>console.log(`Local: http://localhost:${port}`));
