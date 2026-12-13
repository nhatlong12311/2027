# Phạm vi nghiệm thu Triple Whammy ngoại trú

Đối chiếu ngày 14/12/2026. Đề cương 1.4 là nguồn thiết kế, kèm SAP 1.2, biểu mẫu 1.0, đề cương nghiên cứu con 1.1 và khung bảng/hình 1.0. Khung kết quả còn ghi đề cương 1.3. Cần thống nhất phiên bản khi ký. Kho này chỉ chứa mã và dữ liệu thử.

## Từ nguồn đến kiểm thử

Đường dẫn tương đối trong thư mục triple-whammy. Các tên kiểm thử JS dưới đây tương ứng với tests/<tên>.test.mjs. Kiểm thử R đặt ở analysis/test-core.R.

| Nguồn | Mã | Bằng chứng | Còn phải đối chiếu |
|---|---|---|---|
| A0, A8 | public/form-a.mjs, deploy/import-indexed.mjs | form-a-import, indexed | Mã truy vấn, phiên bản và người ký danh mục thật |
| A1–A3 | convertFormA, indexBatch | indexed, form-a-quality | Ngày phủ nguồn, ICD, chỉ định, đau mới, bệnh cấp và bệnh kèm |
| A4 | convertFormA, stableUse, armFor | form-a-import, official-a10, engine | ATC, viên phối hợp, liều và đơn vị tại cơ sở |
| A5, A9 | convertFormA, baseline, outcome | form-a-baseline, official-a10, integration | Dấu thời gian, ngoại lệ và quy trình xác nhận kết quả phi số |
| A6–A7 | convertFormA, outcome | official-a10, integration | Cửa sổ 24 giờ và mã thủ thuật tại cơ sở |
| A10, đề cương 5.2–5.8 | public/engine.mjs, prepareAnalysis | official-a10 (7 ca), analysis | Mẫu đối chiếu độc lập 5%, rà từng dòng chưa xác minh |
| A11–A12 | qualitySummary, analyze, indexedCard | form-a-quality, indexed, integration | Phân bố dữ liệu thật, lý do thiếu và xác nhận khoảng trích |
| B, nghiên cứu con 2–4 | validationFrame, sampleV1, assignSample | validation, official-a10 | Phân bổ S1 nếu cần, giao S2a/S2b, trích lặp sau 50, dự phòng và dừng thích nghi |
| C1–C6 | public/review.mjs, public/forms.mjs | forms, integration | Tập huấn 10 hồ sơ, kiểm tra che nội dung bằng người thật |
| D1–D5 | worklist, needsArb, adjudication | forms, validation | Hai bác sĩ và trọng tài thực hiện độc lập, đối chiếu lý do |
| E | validateReview, formProgress | forms | Chưa tự tính tất cả chỉ số kappa theo lô, cần nhập kết quả QC |
| F | v2Link, validateReview, server.mjs | forms, validation | Danh sách V2 tiến cứu và chấp thuận riêng. Số lần liên hệ tối đa chờ chốt |
| G1–G12 | public/forms.mjs, validateReview | forms | Nội dung phỏng vấn và thẻ ảnh thuốc địa phương cần duyệt |
| H | validateReview, validationAudit | forms, validation | Nhiều nguồn đồng hạng hoặc chưa rõ số ngày cần đối chiếu |
| I | appendReview, form_entries | forms, integration | Nhật ký bổ sung, cần quy trình sửa và duyệt lại tại cơ sở |
| SAP 1–3.5 | analysis/protocol.R, core.R, run.R | R đối chiếu GLM, đạo hàm số, Rubin, spline và SMD | Đã chạy MICE với 1.000 bootstrap tổng hợp. Cần đối chiếu độc lập phân nhóm, tương tác và dữ liệu thực tế |
| SAP 3.6–3.7 | analysis/followup.R | R đường tích lũy, Cox, xác suất kiểm duyệt, ngày đổi thuốc | Xác nhận ties, biến thay đổi theo thời gian, ưu tiên cùng ngày và cách gộp MI |
| SAP 4–5 | analysis/run.R, qba.R | R trọng số, E-value và hai kịch bản 100.000 lần | Thiếu độ nhạy đầy đủ, phân tích sai lệch đồng thời và kiểm định tham số |
| SAP 6, đề cương 6 | analysis/nested.R | R chứng trở thành ca sau đó, cặp bất tương hợp, tách hoàn toàn | Dựng từ dữ liệu chuẩn hóa khi có đặc tả B đã duyệt hoặc tệp độc lập. Cần nghiệm thu mô hình thưa và mốc thời gian |
| SAP 1.2, quản trị dữ liệu mục 13 | server.mjs, analysis/run.mjs, deploy | output-catalog, integration, indexed | Phân quyền của proxy, cơ chế duyệt, chính sách ô nhỏ, sao lưu và khôi phục trên hạ tầng thật |

