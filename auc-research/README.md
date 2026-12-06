# Nghiên cứu vancomycin AUC ICU — 2027

Biểu mẫu nhập liệu, kiểm tra chất lượng, phân tích dược động học, so sánh phương trình độ thanh thải và xuất bản thảo nghiên cứu theo đề cương ICU Bệnh viện Đa khoa Đồng Nai.

**[Mở trang nghiên cứu riêng tư](https://vancomycin-auc-icu-2027-nhatlong.bountifulhornbill2.chatgpt.site)**

Phân hệ này độc lập với bộ phiếu nghiên cứu ngừng sớm vancomycin đã có ở thư mục gốc của repo. Mỗi bệnh nhân được nhập bằng mã nghiên cứu, không dùng họ tên hoặc mã bệnh án.

## Bắt đầu sử dụng

1. Mở trang, vào **Thiết lập đề cương**. Kiểm tra tên đề tài, chủ nhiệm, thông tin phê duyệt, thời gian hồ sơ và cỡ mẫu mục tiêu. Thời gian mặc định giữ nguyên đề cương: **01/01/2025–30/11/2026**; năm báo cáo **2027**. Phương pháp cần được nhóm nghiên cứu chốt trước phân tích chính thức.
2. Chọn **Thêm hồ sơ**. Điền năm phần: thông tin ca; điều kiện chọn; lịch sử dùng thuốc; creatinin và TDM; đối chiếu và lưu. Tất cả thời điểm là giờ Việt Nam, UTC+07:00.
3. Bấm **Lưu hồ sơ** và chờ thông báo phiên bản đã lưu. Có thể lưu nháp khi còn thiếu dữ liệu. Bảng bên phải tự tính và chỉ rõ lý do chưa đủ điều kiện.
4. Mở **Kết quả dữ liệu** và **So sánh & đánh giá**. Mỗi bảng sử dụng đúng quần thể, mẫu số và giá trị tham chiếu. Dữ liệu thiếu không được tự biến thành số 0.
5. Chọn **Bản thảo nghiên cứu** để đọc và tải Word hoặc HTML. **Xuất dữ liệu** tạo ZIP gồm ba CSV gốc, kết quả từng ca, toàn bộ phân tích JSON, cấu hình, từ điển biến và SHA-256 nhận diện bộ dữ liệu. **Sao lưu** tải JSON để phục hồi.

Bạn có thể mở **Xem dữ liệu minh họa** để thử các chức năng. Bộ 24 ca này hoàn toàn giả lập, được gắn nhãn và tách khỏi dữ liệu nghiên cứu. Thoát minh họa sẽ trở lại hồ sơ thật.

## Nhập nhiều ca qua CSV

Tải **Biểu mẫu CSV** từ trang. Gói gồm:

| Tệp | Nội dung |
| --- | --- |
| `patients.csv` | Một dòng cho một bệnh nhân/đợt đầu đủ điều kiện, gồm biến nền, sàng lọc, TDM. |
| `doses.csv` | Một dòng cho mỗi liều thực truyền, liên kết bằng `id`. |
| `creatinines.csv` | Một dòng cho mỗi lần xét nghiệm, có thời điểm và đơn vị. |
| `data-dictionary.csv` | Tên biến, nghĩa và quy ước thiếu. |
| `HUONG-DAN.txt` | Định dạng ngày giờ, đơn vị, cách nhập. |

Chọn đồng thời ba CSV khi nhập. Mã trùng được báo và bỏ qua, không tự ghi đè hồ sơ đang có. Khi sửa ca đã lưu, dùng biểu mẫu để kiểm tra phiên bản. Có thể nhập lại tệp sao lưu JSON; cấu hình từ bản sao lưu được xem và lưu riêng, không tự thay đổi kế hoạch đã khóa.

## Các đầu ra có sẵn

| Nhóm đầu ra | Nội dung |
| --- | --- |
| Tiến độ | Số hồ sơ sàng lọc, đủ điều kiện chính, chỉ vào độ nhạy, còn thiếu/cần đối chiếu, đã rà soát, tiến độ so với cỡ mẫu. |
| Từng ca | CrCl, BMI/BSA khi có chiều cao, ke, t½, Cmax/Cmin, Vd, CL, AUC24,TDM, AUC24,ss, phơi nhiễm sớm nếu đủ lịch sử. |
| Mô tả | Tuổi, cân nặng, chức năng thận, bệnh cảnh, liều, nồng độ, phân loại liều nạp, khoảng cách liều, TDM sau liều nào, thuốc dùng kèm. |
| Đạt đích | Dưới 400, 400–600, trên 600 mg·h/L; n, tỷ lệ và KTC 95% Wilson. |
| Dự báo | Rodvold, Llopis-Salvia, Goti theo quy ước CG thống nhất; MDPE, MDAPE, MPE, MAPE, RMSE, F20, F30, phân loại đúng. |
| Tương đồng | Kappa trọng số tuyến tính, bảng 3×3, phân tán, Bland–Altman log/tỷ số, LoA và KTC. |
| So sánh | Wilcoxon ghép cặp, McNemar mid-p, hiệu chỉnh Holm; phân nhóm và độ nhạy xác định trước. |
| Yếu tố liên quan | So sánh ba nhóm; hồi quy ln(AUC) với sai số chuẩn HC3 khi đủ ca; đa danh mục khi đủ cỡ mẫu và hội tụ. |
| Bản thảo | Tóm tắt, đặt vấn đề, phương pháp, bảng kết quả, bàn luận theo dữ liệu, hạn chế, kết luận có điều kiện, tài liệu và danh mục cần hoàn tất. |

## Phạm vi khoa học

Đây là **công cụ nghiên cứu và thẩm định phương trình CL**, không phải phần mềm kê liều Bayesian. Phân tích chính dùng AUC24,ss cá thể làm tham chiếu cho dự báo; AUC24,TDM là kết cục chính của mô tả mức phơi nhiễm và là tham chiếu phụ của đánh giá dự báo.

Phương trình TDM dùng khoảng cách **thực tế** giữa lần truyền được lấy mẫu và liều tiếp theo. AUC24,ss dùng tổng liều duy trì theo khoảng cách **y lệnh** chia CL. Sự khác nhau được gắn cờ và mô tả trong kế hoạch phân tích.

Các phương trình dùng CrCl Cockcroft–Gault/cân nặng thực tế thống nhất và được ghi là biến thể nghiên cứu. Rodvold gốc chuẩn hóa BSA; Llopis-Salvia/Goti có quy ước nguồn cần xác minh thêm. Có đính chính Goti năm 2019. Không tuyên bố đã tái lập mô hình quần thể gốc.

Các giới hạn đã hiển thị trong ứng dụng:

- KTC LoA dùng bootstrap percentile, khác phương pháp Carkeet chính xác dự kiến trong đề cương; nhóm nghiên cứu cần chấp thuận sửa đổi này.
- Phân nhóm và độ nhạy có thống kê mô tả và KTC Wilson cho tỷ lệ; chưa tính riêng KTC bootstrap cho từng phân nhóm.
- Không tự gán nhiều lần dữ liệu thiếu. Biến độc lập thiếu từ 5% trở lên được cảnh báo để cân nhắc kế hoạch phù hợp.
- Hồi quy đa biến đòi hỏi ít nhất 97 ca hoàn chỉnh và thiết kế không suy biến. Với sáu biến đã định trước, đa danh mục yêu cầu ít nhất 60 ca trong nhóm nhỏ nhất; không tự lựa chọn bớt biến theo kết quả.
- Mốc cỡ mẫu và ngưỡng sai số không chứng minh an toàn kê đơn. Tham chiếu là ước tính theo mô hình một ngăn, không phải AUC đo trực tiếp.
- Khi chưa có dữ liệu thật, hệ thống chưa có kết quả nghiên cứu để kết luận hiệu năng tại bệnh viện. Bản thảo luôn cần tác giả rà soát, bổ sung thông tin thực tế và phê duyệt trước nộp.

Xem [kế hoạch phân tích](docs/KE-HOACH-PHAN-TICH.md) và [nguồn, phương trình, phạm vi](docs/NGUON-VA-PHAM-VI.md).

## Dữ liệu và phiên bản

Trang trực tuyến có quyền truy cập riêng tư; API yêu cầu danh tính và phân tách hồ sơ theo tài khoản. Hồ sơ lưu trong cơ sở dữ liệu D1 của trang, có kiểm tra phiên bản trước khi cập nhật và nhật ký thay đổi. GitHub lưu mã nguồn, tài liệu và bộ kiểm thử; ứng dụng không tự đẩy hồ sơ bệnh nhân lên GitHub.

Nháp chưa lưu được giữ trong trình duyệt và có thể phục hồi. Chỉ thông báo máy chủ xác nhận phiên bản mới có nghĩa là đã lưu. Khi hai phiên cùng sửa một ca, phiên cũ sẽ bị chặn ghi đè. Khi khóa dữ liệu, hệ thống chặn nhập/sửa; cần lý do mở khóa. Phương pháp đã khóa cần phiên bản mới cùng lý do sửa đổi.

Sao lưu JSON định kỳ và trước mỗi đợt phân tích. Lịch sử nhật ký trực tuyến hiển thị 200 mục gần nhất; bảng audit trong cơ sở dữ liệu giữ các mục cũ. Bản sao JSON/ZIP là dữ liệu nghiên cứu và cần được quản lý theo quy định đơn vị.

## Chạy tại máy nếu cần

Yêu cầu Node.js 22.13 trở lên; CI dùng Node.js 24. Không cần cài thư viện ngoài.

```bash
cd auc-research
npm start
```

Mở địa chỉ `http://127.0.0.1:8714` mà chương trình in. Dữ liệu cục bộ nằm trong `runtime/research-data.json`, được loại khỏi Git. Bản cục bộ và trang trực tuyến là hai kho riêng; dùng sao lưu/nhập JSON để chuyển có kiểm soát.

```bash
npm test
npm run build
```

`npm test` kiểm tra PK, thống kê, lưu/nhập dữ liệu, xuất báo cáo. Có tham chiếu độc lập bằng tích phân ODE, SciPy và NumPy/QR cho những phép tính quan trọng; tất cả dữ liệu kiểm thử là giả lập. Kiểm thử không thay thế thẩm định lâm sàng.

`npm run build` tạo Worker ESM độc lập cùng migration D1. Chỉ bản phát hành với danh tính Sites mới cho phép lưu trực tuyến. `npm run dev` là môi trường phát triển dùng dữ liệu cục bộ riêng, không dùng cho triển khai công khai.
