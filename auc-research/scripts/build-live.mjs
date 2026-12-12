import {readFile,writeFile,mkdir,rm,lstat,readdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
import {PAGES_ASSETS} from './build-pages.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
export const LIVE_ASSETS=Object.freeze([...PAGES_ASSETS,'research-auth.js']);
function replace(s,a,b){if(s.split(a).length!==2)throw Error("Unexpected live source anchor: "+a.slice(0,100));return s.replace(a,()=>b);}

function liveApp(s){
 const r=(a,b)=>{s=replace(s,a,b);};
 s="import {createResearchClient} from './research-auth.js';\nconst researchClient=createResearchClient();\nconst memoryDrafts={real:{},demo:{}};\n"+s;
 r("async function api(path,options={}){","async function api(path,options={}){return researchClient.api(path,options);}\nasync function unusedPrivateApi(path,options={}){");
 r("function draftBundle(){","function draftBundle(){return memoryDrafts[state.demo?'demo':'real'];}\nfunction unusedPrivateDraftBundle(){");
 r("function storeDraft(){","function storeDraft(){if(!state.current)return;draftBundle()[state.currentDraftKey||state.current.id]={record:structuredClone(state.current),step:state.step,savedAt:new Date().toISOString()};}\nfunction unusedPrivateStoreDraft(){");
 r("function clearDraft(){","function clearDraft(){delete draftBundle()[state.currentDraftKey||state.current?.id];}\nfunction unusedPrivateClearDraft(){");
 r("async function init(){try{await loadState();}catch(error){state.error=error.message;state.connected=false;}","async function init(){renderLogin();}\nasync function openAuthorizedWorkspace(){try{await loadState();}catch(error){state.connected=false;throw error;}");
 r("async function exitDemo(){","async function exitDemo(){if(!researchClient.isSignedIn()){state.demo=false;state.current=null;state.demoRecords=[];state.dirty=false;invalidate();renderLogin();return;}");
 r("state.demoSettings={...clone(state.settings),dataLockedAt:''};","state.demoSettings={...clone(DEFAULT_SETTINGS),dataLockedAt:''};");
 r("UTC+07:00</span><button class=\"pd-settings\"","UTC+07:00</span>${researchClient.isSignedIn()?'<button class=\"btn compact\" data-action=\"research-signout\">Đăng xuất</button>':''}<button class=\"pd-settings\"");
 r("async function runAction(action){","async function runAction(action){if(action==='research-signout'){await logoutResearch();return;}if(!researchClient.isSignedIn()&&!state.demo)return;");
 r("async function navigate(view){","async function navigate(view){if(!researchClient.isSignedIn()&&!state.demo){renderLogin();return;}");
 r("async function render(){","async function render(){if(!researchClient.isSignedIn()&&!state.demo){renderLogin();return;}");
 r("async function openRecord(id,{recover=false}={}){","async function openRecord(id,{recover=false}={}){if(!researchClient.isSignedIn()&&!state.demo)return;");
 r("Cơ sở dữ liệu riêng của site. Sau khi máy chủ xác nhận lưu, mở lại bằng tài khoản được phép trên thiết bị khác.","Cơ sở dữ liệu Supabase riêng của nghiên cứu. Sau khi máy chủ xác nhận lưu, mở lại bằng tài khoản được cấp quyền trên thiết bị khác.");
 s=s.replaceAll("trong trình duyệt này","trong phiên đang mở").replaceAll("trong trình duyệt","trong phiên đang mở").replaceAll("trên trình duyệt","trong phiên đang mở");
 r("if(state.dirty){storeDraft();event.preventDefault();event.returnValue='';}","if(!state.demo&&(state.dirty||Object.keys(memoryDrafts.real).length)){storeDraft();event.preventDefault();event.returnValue='';}");
 s+="\n"+renderLogin.toString()+"\n"+logoutResearch.toString()+"\n";
 return s;
}

function renderLogin(message=''){
 const app=$('#app');
 app.innerHTML='<div class="pd-shell"><main class="content pd-content"><section class="card" style="max-width:440px;margin:8vh auto;padding:30px"><div class="pd-brand"><span class="pd-logo">+</span><span>PharmaDesk<small>NGHIÊN CỨU VANCOMYCIN</small></span></div><h1 style="margin-top:26px">Đăng nhập nghiên cứu</h1><p class="muted">Dùng tài khoản được quản trị viên cấp quyền. Một hồ sơ cho ba nghiên cứu vancomycin. AUC ICU, Bayesian và ngừng sớm tại ICU.</p><form id="research-login" autocomplete="on"><div class="field"><label for="research-email">Email</label><input id="research-email" type="email" name="email" autocomplete="username" required></div><div class="field"><label for="research-password">Mật khẩu</label><input id="research-password" type="password" name="password" autocomplete="current-password" required></div><p id="research-login-error" role="alert" class="muted">'+esc(message)+'</p><button class="btn primary" type="submit" style="width:100%">Đăng nhập</button></form><div class="button-row" style="margin-top:16px"><button id="research-demo" class="btn">Xem minh họa</button></div><p class="table-note">Chỉ nhập dữ liệu đã giả danh sau phê duyệt bệnh viện. Bản nháp chưa lưu mất khi đóng trang. Không đăng ký công khai trên website; liên hệ người quản trị để cấp quyền.</p></section></main></div>';
 $('#research-login').onsubmit=async event=>{
  event.preventDefault();const form=event.currentTarget,btn=form.querySelector('button[type="submit"]'),email=form.elements.email.value,password=form.elements.password.value;
  btn.disabled=true;$('#research-demo').disabled=true;form.elements.password.value='';
  try{await researchClient.signIn(email,password);await openAuthorizedWorkspace();}
  catch(e){await researchClient.signOut();renderLogin(e.message||'Chưa kết nối được.');}
 };
 $('#research-demo').onclick=async()=>{await activateDemo();};
}

async function logoutResearch(){
 if(state.saving||state.bayesianBusy){toast('Hãy chờ thao tác lưu hoặc tính đang chạy kết thúc.');return;}
 if(state.dirty||Object.keys(memoryDrafts.real).length){const ok=await showDialog({title:'Đăng xuất?',message:'Có bản nháp chưa lưu trong phiên. Nếu đăng xuất, các bản nháp này sẽ mất. Hồ sơ đã lưu trên máy chủ vẫn còn.',confirmLabel:'Đăng xuất'});if(!ok)return;}
 await researchClient.signOut();
 location.replace(location.pathname);
}

function liveHtml(s){
 let h=s.replace('href="/styles.css"','href="./styles.css"').replace('href="/pharmadesk.css"','href="./pharmadesk.css"').replace('src="/app.js"','src="./app.js"');
 return replace(h,'<meta name="theme-color" content="#f7f5f3">','<meta name="theme-color" content="#f7f5f3">\n  <meta name="robots" content="noindex,nofollow">\n  <meta name="referrer" content="no-referrer">\n  <meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; connect-src \'self\' https://cghtubmhuvlksdpaxwfx.supabase.co; worker-src \'self\' blob:; object-src \'none\'; base-uri \'none\'; form-action \'none\'">');
}
export {liveApp,liveHtml};
export async function buildLive(destination=join(root,'dist','pages')){
 const out=resolve(destination);
 if(out===resolve(root,'dist','pages'))await rm(out,{recursive:true,force:true});
 await mkdir(out,{recursive:true});if((await readdir(out)).length)throw Error('Live output directory must be empty');
 for(const name of LIVE_ASSETS){const input=join(root,'public',name);if(!(await lstat(input)).isFile())throw Error('Nonregular asset '+name);const data=await readFile(input);await writeFile(join(out,name),name==='app.js'?liveApp(data.toString()):name==='index.html'?liveHtml(data.toString()):data);}
 await writeFile(join(out,'.nojekyll'),'');console.log(JSON.stringify({mode:'authenticated_supabase',assets:LIVE_ASSETS.length}));return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await buildLive();
