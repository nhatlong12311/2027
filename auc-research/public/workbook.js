/** The independent, formula-based Excel calculator is built and validated with Artifact Tool. */
export async function downloadWorkbook(){
 const response=await fetch('./pk-crosscheck.xlsx',{credentials:'same-origin'});
 if(!response.ok)throw new Error('Chưa tải được bảng tính Excel. Thử lại sau khi trang tải xong.');
 const bytes=await response.arrayBuffer();
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const link=document.createElement('a');link.href=url;link.download='bang-tinh-doi-chieu-pk-vancomycin.xlsx';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
