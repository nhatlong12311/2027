/** Build the editable one-patient PK cross-check workbook.
 * Author with the bundled @oai/artifact-tool runtime in a temporary directory.
 * Copy this script there; symlink node_modules to CODEX_PRIMARY_RUNTIME_NODE_MODULES.
 * Usage: "$CODEX_PRIMARY_RUNTIME_NODE" build-pk-workbook.mjs <repo-root> <output-dir>
 * After export, apply the spreadsheet skill's set_default_font.py --middle
 * with output role "Ket qua" and input roles "Nhap lieu", "Lich su truyen".
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {Workbook,SpreadsheetFile,FileBlob} from '@oai/artifact-tool';

assert.ok(process.argv[2],'Usage: build-pk-workbook.mjs <repo-root> [output-dir]');
const repo=path.resolve(process.argv[2]);
const outputDir=path.resolve(process.argv[3]||path.join(repo,'public'));
await fs.mkdir(outputDir,{recursive:true});
const wb=Workbook.create(),out=wb.worksheets.add('Ket qua'),input=wb.worksheets.add('Nhap lieu'),doses=wb.worksheets.add('Lich su truyen');
const FONT='Helvetica Neue',INK='#233B50',GRAY='#F2F2F2',AMBER='#FFF2CC';
const value=(sh,cell,v)=>sh.getRange(cell).values=[[v]],formula=(sh,cell,f)=>sh.getRange(cell).formulas=[[f]];
function setup(sh,title,lastCol,lastRow){
  sh.showGridLines=false;
  sh.getRange(`A1:${lastCol}${lastRow}`).format.font={name:FONT,size:10,color:'#202124'};
  sh.getRange(`A1:${lastCol}${lastRow}`).format.verticalAlignment='center';
  sh.getRange(`B5:${lastCol}${lastRow}`).format.rowHeight=14;
  sh.getRange(`A1:A${lastRow}`).format.columnWidth=2.83203125;
  value(sh,'B2',title);value(sh,'B3',sh.name);
  sh.getRange(`B2:${lastCol}2`).format.borders={bottom:{style:'thin',color:'#B7C9D5'}};
  sh.getRange('B2').format.font={name:FONT,size:14,color:INK,bold:true};
  sh.getRange('B2').format.rowHeight=23;
}
function section(sh,row,text,last='E'){
  value(sh,`A${row}`,'x');sh.getRange(`A${row}`).format.font={color:'#B5BDC4',size:10};
  value(sh,`B${row}`,text);sh.getRange(`B${row}:${last}${row}`).format.fill=GRAY;
  sh.getRange(`B${row}:${last}${row}`).format.font={bold:true,color:INK,size:10};
}
setup(out,'Đối chiếu dược động học vancomycin','E',40);
setup(input,'Nhập dữ liệu và các bước tính PK','F',78);
setup(doses,'Lịch sử từng liều thực truyền','J',507);
out.getRange('B1:B40').format.columnWidth=43;
out.getRange('C1:C40').format.columnWidth=23;
out.getRange('D1:D40').format.columnWidth=17;
out.getRange('E1:E40').format.columnWidth=38;
input.getRange('B1:B78').format.columnWidth=43;
input.getRange('C1:C78').format.columnWidth=25;
input.getRange('D1:D78').format.columnWidth=18;
input.getRange('E1:E78').format.columnWidth=36;
input.getRange('F1:F78').format.columnWidth=18;
doses.getRange('B1:B507').format.columnWidth=10;
doses.getRange('C1:C507').format.columnWidth=15;
doses.getRange('D1:E507').format.columnWidth=23;
doses.getRange('F1:F507').format.columnWidth=15;
doses.getRange('G1:G507').format.columnWidth=16;
doses.getRange('H1:H507').format.columnWidth=22;
doses.getRange('I1:I507').format.columnWidth=31;
doses.getRange('J1:J507').format.columnWidth=13;
doses.freezePanes.freezeRows(7);doses.freezePanes.freezeColumns(2);

value(out,'B5','Mã nghiên cứu');formula(out,'C5',"=IF('Nhap lieu'!C7=\"\",\"\",'Nhap lieu'!C7)");
value(out,'B6','Tình trạng phép tính');formula(out,'C6',"='Nhap lieu'!C47");
out.getRange('C6:E6').format.wrapText=true;out.getRange('C6:E6').format.rowHeight=30;
section(out,8,'Kết quả từ hai nồng độ và lịch sử liều');
out.getRange('B9:D9').values=[['Chỉ số','Giá trị','Đơn vị']];
out.getRange('B9:D9').format.fill=GRAY;out.getRange('B9:D9').format.horizontalAlignment='center';
const resultRows=[
 ['CrCl nền, Cockcroft–Gault',44,'mL/phút'],['Hằng số thải trừ ke',50,'giờ⁻¹'],['Thời gian bán thải',51,'giờ'],
 ['Cmax tại cuối truyền',52,'mg/L'],['Cmin tại liều kế tiếp',53,'mg/L'],['AUC24,TDM',54,'mg·h/L'],
 ['Vd cá thể qua chồng chất',55,'L'],['CL cá thể',56,'L/giờ'],['AUC24,ss cá thể',57,'mg·h/L'],
 ['Liều đầu tiên',58,'mg'],['Gần trạng thái ổn định',59,'Có / Chưa'],
];
for(let i=0;i<resultRows.length;i++){const [label,row,unit]=resultRows[i],r=10+i;value(out,`B${r}`,label);formula(out,`C${r}`,`='Nhap lieu'!C${row}`);value(out,`D${r}`,unit);}
out.getRange('C10:C20').setNumberFormat('#,##0.000');out.getRange('C10:C20').format.horizontalAlignment='right';
section(out,23,'Dự báo tiên nghiệm theo quy ước đề cương');
out.getRange('B24:E24').values=[['Phương trình','CL (L/giờ)','AUC24 (mg·h/L)','PE so với AUC24,ss']];
out.getRange('B24:E24').format.fill=GRAY;out.getRange('B24:E24').format.horizontalAlignment='center';
out.getRange('B24:E24').format.wrapText=true;out.getRange('B24:E24').format.rowHeight=28;
for(let i=0;i<3;i++){value(out,`B${25+i}`,['Rodvold, CG thống nhất','Llopis-Salvia, CG thống nhất','Goti, CG thống nhất'][i]);for(const [dest,src] of [['C','C'],['D','D'],['E','E']])formula(out,`${dest}${25+i}`,`='Nhap lieu'!${src}${64+i}`);}
out.getRange('C25:D27').setNumberFormat('#,##0.000');out.getRange('E25:E27').setNumberFormat('0.0%');out.getRange('C25:E27').format.horizontalAlignment='right';
value(out,'B30','Đối chiếu một ca nghiên cứu. Công cụ phân tích quần thể và Carkeet nằm trong ứng dụng.');
out.getRange('B30:E31').format.wrapText=true;out.getRange('B30').format.rowHeight=38;
value(out,'B31','n.a.: chưa đủ dữ liệu để tính sai số dự báo.');
value(out,'B33','Nhập thông tin ở “Nhap lieu” và từng liều ở “Lich su truyen”. Mọi ngày giờ là giờ Việt Nam.');
out.getRange('B33:E34').format.wrapText=true;out.getRange('B33').format.rowHeight=45;
value(out,'B36','Phép tính PK không tự xác nhận đủ tiêu chuẩn chọn mẫu hoặc an toàn kê liều.');
out.getRange('B36:E37').format.wrapText=true;out.getRange('B36').format.rowHeight=38;

section(input,5,'Dữ liệu cần nhập để đối chiếu một ca','F');
input.getRange('B6:E6').values=[['Thông tin','Giá trị nhập','Đơn vị / định dạng','Yêu cầu']];input.getRange('B6:E6').format.fill=GRAY;input.getRange('B6:E6').format.horizontalAlignment='center';
const inputs=[
 [7,'Mã nghiên cứu','','AUC-001','Không nhập thông tin nhận diện'],
 [8,'Tuổi','','năm','Người lớn, từ 18 tuổi'],[9,'Giới dùng cho Cockcroft–Gault','','Nam / Nữ','Chọn từ danh sách'],
 [10,'Cân nặng thực tế','','kg','Không làm tròn giá trị gốc'],[11,'Chiều cao (không bắt buộc)','','cm','Giữ trống nếu không có'],
 [12,'Creatinin nền','','giá trị gốc','Trong 24 giờ trước liều đầu'],[13,'Đơn vị creatinin','','mg/dL / µmol/L','Chọn đúng đơn vị'],
 [14,'Ngày giờ creatinin nền','','yyyy-mm-dd hh:mm','Giờ Việt Nam'],[15,'Liều duy trì','','mg/lần','Theo y lệnh ban đầu'],
 [16,'Khoảng cách liều theo y lệnh','','giờ','Dùng tính tổng liều mỗi ngày'],[17,'Thứ tự liều được lấy mẫu','','số nguyên','Khớp bảng lịch sử truyền'],
 [18,'Nồng độ đỉnh','','mg/L','Lớn hơn đáy dương'],[19,'Ngày giờ lấy mẫu đỉnh','','yyyy-mm-dd hh:mm','1–2 giờ sau kết thúc truyền'],
 [20,'Nồng độ đáy','','mg/L','Cặp mẫu cách nhau ít nhất 4 giờ'],[21,'Ngày giờ lấy mẫu đáy','','yyyy-mm-dd hh:mm','Trong 60 phút trước liều kế tiếp'],
 [22,'Ngày giờ bắt đầu liều kế tiếp','','yyyy-mm-dd hh:mm','Giờ thực truyền'],[23,'Đã nhập đủ lịch sử truyền?','','Có / Không','Kể cả liều nạp và gián đoạn'],
 [24,'Đầy đủ lịch sử truyền đến','','yyyy-mm-dd hh:mm','Ít nhất đến mẫu đáy'],[25,'Giới hạn định lượng dưới','','mg/L','Theo xét nghiệm bệnh viện'],
 [26,'Giới hạn định lượng trên','','mg/L','Theo xét nghiệm bệnh viện'],[27,'Phương pháp định lượng vancomycin','','tên phương pháp','Ghi để đối chiếu nguồn'],[28,'Phương pháp định lượng creatinin','','tên phương pháp','Ghi để đối chiếu nguồn'],
];
for(const [r,label,,unit,note] of inputs){value(input,`B${r}`,label);value(input,`D${r}`,unit);value(input,`E${r}`,note);}
input.getRange('C7:C28').format.fill=AMBER;input.getRange('C7:C28').format.font={color:'#0000FF',size:10};input.getRange('C7:C28').format.horizontalAlignment='right';
input.getRange('C8:C26').setNumberFormat('0.000');
for(const r of [14,19,21,22,24])input.getRange(`C${r}`).setNumberFormat('yyyy-mm-dd hh:mm');
for(const r of [7,9,13,23,27,28])input.getRange(`C${r}`).setNumberFormat('@');
input.getRange('C9').dataValidation={rule:{type:'list',values:['Nam','Nữ']}};
input.getRange('C13').dataValidation={rule:{type:'list',values:['mg/dL','µmol/L']}};
input.getRange('C23').dataValidation={rule:{type:'list',values:['Có','Không']}};
section(input,31,'Các bước tính và điều kiện áp dụng','F');
const calcLabels={33:['SCr nền sau đổi đơn vị','mg/dL'],34:['Thời điểm liều đầu tiên','ngày giờ'],35:['Bắt đầu liều lấy mẫu','ngày giờ'],36:['Kết thúc liều lấy mẫu','ngày giờ'],37:['Thời gian truyền liều lấy mẫu','giờ'],38:['Khoảng từ cuối truyền đến đỉnh','giờ'],39:['Khoảng từ đáy đến liều kế tiếp','giờ'],40:['Khoảng giữa hai mẫu','giờ'],41:['Khoảng liều lấy mẫu thực tế','giờ'],42:['SCr nền trước liều đầu','giờ'],43:['Tổng liều duy trì mỗi ngày','mg/ngày'],44:['CrCl nền','mL/phút'],45:['Cặp TDM hợp lệ về thời điểm','TRUE / FALSE'],46:['Lịch sử truyền đầy đủ, hợp lệ','TRUE / FALSE'],47:['Trạng thái tính PK',''],50:['ke','giờ⁻¹'],51:['Thời gian bán thải','giờ'],52:['Cmax tại cuối truyền','mg/L'],53:['Cmin ở liều kế tiếp','mg/L'],54:['AUC24,TDM theo khoảng thực tế','mg·h/L'],55:['Vd từ tổng đóng góp các liều','L'],56:['CL cá thể = ke × Vd','L/giờ'],57:['AUC24,ss từ liều duy trì / CL','mg·h/L'],58:['Liều đầu tiên','mg'],59:['Gần trạng thái ổn định','Có / Chưa']};
for(const [row,[label,unit]] of Object.entries(calcLabels)){value(input,`B${row}`,label);value(input,`D${row}`,unit);}
const F={
 33:'=IF(AND(COUNT(C12)=1,C12>0,OR(C13="mg/dL",C13="µmol/L")),IF(C13="µmol/L",C12/88.4,C12),"")',
 34:'=IF(AND(COUNTIFS(\'Lich su truyen\'!B8:B507,1)=1,SUMIFS(\'Lich su truyen\'!D8:D507,\'Lich su truyen\'!B8:B507,1)>0),SUMIFS(\'Lich su truyen\'!D8:D507,\'Lich su truyen\'!B8:B507,1),"")',
 35:'=IF(COUNT(C17)<>1,"",IF(AND(C17>0,C17=INT(C17),COUNTIFS(\'Lich su truyen\'!B8:B507,C17)=1,SUMIFS(\'Lich su truyen\'!D8:D507,\'Lich su truyen\'!B8:B507,C17)>0),SUMIFS(\'Lich su truyen\'!D8:D507,\'Lich su truyen\'!B8:B507,C17),""))',
 36:'=IF(COUNT(C17)<>1,"",IF(AND(C17>0,C17=INT(C17),COUNTIFS(\'Lich su truyen\'!B8:B507,C17)=1,SUMIFS(\'Lich su truyen\'!E8:E507,\'Lich su truyen\'!B8:B507,C17)>0),SUMIFS(\'Lich su truyen\'!E8:E507,\'Lich su truyen\'!B8:B507,C17),""))',
 37:'=IF(AND(COUNT(C35:C36)=2,C36>C35),(C36-C35)*24,"")',
 38:'=IF(AND(COUNT(C19,C36)=2,C19>C36),(C19-C36)*24,"")',
 39:'=IF(AND(COUNT(C21:C22)=2,C22>C21),(C22-C21)*24,"")',
 40:'=IF(AND(COUNT(C19,C21)=2,C21>C19),(C21-C19)*24,"")',
 41:'=IF(AND(COUNT(C22,C35)=2,C22>C35),(C22-C35)*24,"")',
 42:'=IF(COUNT(C14,C34)=2,(C34-C14)*24,"")',
 43:'=IF(AND(COUNT(C15:C16)=2,C15>0,C16>0),C15*24/C16,"")',
 44:'=IF(AND(COUNT(C8,C10,C33,C42)=4,C8>=18,C8<140,C10>0,C33>0,C42>=0,C42<=24,OR(C9="Nam",C9="Nữ")),(140-C8)*C10/(72*C33)*IF(C9="Nữ",0.85,1),"")',
 45:'=AND(COUNT(C18:C22)=5,COUNT(C35:C41)=7,COUNT(C25:C26)=2,C25>0,C26>C25,C18>C20,C20>=C25,C18<=C26,C38>=1-0.000000001,C38<=2+0.000000001,C39>0,C39<=1+0.000000001,C40>=4-0.000000001,COUNTIFS(\'Lich su truyen\'!D8:D507,">"&C35,\'Lich su truyen\'!D8:D507,"<"&C22)=0)',
 46:'=AND(C23="Có",COUNT(C24)=1,C24>=C21,COUNT(C34)=1,C34>0,COUNTIFS(\'Lich su truyen\'!B8:B507,C17)=1,COUNT(\'Lich su truyen\'!B8:B507)>=C17,SUM(\'Lich su truyen\'!J8:J507)=0)',
 47:'=IF(NOT(C45),"Cần đối chiếu cặp TDM",IF(NOT(C46),"Cần đủ lịch sử truyền",IF(C44="","Cần đối chiếu creatinin nền","Đã tính các chỉ số PK")))',
 50:'=IF(C45,LN(C18/C20)/C40,"")',51:'=IF(C50="","",LN(2)/C50)',52:'=IF(C50="","",C18*EXP(C50*C38))',53:'=IF(C50="","",C20*EXP(-C50*C39))',
 54:'=IF(C45,(C37*(C52+C53)/2+(C52-C53)/C50)*24/C41,"")',
 55:'=IF(AND(C45,C46),SUM(\'Lich su truyen\'!H8:H507)/C18,"")',56:'=IF(C55="","",C50*C55)',57:'=IF(AND(COUNT(C43,C56)=2,C43>0,C56>0),C43/C56,"")',
 58:'=IF(AND(COUNTIFS(\'Lich su truyen\'!B8:B507,1)=1,SUMIFS(\'Lich su truyen\'!C8:C507,\'Lich su truyen\'!B8:B507,1)>0),SUMIFS(\'Lich su truyen\'!C8:C507,\'Lich su truyen\'!B8:B507,1),"")',
 59:'=IF(AND(COUNT(C19,C34,C51,C54,C57)=5,C57>0),IF(OR((C19-C34)*24>=4*C51,ABS(C54-C57)/C57<=0.1),"Có","Chưa"),"")',
 };
for(const [row,f] of Object.entries(F))formula(input,`C${row}`,f);
input.getRange('C33:C59').setNumberFormat('#,##0.000');input.getRange('C33:C59').format.horizontalAlignment='right';
for(const r of [34,35,36])input.getRange(`C${r}`).setNumberFormat('yyyy-mm-dd hh:mm');
input.getRange('C47').format.wrapText=true;input.getRange('C47').format.rowHeight=30;
section(input,62,'Phương trình CL thích nghi của nghiên cứu','F');
input.getRange('B63:E63').values=[['Phương trình','CL (L/giờ)','AUC24 (mg·h/L)','PE / AUC24,ss']];input.getRange('B63:E63').format.fill=GRAY;input.getRange('B63:E63').format.horizontalAlignment='center';
for(let i=0;i<3;i++){
  const r=64+i;value(input,`B${r}`,['Rodvold','Llopis-Salvia','Goti'][i]);
  formula(input,`C${r}`,['=IF(C44="","",(0.79*C44+15.7)*0.06)','=IF(C44="","",0.034*C44+0.015*C10)','=IF(C44="","",4.5*(C44/120)^0.8)'][i]);
  formula(input,`D${r}`,`=IF(AND(COUNT(C43,C${r})=2,C${r}>0),C43/C${r},"")`);
  formula(input,`E${r}`,`=IF(AND(COUNT(D${r},C57)=2,C57>0),IFERROR((D${r}-C57)/C57,"n.a."),"n.a.")`);
}
input.getRange('C64:D66').setNumberFormat('#,##0.000');input.getRange('E64:E66').setNumberFormat('0.0%');input.getRange('C64:E66').format.horizontalAlignment='right';
section(input,69,'Nguồn và giả định','F');
value(input,'B70','Đề cương ICU Đồng Nai, mục 3.5.2 và 3.5.4–3.5.7.');
value(input,'B71','Tệp: de-cuong-vancomycin-auc-icu-dong-nai.docx');
value(input,'B72','AUC24,TDM dùng khoảng liều thực tế. AUC24,ss dùng liều duy trì theo y lệnh chia CL.');
value(input,'B73','Vd dùng mô hình một ngăn, toàn bộ lịch sử truyền và ke không đổi trong cửa sổ đánh giá.');
value(input,'B74','Các phương trình dùng CG cân nặng thực tế thống nhất. Đây là quy ước thích nghi của nghiên cứu.');
value(input,'B75','Số liệu được nhập cho từng ca. Giới hạn bảng lịch sử: 500 liều, theo thứ tự thời gian và thứ tự liều.');
value(input,'B76','AUC24,TDM dùng Cmin cuối khoảng liều thay nồng độ trước liều, theo giả định trạng thái ổn định của đề cương.');
input.getRange('B70:F76').format.wrapText=true;input.getRange('B70:B76').format.rowHeight=42;
input.getRange('B70:B76').format.font={size:10,color:'#4D5B66'};

value(doses,'B5','Nhập liên tiếp từ liều 1, kể cả liều nạp. Chỉ xác nhận đầy đủ sau khi đối chiếu hồ sơ gốc.');
doses.getRange('B5:J5').merge();
doses.getRange('B5:J5').format.wrapText=true;doses.getRange('B5').format.rowHeight=30;
doses.getRange('B7:J7').values=[['Thứ tự','Liều (mg)','Bắt đầu truyền','Kết thúc truyền','Nguồn thời gian','Truyền (giờ)','Đóng góp Vd × Cđỉnh','Đối chiếu dòng','Lỗi (1=có)']];
doses.getRange('B7:J7').format.fill=GRAY;doses.getRange('B7:J7').format.horizontalAlignment='center';doses.getRange('B7:J7').format.wrapText=true;doses.getRange('B7:J7').format.rowHeight=30;
doses.getRange('B8:F507').format.fill=AMBER;doses.getRange('B8:F507').format.font={color:'#0000FF',size:10};
doses.getRange('B8:J507').format.horizontalAlignment='right';doses.getRange('B8:C507').setNumberFormat('0');doses.getRange('D8:E507').setNumberFormat('yyyy-mm-dd hh:mm');doses.getRange('G8:H507').setNumberFormat('0.000');
doses.getRange('F8:F507').dataValidation={rule:{type:'list',values:['Thực tế','Ước tính']}};
const df=[];
for(let row=8;row<=507;row++){
  const order=row===8?`B${row}=1`:`IF(COUNT(B${row-1},E${row-1})<>2,FALSE,AND(B${row}=B${row-1}+1,D${row}>=E${row-1}))`;
  df.push([
   `=IF(AND(COUNT(D${row}:E${row})=2,E${row}>D${row}),(E${row}-D${row})*24,"")`,
   `=IF(OR(J${row}>0,'Nhap lieu'!C50="",COUNT(C${row}:E${row})<>3),"",IF(E${row}>'Nhap lieu'!C19,0,C${row}/G${row}/'Nhap lieu'!C50*(1-EXP(-'Nhap lieu'!C50*G${row}))*EXP(-'Nhap lieu'!C50*('Nhap lieu'!C19-E${row})*24)))`,
   `=IF(COUNTA(B${row}:F${row})=0,"",IF(J${row}=0,"Hợp lệ","Đối chiếu giờ / liều / thứ tự"))`,
   `=IF(COUNTA(B${row}:F${row})=0,"",IF(COUNT(B${row}:E${row})<>4,1,IF(AND(B${row}>0,B${row}=INT(B${row}),C${row}>0,D${row}>0,E${row}>D${row},F${row}="Thực tế",${order}),0,1)))`,
  ]);
}
doses.getRange('G8:J507').formulas=df;
doses.getRange('I8:J507').conditionalFormats.add('expression',{formula:'$J8=1',format:{fill:'#FCE4D6',font:{bold:true,color:'#9C0006'}}});
out.getRange('C6').conditionalFormats.add('containsText',{text:'Cần',format:{fill:'#FFF2CC',font:{color:'#9C5700'}}});
wb.recalculate();

// Change-input checks against an independent numerical ODE reference, then restore blanks.
const fixtures=JSON.parse(await fs.readFile(path.join(repo,'tests/fixtures/pk-workbook-reference.json'),'utf8')).rows;
// Excel stores wall times as serial days; numeric serials avoid conversion
// through the host timezone when a case is loaded for independent checks.
const base=Date.UTC(2025,2,1,8),at=h=>25569+(base+h*3600000)/86400000;
const close=(a,b,label)=>assert.ok(typeof a==='number'&&Number.isFinite(a)&&Math.abs(a-b)<2e-7*Math.max(1,Math.abs(b)),`${label}: ${a} vs ${b}`);
for(const f of fixtures){
  input.getRange('C7:C28').clear({applyTo:'contents'});doses.getRange('B8:F507').clear({applyTo:'contents'});
  const age=f.key==='A'?50:76,weight=f.key==='A'?70:60,sex=f.key==='A'?'Nam':'Nữ',scr=f.key==='A'?1:.9;
  const entries={7:'AUC-QA-'+f.key,8:age,9:sex,10:weight,12:f.key==='A'?scr:scr*88.4,13:f.key==='A'?'mg/dL':'µmol/L',14:at(-2),15:f.maintenance,16:f.tau,17:f.sampleSeq,18:f.peak,19:at(f.peakTimeH),20:f.trough,21:at(f.troughTimeH),22:at(f.sampleSeq*f.tau),23:'Có',24:at(f.sampleSeq*f.tau+1),25:.01,26:1000};
  for(const [r,v] of Object.entries(entries))value(input,`C${r}`,v);
  doses.getRange(`B8:F${8+f.sampleSeq}`).values=Array.from({length:f.sampleSeq+1},(_,i)=>[i+1,i?f.maintenance:f.load,at(i*f.tau),at(i*f.tau+(i?1:f.loadDurationH)),'Thực tế']);
  wb.recalculate();
  close(input.getRange('C50').values[0][0],f.cl/f.vd,'ke '+f.key);close(input.getRange('C55').values[0][0],f.vd,'Vd '+f.key);close(input.getRange('C56').values[0][0],f.cl,'CL '+f.key);close(out.getRange('C18').values[0][0],f.aucSs,'AUCss output '+f.key);
  close(input.getRange('C52').values[0][0],f.cmax,'Cmax '+f.key);close(input.getRange('C53').values[0][0],f.cmin,'Cmin '+f.key);
  if(f.key==='C')assert.equal(input.getRange('C59').values[0][0],'Có','Near equilibrium regimen');
  close(out.getRange('C10').values[0][0],(140-age)*weight/(72*scr)*(sex==='Nữ'?.85:1),'CrCl '+f.key);
  if(f.key==='A'){
    value(input,'C18',null);wb.recalculate();assert.equal(input.getRange('C50').values[0][0],'');assert.equal(out.getRange('C18').values[0][0],'');
    close(out.getRange('C10').values[0][0],87.5,'Independent CrCl unaffected by missing peak');
    value(input,'C18',0);wb.recalculate();assert.equal(input.getRange('C50').values[0][0],'');
    value(input,'C18',f.peak);wb.recalculate();close(out.getRange('C18').values[0][0],500,'Restored AUCss');
    const preview=await wb.render({sheetName:'Ket qua',range:'A1:E38',scale:1.5,format:'png'});await fs.writeFile(path.join(outputDir,'qa-results.png'),new Uint8Array(await preview.arrayBuffer()));
    value(doses,'C9',null);wb.recalculate();assert.equal(out.getRange('C18').values[0][0],'');value(doses,'C9',f.maintenance);wb.recalculate();close(out.getRange('C18').values[0][0],500,'Restored dose history');
    value(input,'C17','không rõ');wb.recalculate();assert.equal(out.getRange('C18').values[0][0],'');value(input,'C17',f.sampleSeq);
    value(doses,'B9','không rõ');wb.recalculate();assert.equal(doses.getRange('J9').values[0][0],1);assert.equal(out.getRange('C18').values[0][0],'');value(doses,'B9',2);wb.recalculate();close(out.getRange('C18').values[0][0],500,'Restored numeric sequence');
  }
}
input.getRange('C7:C28').clear({applyTo:'contents'});doses.getRange('B8:F507').clear({applyTo:'contents'});wb.recalculate();
for(const row of [10,11,12,13,14,15,16,17,18])assert.equal(out.getRange(`C${row}`).values[0][0],'',`Blank template C${row}`);
const errors=await wb.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!',options:{useRegex:true,maxResults:30},maxChars:3000});
console.log(errors.ndjson);
for(const [sheetName,range,name] of [['Ket qua','A1:E38','results'],['Nhap lieu','A1:F29','inputs'],['Lich su truyen','A1:J15','history']]){
 const preview=await wb.render({sheetName,range,scale:1.5,format:'png'});await fs.writeFile(path.join(outputDir,`${name}.png`),new Uint8Array(await preview.arrayBuffer()));
}
wb.worksheets.setActiveWorksheet('Ket qua');
const filename=path.join(outputDir,'pk-crosscheck.xlsx');await (await SpreadsheetFile.exportXlsx(wb)).save(filename);
const reopened=await SpreadsheetFile.importXlsx(await FileBlob.load(filename));reopened.recalculate();
assert.equal(reopened.worksheets.getItem('Ket qua').getRange('C18').values[0][0],'');
console.log(JSON.stringify({file:filename,sheets:3,doseCapacity:500,verifiedCases:fixtures.map(x=>x.key),blankRestored:true}));
