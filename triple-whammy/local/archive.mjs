export function zipTextFiles(files){
 const enc=new TextEncoder(),parts=[],dirs=[];let offset=0;
 const crc=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 const header=(n,fill)=>{const b=new Uint8Array(n);fill(new DataView(b.buffer));return b;};
 for(const [name,text] of Object.entries(files)){
  const filename=enc.encode(name),body=text instanceof Uint8Array?text:enc.encode(text),hash=crc(body),local=header(30,v=>{v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,hash,true);v.setUint32(18,body.length,true);v.setUint32(22,body.length,true);v.setUint16(26,filename.length,true);});
  parts.push(local,filename,body);const directory=header(46,v=>{v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint32(16,hash,true);v.setUint32(20,body.length,true);v.setUint32(24,body.length,true);v.setUint16(28,filename.length,true);v.setUint32(42,offset,true);});dirs.push(directory,filename);offset+=local.length+filename.length+body.length;
 }
 const size=dirs.reduce((n,x)=>n+x.length,0),n=Object.keys(files).length,end=header(22,v=>{v.setUint32(0,0x06054b50,true);v.setUint16(8,n,true);v.setUint16(10,n,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);});
 return new Blob([...parts,...dirs,end],{type:'application/zip'});
}
