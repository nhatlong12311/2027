# Kiểm tra phiên bản 1.0.0

Ngày kiểm tra: 07/12/2026, giờ Việt Nam. Dữ liệu kiểm thử đều là giả lập; chưa có bộ dữ liệu bệnh nhân thực để thẩm định ngoại tại bệnh viện.

## Kết quả

**55/55 kiểm thử tự động của phân hệ AUC đạt.**

| Nhóm | Số kiểm thử | Phạm vi |
| --- | ---: | --- |
| Engine | 22 | Dữ liệu thiếu, ngày giờ, đơn vị, tiêu chí chọn, sai số, bootstrap, so sánh, độ nhạy, dữ liệu minh họa. |
| Đối chiếu khoa học độc lập | 20 | Tích phân ODE, SciPy, QR/NumPy, kiểm định thống kê, OLS–HC3 và đa danh mục. |
| Lưu dữ liệu | 6 | Phân tách chủ sở hữu, phiên bản, tránh ghi đè, import, khóa dữ liệu và API. |
| Nhập/xuất báo cáo | 7 | CSV, bảo toàn tiếng Việt, dữ liệu trống, DOCX thật, chống trộn dữ liệu giả, SHA-256. |

Tham chiếu số độc lập dùng cho kiểm thử được ghi trong `tests/scientific-audit.test.mjs`; không cần cài SciPy để chạy lại các giá trị kiểm chứng đã cố định. Các ca ODE tích phân riêng với công thức engine.

Đã kiểm tra trực tiếp giao diện: mở tổng quan trống; vào/thoát minh họa; bảng so sánh; mở phiếu; lịch sử truyền; lưu bản nháp chưa đủ điều kiện; máy chủ xác nhận phiên bản; hồ sơ xuất hiện trong sổ. Dữ liệu kiểm tra lưu chỉ ở môi trường phát triển, không đưa lên trang thật.

Đã dựng và xem toàn bộ 27 trang của hai bản Word kiểm tra (có dữ liệu giả lập và chưa có dữ liệu): bảng không tràn lề, lặp tiêu đề khi sang trang, chữ tiếng Việt hiển thị đầy đủ, không tạo kết luận khi thiếu số liệu. Sau rà soát, khoảng tin cậy dùng dấu chấm phẩy để phân biệt hai giới hạn âm và bỏ cột phân nhóm trống.

Bộ 20 kiểm thử JavaScript có sẵn của nghiên cứu ngừng sớm vancomycin cũng đạt. Mã R của nghiên cứu cũ không được chạy lại vì môi trường kiểm tra không có `Rscript`; phân hệ AUC không phụ thuộc R và không sửa mã nghiên cứu cũ.

## Ý nghĩa và giới hạn

Kết quả trên hỗ trợ tính đúng của những hành vi và phép tính đã kiểm tra. Chúng không chứng minh tính phù hợp của phương trình trên bệnh nhân ICU Đồng Nai, độ chính xác tiên nghiệm trên dữ liệu thực, hiệu quả điều trị hoặc an toàn kê đơn. Các kết luận này cần dữ liệu đã thu thập, rà soát, khóa và phân tích theo kế hoạch.

Các phần cần được nhóm nghiên cứu chốt trước nghiệm thu gồm quy ước nguồn Llopis-Salvia/Goti, phương pháp KTC LoA, cách xử lý thiếu covariate, và rà soát nội dung bản thảo. Chi tiết tại [kế hoạch phân tích](KE-HOACH-PHAN-TICH.md) và [nguồn và phạm vi](NGUON-VA-PHAM-VI.md).
