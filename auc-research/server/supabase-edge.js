import {handleApi} from './api.js';
import {SupabaseStore,createRestTransport} from './supabase-store.js';
const ORIGIN='https://nhatlong12311.github.io';
const cors={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'GET,PUT,POST,OPTIONS','Access-Control-Max-Age':'600','Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply=(status,error)=>new Response(JSON.stringify({error}),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
export function createEdgeHandler({url,anonKey,serviceKey,fetcher=fetch}){
 const transport=createRestTransport(url,serviceKey,fetcher),store=new SupabaseStore(transport);
 return async req=>{
  if(req.headers.get('Origin')!==ORIGIN)return reply(403,'Origin không được phép.');
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  const token=req.headers.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return reply(401,'Cần đăng nhập.');
  try{
   const auth=await fetcher(url+'/auth/v1/user',{headers:{apikey:anonKey,Authorization:token}});
   if(!auth.ok)return reply(401,'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
   const user=await auth.json(),actor=user.id;
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(actor||'')||!user.email_confirmed_at||user.is_anonymous===true)return reply(403,'Cần tài khoản email đã xác nhận.');
   if(!await transport.approved(actor))return reply(403,'Tài khoản chưa được cấp quyền nghiên cứu.');
   const route=new URL(req.url).searchParams.get('path')||'';
   if(!/^\/api\/(?:state|backup|settings|import|records\/AUC-[A-Za-z0-9-]{1,32})$/.test(route))return reply(404,'Không tìm thấy chức năng.');
   const headers=new Headers(req.headers);headers.delete('Authorization');headers.delete('apikey');headers.set('Origin',ORIGIN);
   const internal=new Request(ORIGIN+route,{method:req.method,headers,...(['GET','HEAD'].includes(req.method)?{}:{body:req.body,duplex:'half'})});
   const res=await handleApi(internal,store,actor),out=new Headers(res.headers);for(const [k,v] of Object.entries(cors))out.set(k,v);
   return new Response(res.body,{status:res.status,headers:out});
  }catch{return reply(503,'Chưa truy cập được kho nghiên cứu. Không xác nhận đã lưu.');}
 };
}
