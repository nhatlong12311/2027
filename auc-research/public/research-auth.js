// Public configuration only. The private service role stays on the server.
export const SUPABASE_URL='https://cghtubmhuvlksdpaxwfx.supabase.co';
export const PUBLIC_KEY="sb_publishable_Qfr4OMwoz313kZd0OLaiaw_EK0kGwds";
export function createResearchClient({fetcher=fetch,url=SUPABASE_URL,key=PUBLIC_KEY}={}){
 let session=null,renewal=null;
 function fail(message,status){const e=new Error(message);e.status=status;throw e;}
 async function signIn(email,password){
  session=null;
  const res=await fetcher(url+'/auth/v1/token?grant_type=password',{method:'POST',cache:'no-store',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email,password})});
  let data={};try{data=await res.json();}catch{}
  if(!res.ok||!data.access_token||!data.refresh_token)fail('Không đăng nhập được. Kiểm tra email, mật khẩu hoặc quyền tài khoản.',res.status);
  session={access:data.access_token,refresh:data.refresh_token,expires:Date.now()+Number(data.expires_in||3600)*1000};
 }
 async function token(){
  if(!session)fail('Cần đăng nhập.',401);
  if(Date.now()<session.expires-30000)return session.access;
  if(!renewal){const prior=session;renewal=(async()=>{
   const res=await fetcher(url+'/auth/v1/token?grant_type=refresh_token',{method:'POST',cache:'no-store',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:prior.refresh})});
   const data=await res.json();if(session!==prior||!res.ok||!data.access_token||!data.refresh_token)fail('Phiên đăng nhập đã hết hạn. Kiểm tra bản nháp trước khi đóng trang.',401);
   session={access:data.access_token,refresh:data.refresh_token,expires:Date.now()+Number(data.expires_in||3600)*1000};return session.access;
  })().finally(()=>renewal=null);}
  return renewal;
 }
 async function api(path,options={}){
  if(!/^\/api\/(?:state|backup|settings|import|records\/AUC-[A-Za-z0-9-]{1,32})$/.test(path))fail('Chức năng không hợp lệ.',400);
  const jwt=await token(),res=await fetcher(url+'/functions/v1/pharmadesk-research?'+new URLSearchParams({path}),{...options,cache:'no-store',headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+jwt}});
  let data={};try{data=await res.json();}catch{fail('Máy chủ trả về phản hồi không hợp lệ.',res.status);}
  if(!res.ok)fail(data.error||'Yêu cầu chưa hoàn tất.',res.status);
  return data;
 }
 async function signOut(){const old=session;session=null;if(old){try{await fetcher(url+'/auth/v1/logout?scope=local',{method:'POST',cache:'no-store',headers:{apikey:key,Authorization:'Bearer '+old.access}});}catch{}}}
 return {signIn,signOut,api,isSignedIn:()=>!!session};
}
