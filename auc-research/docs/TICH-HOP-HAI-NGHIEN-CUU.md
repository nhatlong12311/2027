# Một phiếu vancomycin — hai nghiên cứu (tích hợp giai đoạn 1)

## Phạm vi

Giữ nguyên toàn bộ thuật toán và đầu ra của đề cương AUC ICU (v1.1.0, Carkeet). Bổ sung lớp dữ liệu dùng chung và màn hình `Bayesian · dữ liệu chung` trong ứng dụng này. Không thay đổi nghiên cứu ngừng sớm vancomycin ở thư mục gốc. Không thêm một cơ sở dữ liệu bệnh nhân thứ hai. Không cần nhập lại tuổi, giới, cân nặng, creatinin, từng liều truyền hoặc cặp mẫu lần đầu.

Site PharmaDesk nghiên cứu Bayesian: https://pharmadesk-vanco-research-2634.bountifulhornbill2.chatgpt.site/ . Theo phạm vi nghiên cứu đã trao đổi, quần thể gồm người lớn ngoài ICU, ICU, RRT/CRRT và ECMO; ngoài ICU có thể chỉ có đáy. Mã nguồn/định dạng xuất thực tế của site này chưa truy cập được trong lần cập nhật này. Định dạng mới `vancomycin-shared-1` là định dạng trao đổi được mô tả dưới đây, **không tuyên bố tương thích trực tiếp API/CSV PharmaDesk**. Chưa đồng bộ hai cơ sở dữ liệu, chưa ghép engine fitting/validation Bayesian, chưa tự động tạo bài báo Bayesian. Các số về chất lượng là thống kê thu thập, không phải hiệu năng dự báo.

## Sử dụng

1. Chạy ứng dụng AUC từ repo, hoặc triển khai bản cập nhật vào trang riêng tư đã được đơn vị chấp thuận. Menu **Bayesian · dữ liệu chung** mở sổ tất cả các đợt. **Thêm đợt điều trị** sử dụng cùng form hiện tại.
2. Phần thông tin ca: mã đợt AUC-..., mã người bệnh nghiên cứu ổn định giữa các đợt; chọn phạm vi AUC và cờ sàng lọc Bayesian. Không dùng mã bệnh án, họ tên, địa chỉ, ngày sinh. Dùng bảng liên kết mã do chủ nhiệm giữ riêng. Mã người bệnh chưa có ở hồ sơ cũ cần bổ sung một lần, không tự suy diễn từ mã đợt.
3. Nếu ca ngoài khung sàng lọc AUC (ví dụ chỉ nghiên cứu Bayesian ngoài ICU), chọn **chỉ Bayesian**. Ca ICU nằm trong khung sàng lọc nhưng bị loại vì CRRT, ECMO, thiếu mẫu hoặc không ổn định vẫn để **sàng lọc AUC**. Quyết định dựa trên đề cương, không dựa trên AUC đã tính. Chỉ một đợt đủ tiêu chuẩn đầu tiên của mỗi người cho AUC; nếu hai đợt cùng mã người bệnh đều được đánh dấu đầu tiên thì cả hai bị chặn phân tích cho đến khi rà soát. Hồ sơ cũ mặc định giữ phạm vi sàng lọc AUC.
4. Điền các phần điều kiện, lịch truyền thực tế, creatinin, mẫu lần đầu như cũ. Ngoài ICU có thể nhập riêng mẫu đáy, bỏ trống đỉnh. Mỗi mẫu bổ sung ghi một dòng tại cuối phần Creatinin & TDM; không chép lại cặp lần đầu. Ghi RRT và ECMO toàn đợt riêng với cờ loại trừ trong cửa sổ AUC; ghi các thông số theo từng giai đoạn thay đổi và hiệp biến bổ sung.
5. Lưu hồ sơ qua API hiện tại. Cờ khóa dữ liệu chung và kiểm soát revision vẫn áp dụng. Thao tác chỉ cập nhật khi máy chủ xác nhận. Sao lưu toàn bộ JSON (không phải riêng ZIP AUC) trước mỗi đợt. Cả hai phân tích dùng cùng phiên bản dữ liệu.
6. Kết quả nghiên cứu AUC tại các menu Kết quả dữ liệu / So sánh / Bản thảo. Ca chỉ Bayesian không vào mẫu số hoặc tập phân tích AUC. Xuất Bayesian JSON hoặc CSV từ menu chung. Chỉ đợt có cờ Bayesian Có mới có dữ liệu sự kiện trong gói; bảng kiểm tra giữ trạng thái của các đợt khác. Không tự kết luận đủ tiêu chuẩn mô hình từ cờ này.