## Danh mục 32 đầu ra

Giai đoạn là mốc sớm nhất có thể mở. Số đếm khả thi gộp có thể xem từ giai đoạn 0. Trên máy chủ, kết quả các bước 1–3 được trình bày khi đã hoàn thành chẩn đoán. Bảng tổng hợp cũ và số đếm từ phiếu mới là hai nguồn riêng, không cộng dồn. Nhãn có dữ liệu biểu thị trạng thái tính toán, chưa xác nhận xuất bản.

| Đầu ra | Mốc | Nguồn và mẫu số | Trạng thái hoặc thiếu gì |
|---|---|---|---|
| Hình 1 | 0 | Cửa sổ phần A | Sơ đồ ngày 0, 12 cửa sổ. Cần thống nhất định nghĩa 48 giờ trong S4 |
| Hình 2 | 1 | deriveCohort, người và đợt | Theo thứ tự loại của khung, mỗi đợt tính ở lý do đầu tiên |
| Bảng 1 | 1 | Tập A-chính trước và sau OW | Nhân khẩu, nền thận, bệnh, thuốc, dịch vụ và đơn chỉ số. Cần đối chiếu tổ hợp nhiều hoạt chất |
| Bảng 2 | 2 | Chẩn đoán xét nghiệm, A-chính | Đủ 8 dòng và phân bố theo nhóm phòng khám, KTC khi ước lượng được |
| Bảng 3 | 4 | main, secondary, từng mẫu số đánh giá được | 11 dòng, nhãn và E-value. Tử vong theo ra viện. Thiếu phân độ giữ chưa ước lượng |
| Hình 3 | 4 | followup, ngày 0–30 | Dải bootstrap theo ngày, số còn nguy cơ chuẩn hóa và mô hình theo phác đồ khi được duyệt. Trình bày hai ô nối tiếp |
| Hình 4 | 4 | Tầng phân nhóm | Đã dựng đồ thị KTC theo tầng ước lượng được. Cần nghiệm thu độc lập |
| Bảng 4 | 5 | sensitivity, từng tập thay thế | Giữ các dòng 0, A1–A10, B1–B6 và C1–C7. B4 chờ mô hình theo cụm nếu đồng thời có điền khuyết. B6 cần quy tắc được duyệt |
| Bảng 5 | 3 | controls, A-chính | Có ước lượng chẩn đoán khi đủ hiệp biến |
| Bảng 6 | 5 | nested, tập bắt cặp B1–B3 | Mô hình thô, chỉnh và tương phản trong tầng từ cùng mô hình. Tập nguy cơ nội bộ tùy chọn hoặc tệp độc lập. Cần biên bản và dung sai |
| Bảng S1 | 1 | ESS theo nhánh và bộ điền khuyết | N, tổng trọng số, ESS trung bình và nhỏ nhất, tỷ lệ |
| Bảng S2 | 1 | Tỷ lệ thiếu trước MI | Số thiếu theo nhánh, có biến thiếu và cách xử lý |
| Bảng S3 | 5 | qba, mẫu V1/V2 đã duyệt | Q0–Q9. Q3 chỉ với PS đầy đủ, Q4 cần tiên nghiệm. Chưa xác thực độc lập phân tích đa sai lệch |
| Bảng S4 | 0 | Thử nghiệm đích | Bảng mục 5.1 và ba dòng bổ sung. Đối chiếu với mục 5.6 |
| Bảng S5 | 0 | A8 | Khung định nghĩa, phiên bản và số đếm. Chưa có danh mục thực của cơ sở |
| Bảng S6 | 4 | Theo dõi phần A | Người-ngày, biến cố, kiểm duyệt và phủ 180 ngày. Trọng số theo phác đồ khi mô hình được duyệt. Cần kiểm tra tử vong theo phác đồ |
| Bảng S7 | 4 | topical, NSAID toàn thân và bôi | Năm dòng và đặc điểm nền khi so sánh ước lượng được |
| Bảng S8 | 4 | Ba quần thể đối chiếu | Mô hình riêng từng quần thể và tương phản hai thang. Cần tiêu chuẩn chốt, mã tăng huyết áp và tập độc lập |
| Bảng S9 | 4 | Phân nhóm | Tái ước lượng theo tầng đã xác định. Tương tác với tầng tham chiếu cấu hình trước và không dùng chung chứng. Còn thiếu tầng có thành viên thay đổi khi điền khuyết |
| Bảng S10 | 5 | Các ca và chứng đã bắt cặp | Có bảng theo ca và chứng khi có tập nguy cơ được duyệt |
| Bảng S11 | 5 | Các ca và chứng theo thời gian, loại thuốc | Theo thời gian, hoạt chất, đường, COX-2, tuổi, chứng âm và hạn chế mẫu. Một số phân tích cần cột bổ sung |
| Bảng S12 | 5 | V1 theo tầng, thành phần và nhánh | Wilson theo tầng, q2 theo tỷ trọng, kappa bác sĩ. Cần KTC gộp, trích lặp và thẩm định thực |
| Bảng S13 | 5 | V2 sàng lọc, đủ tiêu chuẩn, hoàn tất | Phân tầng, chuẩn hóa và so sánh đáp ứng khi có metadata sổ V2 riêng. Chưa có V2 thật |
| Bảng S14 | 1 | Số đợt thiếu nền | So sánh mỗi người một lần, SMD và mô tả trên giá trị đã biết |
| Bảng S15 | 0 | Nhật ký I | Nhật ký quyết định bổ sung trong sổ nội bộ, xuất Word/CSV. Mã người quyết định do nhóm khai báo |
| Hình S1 | 1 | PS theo nhánh | Tần suất tương đối theo khoảng và tỷ lệ ngoài ngưỡng. Chưa làm trơn mật độ |
| Hình S2 | 1 | Các biến ngoài mô hình | Biểu đồ điểm trước và sau trọng số cùng bảng tỷ số phương sai |
| Hình S3 | 0 | Đoàn hệ B | Sơ đồ thời gian và mốc của tập nguy cơ |
| Hình S4 | 2 | Thời điểm xét nghiệm đầu | Đường tích lũy OW ngày 0–30 |
| Hình S5 | 5 | Độ nhạy và QBA | RR thang log, ký hiệu khác nhau cho KTC và khoảng mô phỏng |
| Hình S6 | 5 | Tham số điểm lật | Điểm lật κ, p và đường hai giá trị k khi có đầu vào phù hợp |
| Hình S7 | 5 | Mẫu V1 và V2 | Tóm tắt tiến độ các bước theo nhánh, cần đối chiếu các tầng lấy mẫu và số không truy xuất |

