import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Run the actual standalone scripts with an inert DOM. No real data are needed.
function load(file, expose) {
  const html=readFileSync(new URL(file,import.meta.url),'utf8');
  assert.ok(html.includes("connect-src 'none'"));
  assert.doesNotMatch(html, /<script[^>]+src=|\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB)\b/);
  const script=html.split('<script>')[1].split('</script>')[0];
  const element=()=>({append(){},add(){},replaceChildren(){},value:''});
  const document={getElementById:element,createElement:element,querySelectorAll:()=>[]};
  return runInNewContext(script+'\n;({'+expose+'})',{document,TextDecoder},{timeout:3000});
}
const rx=load('tra-nhom-thuoc.html','makeCohort, db, getmatch');
const labs=load('creatinin.html','labDate, monthEnd, labType, base, analyze, csvIndex, identifyIndex');
test('Không nạp sẵn dữ liệu',()=>{
  assert.equal(rx.db.size,0);
  assert.equal(labs.base.size,0);
});
test('Viên phối hợp, thuốc kèm và ưu tiên năm nhóm',()=>{
  const combo=[0,1,1,0,0,0], oral=[0,0,0,1,1,0], para=[0,0,0,0,1,0], gel=[0,0,0,0,0,1];
  for(const [i,extra] of [[],[gel,oral],[para],[para,gel],[gel]].entries()){
    const bundle=rx.makeCohort();
    for(const flags of [combo,...extra])bundle.add({patient:'SIM-A',day:40000,order:'SIM-Y',flags});
    for(const rows of Object.values(bundle.finish()))assert.equal(rows[0].group,i+1);
  }
});
test('Tách cách đếm và giới hạn thời gian dự kiến',()=>{
  const make=(days,later)=>{
    const bundle=rx.makeCohort();
    bundle.add({patient:'SIM-B',day:40000,days,order:'SIM-1',flags:[1,0,1,0,0,0]});
    bundle.add({patient:'SIM-B',day:40000+later,days:3,order:'SIM-2',flags:[0,0,0,1,0,0]});
    return bundle.finish();
  };
  assert.equal(make(2,0).order[0].group,1);
  assert.equal(make(2,0).day[0].group,2);
  assert.equal(make(2,1).day[0].group,1);
  assert.equal(make(2,1).overlap[0].group,2);
  assert.equal(make(2,2).overlap[0].group,1);
  assert.equal(make(null,1).overlap[0].group,1);
});
test('Ngày cuối tháng, năm nhuận và ngày chuyển năm',()=>{
  const d=labs.labDate;
  assert.equal(labs.monthEnd(d('31/01/2032')),d('29/02/2032'));
  assert.equal(labs.monthEnd(d('31/01/2031')),d('28/02/2031'));
  assert.equal(labs.monthEnd(d('31/12/2031')),d('31/01/2032'));
  assert.equal(d('29/02/2031'),null);
});
test('Nhận mốc CSV, tính cả hai đầu và loại kết quả không phù hợp',()=>{
  const rows=labs.csvIndex('Mã y tế,Ngày triple whammy,Nhóm\r\nSIM-X,31/01/2032,Triple whammy');
  assert.equal(labs.identifyIndex(rows[0],false).group,2);
  const start=labs.labDate(rows[1][1]);
  labs.base.set('SIM-X',[[start,labs.monthEnd(start),2]]);
  const columns={code:0,date:1,assay:2,value:3,specimen:4,unit:5};
  const read=(day,assay='Creatinin',sample='Máu')=>labs.analyze(
    ['SIM-X',day,assay,'83',sample,'µmol/L'],columns,3,['Mã y tế','Ngày XN'],'SIM'
  ).records?.length||0;
  assert.equal(read('31/01/2032'),1);
  assert.equal(read('29/02/2032'),1);
  assert.equal(read('30/01/2032'),0);
  assert.equal(read('01/03/2032'),0);
  assert.equal(read('01/02/2032','Creatinin','Nước tiểu'),0);
  assert.equal(read('01/02/2032','eGFR (creatinin)'),0);
  labs.base.clear();
});