## Định dạng lưu và xuất

- Record gốc vẫn schemaVersion 1; phần mở rộng tùy chọn `sharedResearch`: patientCode, aucScope, bayesianUse, otherAdministration, rrtDuringEpisode, ecmoDuringEpisode, concentrations[], rrtEvents[], ecmoEvents[], covariates[]. API kiểm tra enum và cấu trúc, giới hạn 500 dòng/bảng. Hồ sơ cũ đọc được.
- Bảng xuất: episodes, infusions, samples, creatinines, rrtEvents, ecmoEvents, covariates, quality. Liên kết bằng patientCode (người bệnh) và episodeId (đợt). Các ngày giờ nguồn và UTC tách riêng; nồng độ mg/L; creatinin giữ đơn vị gốc; các thông số RRT mL/phút hoặc mL/giờ được chỉ rõ trong tên cột; ECMO L/phút. Nồng độ có qualifier quantified/below_lloq/above_uloq/unknown; không thay thế giá trị thiếu bằng 0. Mẫu trùng đúng giờ, giá trị, loại và qualifier được gộp; xung đột được ghi cờ. Không làm giả thời gian truyền hoặc thay nồng độ chưa định lượng bằng số.
- `coreReady` chỉ là đủ dữ liệu lõi để rà soát; không bảo đảm đủ dữ liệu theo từng mô hình, không đánh giá được hiệu năng, không phải tiêu chuẩn chọn mẫu Bayesian. Thời gian truyền ước tính và mâu thuẫn ghi nhận cần đối chiếu. Giới hạn định lượng, thông tin phiên bản xét nghiệm, các tham số CRRT/ECMO, tập thẩm định, phương trình và prior cụ thể phải được chốt trong đề cương Bayesian.
- Mẫu giả lập chỉ dùng trong phiên minh họa, export có isDemo=true. Dữ liệu thực loại mẫu giả lập. CSV bảng AUC vẫn là ba bảng cũ; muốn giữ các trường bổ sung dùng sao lưu JSON gốc. Gói Bayesian không phải tệp nhập AUC.

## Tiếp theo để có bài nghiên cứu thứ hai hoàn chỉnh

Cần kiểm tra mã nguồn hoặc một **tệp xuất trống/giả lập** của site PharmaDesk (không có dữ liệu bệnh nhân), đối chiếu ánh xạ từng trường. Nếu có dữ liệu nhập ở site cũ, sao lưu riêng và chuyển đổi có kiểm tra mã người bệnh, episodeId, thời gian, đơn vị và số dòng; không ghi đè hoặc đồng bộ tự động. Chỉ đưa mã nguồn, tài liệu và kiểm thử lên GitHub. Chỉ triển khai nhập hồ sơ thật trên hạ tầng đã được bệnh viện phê duyệt, sau chấp thuận khoa học/đạo đức cho cả hai nghiên cứu.

Khóa đề cương Bayesian độc lập: model Pop-PK và prior xác minh bài gốc theo từng quần thể; chia tập phát triển/thẩm định theo **người bệnh**, không theo nồng độ; dự báo a priori và a posteriori dùng mẫu giữ lại theo thời gian (không dùng mẫu đích để fit), đánh giá sai số, độ chệch, chính xác, độ bao phủ, calibration, AUC phù hợp và phân tầng RRT/ECMO. Kết quả bài báo và phần mềm kê liều chỉ hình thành sau kiểm định thực tế, không được suy ra từ tỷ lệ đủ dữ liệu. Nếu dùng lại quần thể AUC, báo cáo rõ giao nhau và tránh diễn giải như hai bộ dữ liệu độc lập.


## Cập nhật giai đoạn 2
Đã khôi phục tài liệu và Python starter gốc; xem [tích hợp Bayesian v0.3](BAYESIAN-V03.md) để biết tính năng mới và phần còn thiếu. Các nhận định chưa có engine ở trên mô tả giai đoạn 1 trước cập nhật.
