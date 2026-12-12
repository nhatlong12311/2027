import {readFile,writeFile,mkdir,rm,lstat,readdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
export const PAGES_ASSETS=Object.freeze(["stop-analysis.js","stop-data.js","stop-results.js","stop-worker.js","prospective-worker.js","prospective.js","stop-crf.js","early-stop.js","stop-ui.js","analysis-worker.js","app.js","bayesian-template.js","bayesian-validation.js","bayesian-worker.js","candidate-models.js","engine.js","index.html","manuscript-charts.js","manuscript-content.js","pharmadesk.css","pk-crosscheck.xlsx","protocol-content.js","reports.js","research-ui.js","sample-size.js","shared-research.js","statistics-exact.js","study-quality.js","styles.css","workbook.js"]);
function replaceExactly(s,a,b){if(s.split(a).length!==2)throw Error("Unexpected preview source anchor: "+a.slice(0,100));return s.replace(a,()=>b);}

function previewApp(s){
 const replace=(a,b)=>{s=replaceExactly(s,a,b)};
 replace("async function api(path,options={}){","async function api(path,options={}){throw new Error('GitHub Pages là bản xem thử, không có API dữ liệu thật.');}\nasync function privateApiDisabled(path,options={}){");
 // Do not read or write draft localStorage on the shared github.io origin.
 replace("function draftBundle(){","function draftBundle(){return {};}\nfunction privateDraftBundleDisabled(){");
 replace("function storeDraft(){","function storeDraft(){}\nfunction privateStoreDraftDisabled(){");
 replace("function clearDraft(){","function clearDraft(){}\nfunction privateClearDraftDisabled(){");
 replace("async function init(){try{await loadState();}catch(error){state.error=error.message;state.connected=false;}","async function init(){state.demo=true;state.connected=false;state.storage='preview';state.demoRecords=[...createDemoRecords().map(r=>({...r,isDemo:true})),...createBayesianDemoRecords(),...combinedDemo(stopDemo())];state.demoSettings={...clone(DEFAULT_SETTINGS),dataLockedAt:''};invalidate();");
 replace("async function exitDemo(){","async function exitDemo(){toast('GitHub Pages chỉ hỗ trợ dữ liệu giả lập. Không nhập dữ liệu bệnh nhân tại đây.');}\nasync function privateExitDemoDisabled(){");
 replace("async function newRecord(){","async function newRecord(){const r=state.demoRecords[0];if(r)await openRecord(r.id);}\nasync function privateNewRecordDisabled(){");
 replace("async function reload(){","async function reload(){await navigate('overview');}\nasync function privateReloadDisabled(){");
 replace("async function runAction(action){","async function runAction(action){if(!pagesAllowedAction(action)){toast('Chỉ xem dữ liệu giả lập trên GitHub Pages.');return;}");
 replace("if(!el||el.disabled)return;event.preventDefault();try{","if(!el||el.disabled)return;event.preventDefault();if(el.dataset.removeDose!==undefined||el.dataset.removeScr!==undefined)return;try{");
 replace("document.addEventListener('input',event=>{const el=event.target;","document.addEventListener('input',event=>{const el=event.target;if(el.dataset.path||el.dataset.setting||el.dataset.nephrotoxin||el.dataset.modelSetting)return;");
 replace("document.addEventListener('change',event=>{const el=event.target;","document.addEventListener('change',event=>{const el=event.target;if(el.dataset.path||el.dataset.setting||el.dataset.nephrotoxin||el.dataset.modelSetting||el.id==='import-file')return;");
 replace("async function importFiles(files){","async function importFiles(files){toast('Không nhập dữ liệu vào bản GitHub Pages.');}\nasync function privateImportDisabled(files){");
 replace("<strong>DỮ LIỆU MINH HỌA.</strong> Không phải hồ sơ bệnh nhân hoặc kết quả thực tế.</span><button class=\"btn compact\" data-action=\"exit-demo\">Thoát minh họa</button>","<strong>GITHUB PAGES · CHỈ XEM DỮ LIỆU GIẢ LẬP.</strong> Không nhập hồ sơ bệnh nhân; không lưu dữ liệu nghiên cứu thật. </span><a class=\"btn compact\" href=\"https://vancomycin-auc-icu-2027-nhatlong.bountifulhornbill2.chatgpt.site/\" target=\"_blank\" rel=\"noopener noreferrer\">Trang riêng tư (bản cũ)</a>");
 replace("Dữ liệu minh họa chỉ dùng trong phiên này, không ghi vào hồ sơ nghiên cứu thật.","Bản GitHub Pages chỉ xem dữ liệu giả lập có sẵn. Không có cơ sở dữ liệu, không lưu dữ liệu thật.");
 replace("if(state.view==='case'&&state.step===4)mountStop(","protectPagesControls();\n if(state.view==='case'&&state.step===4)mountStop(");
 s+="\n"+pagesAllowedAction.toString()+"\n"+protectPagesControls.toString()+"\n";
 return s;
}

function pagesAllowedAction(action){
 return typeof action==='string'&&(['new','demo','exit-demo','navigate-records','reload','templates','excel','export-data','report-docx','report-html','backup','bayes-run','bayes-report','bayes-json','bayes-csv','bayes-template-json','bayes-feasibility','shared-export','refresh-results'].includes(action)||action==='prospective-export'||['stop-run','stop-sim','stop-report','stop-export'].includes(action)||action.startsWith('stop-open:')||action.startsWith('lab-pane:')||action.startsWith('shared-csv:')||action.startsWith('bayes-template-csv:'));
}

function protectPagesControls(){
 for(const el of document.querySelectorAll('[data-path],[data-setting],[data-nephrotoxin],[data-model-setting],#import-file,[data-remove-dose],[data-remove-scr]'))el.disabled=true;
 for(const el of document.querySelectorAll('[data-action]')){
  const action=el.dataset.action;
  if(!pagesAllowedAction(action)||action==='exit-demo'||action==='demo'){el.disabled=true;el.hidden=true;}
  if(action==='new'){el.textContent='Xem phiếu mẫu';el.setAttribute('aria-label','Mở phiếu giả lập chỉ đọc');}
 }
}

function previewHtml(s){
 let h=replaceExactly(s,'<meta name="description" content="PharmaDesk Research 2027: một hồ sơ vancomycin cho Bayesian, AUC ICU và ngừng sớm tại ICU.">','<meta name="description" content="PharmaDesk Research 2027 — xem thử chỉ với dữ liệu giả lập. Không nhập hoặc lưu hồ sơ bệnh nhân.">\n  <meta name="robots" content="noindex,nofollow">\n  <meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; connect-src \'self\'; worker-src \'self\' blob:; object-src \'none\'; base-uri \'none\'; form-action \'none\'">');
 h=replaceExactly(h,'href="/styles.css"','href="./styles.css"');h=replaceExactly(h,'href="/pharmadesk.css"','href="./pharmadesk.css"');h=replaceExactly(h,'src="/app.js"','src="./app.js"');return h;
}
export async function buildPages(destination=join(root,'dist','pages')){
 const out=resolve(destination),defaultOut=resolve(root,'dist','pages');
 if(out===defaultOut)await rm(out,{recursive:true,force:true});
 await mkdir(out,{recursive:true});
 if((await readdir(out)).length)throw Error('Pages output directory must be empty');
 for(const name of PAGES_ASSETS){
  const input=join(root,'public',name);if(!(await lstat(input)).isFile())throw Error('Nonregular Pages asset '+name);
  const data=await readFile(input);
  await writeFile(join(out,name),name==='app.js'?previewApp(data.toString('utf8')):name==='index.html'?previewHtml(data.toString('utf8')):data);
 }
 await writeFile(join(out,'.nojekyll'),'');
 console.log(JSON.stringify({output:out,mode:'synthetic_read_only',assets:PAGES_ASSETS.length}));return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await buildPages();
