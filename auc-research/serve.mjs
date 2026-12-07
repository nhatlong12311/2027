import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, extname } from 'node:path';
import { handleApi } from './server/api.js';
import { LocalStore } from './server/local-store.js';

const root=fileURLToPath(new URL('.',import.meta.url));
const port=Number(process.env.AUC_PORT || 8714);
const store=new LocalStore(join(root,'runtime','research-data.json'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','.json':'application/json; charset=utf-8'};
const server=createServer(async(req,res)=>{
  try {
    const allowed=new Set([`127.0.0.1:${port}`,`localhost:${port}`]);
    if(!allowed.has(req.headers.host)){res.writeHead(403);return res.end('Host không hợp lệ.');}
    const url=new URL(req.url,`http://${req.headers.host}`);
    let result;
    if(url.pathname.startsWith('/api/')){
      const init={method:req.method,headers:req.headers};
      if(!['GET','HEAD'].includes(req.method)){init.body=req;init.duplex='half';}
      result=await handleApi(new Request(url,init),store,'local-user');
    }else{
      const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
      if(!/^[a-zA-Z0-9_.-]+$/.test(name))throw new Error('not found');
      result=new Response(await readFile(join(root,'public',name)),{headers:{'Content-Type':types[extname(name)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    }
    res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
  }catch{res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Không tìm thấy trang.');}
});
server.listen(port,'127.0.0.1',()=>console.log(`Biểu mẫu AUC: http://127.0.0.1:${port}\nDữ liệu lưu ở máy này. Bấm Sao lưu định kỳ. Giữ Terminal mở.`));