## Giới hạn phát hành

Bản thử chỉ thao tác với dữ liệu giả lập. Chưa có đăng nhập của bệnh viện, khóa danh mục và SAP thật, chạy thử khôi phục trên máy đích hoặc nghiệm thu độc lập. Không chia sẻ số liệu hay tệp kết quả ra ngoài khi chưa có quy định che ô nhỏ. Chưa dùng các kịch bản để kết luận về hiệu quả, nguy cơ hay điều trị.

## Bổ sung bản thảo ngày 14/12/2026

Trình tạo public/report.mjs dùng chung cho HTML trong máy và ứng dụng máy chủ. Tệp analysis/publication.R tính phân vị có trọng số theo hàm phân phối thực nghiệm, phân bố thời gian xét nghiệm và phân nhóm. Mô hình phân tầng cố định cơ sở spline toàn mẫu, giải riêng các khối của mô hình tương tác đầy đủ. Đối chiếu các khối này với đặc tả thống kê trước khi dùng. Không gộp tương tác so với chứng dùng chung. Trình chạy local/analyze.mjs kiểm tra sổ nguồn và phân tích chẩn đoán, xuất bản sao mã hóa chỉ đọc. Sổ gốc có thể tiếp tục thay đổi. Biên bản khóa phiên bản phân tích do nhóm duyệt và lưu tại cơ sở.

Kiểm thử framework, report và native-run đối chiếu thứ tự, cột, khóa giai đoạn, nguồn sổ, lưu và xuất. R 4.5.0 chạy 1.000 bootstrap trên 400 quan sát đầy đủ và 1.000 lượt riêng với thiếu kali, 20 bộ điền, một vòng MICE để thử đường chạy. Đây không phải lựa chọn số vòng cho nghiên cứu thực. Chưa nghiệm thu máy Windows đích, kết quả thật, quy tắc ô nhỏ, sự đồng thuận hóa các phiên bản đề cương hoặc mô hình độc lập. Sổ một máy không triển khai quy trình V1/V2 nhiều vai trò. Danh mục đủ 32 mục không đồng nghĩa tất cả các ô đã có ước lượng.
