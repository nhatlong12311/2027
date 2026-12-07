# Kiểm tra phiên bản 1.1.0

Ngày kiểm tra: 07/12/2026, giờ Việt Nam. Dữ liệu kiểm thử đều là giả lập; chưa có bộ dữ liệu bệnh nhân thực để thẩm định ngoại tại bệnh viện.

## Kết quả

**94/94 kiểm thử tự động của phân hệ AUC đạt.**

| Nhóm | Số kiểm thử | Phạm vi |
| --- | ---: | --- |
| Engine | 22 | Dữ liệu thiếu, ngày giờ, đơn vị, tiêu chí chọn, sai số, bootstrap, so sánh, độ nhạy, dữ liệu minh họa. |
| Carkeet và phần bổ sung | 22 | Hệ số Carkeet cặp/từng giới hạn, n nhỏ/SD=0, ví dụ PEFR; CI cho phân nhóm/độ nhạy, AKI, phơi nhiễm sớm, Spearman hoán vị, mẫu số sàng lọc. |
| Đối chiếu khoa học độc lập | 20 | Tích phân ODE, SciPy, QR/NumPy, kiểm định thống kê, OLS–HC3 và đa danh mục. |
| Lu sau thí điểm | 5 | CDF t không trung tâm, lực/cỡ mẫu theo phương trình 5 với SciPy, không khả thi, lựa chọn pilot và khóa phương pháp. |
| Chất lượng nghiên cứu | 4 | Chọn ngẫu nhiên 10% tái lập; xác nhận độc lập; sai khác/giải quyết; trường dữ liệu mới và khóa dữ liệu. |
| Lưu dữ liệu | 6 | Phân tách chủ sở hữu, phiên bản, tránh ghi đè, import, khóa dữ liệu và API. |
| Nhập/xuất báo cáo | 15 | CSV, tiếng Việt, dữ liệu trống, DOCX thật và media từng hình, đủ sáu chương và bảng 4.1–4.11, tách giả/thật, SHA-256, không trộn phân tích cache cũ với số liệu mới cùng mã. |

Tham chiếu số độc lập dùng cho kiểm thử được ghi trong `tests/scientific-audit.test.mjs`; không cần cài SciPy để chạy lại các giá trị kiểm chứng đã cố định. Các ca ODE tích phân riêng với công thức engine.

Đã kiểm tra trực tiếp giao diện: mở tổng quan trống; vào/thoát minh họa; bảng so sánh; mở phiếu; lịch sử truyền; lưu bản nháp chưa đủ điều kiện; máy chủ xác nhận phiên bản; hồ sơ xuất hiện trong sổ. Dữ liệu kiểm tra lưu chỉ ở môi trường phát triển, không đưa lên trang thật.

Đã rà soát đầy đủ 110 trang Word: bản giả lập 58 trang và bản trắng 52 trang. Sau sửa, 69 trang có nội dung ảnh giữ nguyên, 41 trang thay đổi được xem lại toàn bộ. Cả hai có 64 bảng native; bản giả lập có 19 PNG, bản trắng có một sơ đồ và giữ trạng thái thiếu cho các hình không đủ dữ liệu. Không còn lỗi tràn/cắt bảng, mất nhãn hoặc chồng chữ được xác nhận. Khoảng tin cậy dùng dấu chấm phẩy để phân biệt hai giới hạn âm. Phụ lục 5 giữ đủ tám nhóm biến P1 và sáu trường lịch sử liều P2 của đề cương.

Bộ 20 kiểm thử JavaScript có sẵn của nghiên cứu ngừng sớm vancomycin cũng đạt. Mã R của nghiên cứu cũ không được chạy lại vì môi trường kiểm tra không có `Rscript`; phân hệ AUC không phụ thuộc R và không sửa mã nghiên cứu cũ.

## Ý nghĩa và giới hạn

Kết quả trên hỗ trợ tính đúng của những hành vi và phép tính đã kiểm tra. Chúng không chứng minh tính phù hợp của phương trình trên bệnh nhân ICU Đồng Nai, độ chính xác tiên nghiệm trên dữ liệu thực, hiệu quả điều trị hoặc an toàn kê đơn. Các kết luận này cần dữ liệu đã thu thập, rà soát, khóa và phân tích theo kế hoạch.

Các phần cần bằng chứng của nhóm nghiên cứu trước nghiệm thu gồm quy ước nguồn Llopis-Salvia/Goti chưa đọc đủ, quyết định xử lý biến độc lập thiếu, hồ sơ thí điểm/kiểm tra độc lập, thông tin thực tế của bệnh viện và rà soát bản thảo. KTC LoA đã chuyển sang Carkeet chính xác tham số theo đề cương. Chi tiết tại [kế hoạch phân tích](KE-HOACH-PHAN-TICH.md) và [nguồn và phạm vi](NGUON-VA-PHAM-VI.md).


## Kiểm tra giao diện và các tệp tải phiên bản 1.1.0

- Mở bộ minh họa 24 ca, tính bằng Web Worker, nhận 21 ca chính và đúng 13 biểu đồ trong thư viện giao diện; không có NaN/Infinity hiển thị.
- Xem KTC Carkeet cặp và từng LoA, dải KTC trên biểu đồ và chuyển phương trình; sửa trục SVG có nền tô đen mặc định.
- Khai báo 10 mã pilot trong minh họa, chọn mẫu ngẫu nhiên 3/24 ca; các thiết lập đang điền được giữ khi lưu danh sách đối chiếu. Lu trả đúng trạng thái không khả thi với độ chệch/SD quá lớn của bộ giả lập.
- Tải Word thực qua trình duyệt: 19 ảnh PNG riêng được nhúng trong OOXML. Tải ZIP qua trình duyệt thành công; sau bổ sung P1/P2, bộ giả lập cuối có 64 CSV bảng và 19 hình SVG. Số bảng/hình thay đổi theo điều kiện phân tích.
- Tải workbook Excel qua nút trong ứng dụng và kiểm tra chữ ký ZIP/XLSX. Tệp 75.206 byte, ba sheet và 500 dòng lịch sử liều.
- Build Worker đọc asset Excel dạng nhị phân/base64; kiểm tra cú pháp Worker và đối chiếu byte workbook phục vụ từ Worker với tệp nguồn thành công. Không đưa dữ liệu QA vào bản phát hành.

## Kiểm chứng workbook Excel

Workbook được dựng bằng Artifact Tool, xuất XLSX, nhập lại và tính lại. Ba bộ số giả lập độc lập từ SciPy solve_ivp kiểm tra trường hợp có liều nạp, chưa ổn định và điều trị đều kéo dài; đối chiếu ke, Cmax/Cmin, Vd, CL, AUCss và đổi đơn vị creatinin. Thử thiếu/zero peak, thiếu liều, số thứ tự không phải số; mọi ô nhập được khôi phục trắng trước xuất. Quét lỗi công thức bằng 0; kiểm tra style, print và formula đều đạt. Đã xem ảnh và sửa dòng hướng dẫn bị cắt. Chưa chạy Microsoft Excel desktop; không suy rộng kết quả kiểm chứng thành chứng nhận cho mọi phiên bản Excel.
