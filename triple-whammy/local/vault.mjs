// Local-only archive. All record content, settings, user code, timestamps and revisions are encrypted.
import {emptyData,validateData,codeOk,validateLedger} from '../public/schema.mjs';
const enc=new TextEncoder(),magic=enc.encode('TWLOCAL1'),limit=64*1024*1024;
const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const digest=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
const bad='Sai mật khẩu hoặc tệp sổ đã bị thay đổi, hỏng hay thiếu dữ liệu.';
function check(n,msg){if(!n)throw Error(msg);}
async function derive(password,salt){
 const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
function audit(actor,action){
 check(codeOk(actor)&&!actor.toUpperCase().startsWith('SIM-'),'Dùng mã người nhập gồm chữ, số, dấu gạch ngang hoặc gạch dưới.');
 return {actor,action,at:new Date().toISOString()};
}
export async function freshBook(password,actor,ethics=''){
 check(typeof password==='string'&&password.trim().length>=12,'Mật khẩu cần ít nhất 12 ký tự.');
 const data=emptyData(),salt=bytes(16);
 data.settings.ethics_ref=ethics.trim();
 check(!/^SIM-/i.test(data.settings.ethics_ref),'Không dùng mã phê duyệt giả lập.');
 const history=[audit(actor,'Tạo sổ trống')];
 return {key:await derive(password,salt),salt,book:{id:crypto.randomUUID(),version:0,data,history}};
}
export function revised(session,data,actor,action){
 check(!session.book.analysis&&!session.book.data.settings.locked,'Sổ đã khóa.');
 const clean=validateData(data);validateLedger(session.book.data,clean);
 if(!clean.settings.ethics_ref&&clean.tables.patients.length)throw Error('Cần ghi tham chiếu phê duyệt trước khi lưu dữ liệu nghiên cứu.');
 if(session.book.data.tables.patients.length&&clean.settings.ethics_ref!==session.book.data.settings.ethics_ref)throw Error('Không thay tham chiếu khi sổ đã có hồ sơ.');
 const book={id:session.book.id,version:session.book.version+1,data:clean,history:[...session.book.history,audit(actor,action)]};
 return {...session,book};
}
export async function seal({key,salt,book}){
 const header=new Uint8Array(36);header.set(magic);header.set(salt,8);header.set(bytes(12),24);
 const payload=enc.encode(JSON.stringify(book));
 check(payload.length+52<=limit,'Tệp vượt giới hạn 64 MiB của sổ một máy. Dữ liệu cũ vẫn được giữ.');
 const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:header.slice(24),additionalData:header},key,payload));
 const out=new Uint8Array(header.length+cipher.length);out.set(header);out.set(cipher,36);return out;
}
export async function unseal(buffer,password){
 const raw=new Uint8Array(buffer);
 check(raw.length>52&&raw.length<=limit&&eq(raw.slice(0,8),magic),'Tệp không phải sổ .twdb hợp lệ hoặc vượt 64 MiB.');
 const salt=raw.slice(8,24),key=await derive(password,salt);
 let book;
 try{
  const payload=await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(24,36),additionalData:raw.slice(0,36)},key,raw.slice(36));
  book=JSON.parse(new TextDecoder().decode(payload));
 }catch{throw Error(bad);}
 check(book&&Number.isSafeInteger(book.version)&&book.version>=0&&Array.isArray(book.history)&&book.history.length===book.version+1&&book.id,bad);
 book.data=validateData(book.data);
 if(book.analysis){
  const hash=Array.from(await digest(enc.encode(JSON.stringify(book.data))),v=>v.toString(16).padStart(2,'0')).join('');
  check(book.analysis.source_hash===hash&&book.analysis.source_version===book.version&&book.analysis.schema==='TW-analysis-1','Bản phân tích không khớp dữ liệu. Hãy chạy lại trên sổ gốc.');
 }
 return {key,salt,book,fingerprint:await digest(raw)};
}
export async function readBook(file,password){
 check(file&&file.size>0&&file.size<=limit,'Chọn tệp sổ .twdb không trống, tối đa 64 MiB.');
 return unseal(await file.arrayBuffer(),password);
}
// File System Access writes to a temporary stream. Recheck the revision after
// obtaining the exclusive writer, then read back the committed file before success.
export async function verifiedWrite(handle,raw,previous=null){
 check(/\.twdb$/i.test(handle.name),'Chỉ lưu vào tệp đuôi .twdb.');
 const fingerprint=await digest(raw);
 let stream;
 try{
  stream=await handle.createWritable({mode:'exclusive'});
  const current=await handle.getFile();
  if(previous){
   check(current.size>0&&current.size<=limit&&eq(await digest(await current.arrayBuffer()),previous),'Tệp đã thay đổi ở nơi khác. Đóng sổ rồi mở lại bản mới nhất trước khi nhập tiếp.');
  }else check(current.size===0,'Tên này đã có dữ liệu. Hãy tạo tên mới để tránh ghi đè.');
  await stream.write(raw);
  await stream.close();stream=null;
  const saved=await handle.getFile();
  check(saved.size===raw.length&&eq(await digest(await saved.arrayBuffer()),fingerprint),'Chưa xác minh được tệp vừa ghi. Mở lại tệp để kiểm tra trước khi tiếp tục.');
  return fingerprint;
 }catch(err){
  if(stream)try{await stream.abort();}catch{}
  throw err;
 }
}
