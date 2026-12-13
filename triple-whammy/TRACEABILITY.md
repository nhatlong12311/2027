# Phạm vi nghiệm thu Triple Whammy ngoại trú

Đối chiếu ngày 13/12/2026. Đề cương 1.4 là nguồn thiết kế, kèm SAP 1.2, biểu mẫu 1.0, đề cương nghiên cứu con 1.1 và khung bảng/hình 1.0. Khung kết quả còn ghi đề cương 1.3. Cần thống nhất phiên bản khi ký. Kho này chỉ chứa mã và dữ liệu thử.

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
| SAP 1–3.5 | analysis/protocol.R, core.R, run.R | R đối chiếu GLM, đạo hàm số, Rubin, spline và SMD | Chưa nghiệm thu MI có thiếu dữ liệu cùng ≥1.000 bootstrap, phân nhóm và kiểm định tương tác |
| SAP 3.6–3.7 | analysis/followup.R | R đường tích lũy, Cox, xác suất kiểm duyệt, ngày đổi thuốc | Xác nhận ties, biến thay đổi theo thời gian, ưu tiên cùng ngày và cách gộp MI |
| SAP 4–5 | analysis/run.R, qba.R | R trọng số, E-value và hai kịch bản 100.000 lần | Thiếu độ nhạy đầy đủ, phân tích sai lệch đồng thời và kiểm định tham số |
| SAP 6, đề cương 6 | analysis/nested.R | R chứng trở thành ca sau đó, cặp bất tương hợp, tách hoàn toàn | Đầu vào tập nguy cơ vẫn cần dựng độc lập. Chưa tự dựng đủ B1–B3 từ HIS, chưa nghiệm thu điều kiện thưa |
| SAP 1.2, quản trị dữ liệu mục 13 | server.mjs, analysis/run.mjs, deploy | output-catalog, integration, indexed | Phân quyền của proxy, cơ chế duyệt, chính sách ô nhỏ, sao lưu và khôi phục trên hạ tầng thật |

## Danh mục 32 đầu ra

Giai đoạn là mốc sớm nhất có thể mở. Số đếm khả thi gộp có thể xem từ giai đoạn 0. Trên máy chủ, kết quả các bước 1–3 được trình bày khi đã hoàn thành chẩn đoán. Bảng tổng hợp cũ và số đếm từ phiếu mới là hai nguồn riêng, không cộng dồn. Nhãn có dữ liệu biểu thị trạng thái tính toán, chưa xác nhận xuất bản.

| Đầu ra | Mốc | Nguồn và mẫu số | Trạng thái hoặc thiếu gì |
|---|---|---|---|
| Hình 1 | 0 | Cửa sổ phần A | Mô tả thiết kế, thiếu hình xuất bản |
| Hình 2 | 1 | deriveCohort, người và đợt | Có số đếm, cần đối chiếu từng lý do loại |
| Bảng 1 | 1 | Tập A-chính trước và sau OW | Thiếu bảng đặc điểm nền đầy đủ |
| Bảng 2 | 2 | Chẩn đoán xét nghiệm, A-chính | Có tỷ lệ, RR, RD. Thiếu toàn bộ phân bố thời điểm |
| Bảng 3 | 4 | main, secondary, từng mẫu số đánh giá được | Có RR, RD và kết cục phụ khi đủ dữ liệu |
| Hình 3 | 4 | followup, ngày 0–30 | Đồ thị điều trị ban đầu, bảng theo phác đồ khi được duyệt |
| Hình 4 | 4 | Tầng phân nhóm | Chờ mô hình theo tầng |
| Bảng 4 | 5 | sensitivity, từng tập thay thế | Một phần độ nhạy, chưa bao phủ mọi định nghĩa |
| Bảng 5 | 3 | controls, A-chính | Có ước lượng chẩn đoán khi đủ hiệp biến |
| Bảng 6 | 5 | nested, tập bắt cặp B1–B3 | Cần tệp ứng viên độc lập và dung sai theo dõi |
| Bảng S1 | 1 | ESS theo nhánh và bộ điền khuyết | Có bảng theo từng bộ |
| Bảng S2 | 1 | Tỷ lệ thiếu trước MI | Có bảng theo biến |
| Bảng S3 | 5 | qba, mẫu V1/V2 đã duyệt | Có kịch bản riêng, chưa tự suy tiên nghiệm |
| Bảng S4 | 0 | Thử nghiệm đích | Chờ đối chiếu trình bày |
| Bảng S5 | 0 | A8 | Chờ danh mục cơ sở |
| Bảng S6 | 4 | Theo dõi phần A | Có mốc kiểm duyệt, chưa tổng hợp đủ lý do |
| Bảng S7 | 4 | topical, NSAID toàn thân và bôi | Có ước lượng khi hai nhánh đủ dữ liệu |
| Bảng S8 | 4 | Ba quần thể đối chiếu | Chưa ước lượng tương tác |
| Bảng S9 | 4 | Phân nhóm | Chờ tái ước lượng theo tầng và kiểm định |
| Bảng S10 | 5 | Các ca và chứng đã bắt cặp | Chờ tập nguy cơ được duyệt |
| Bảng S11 | 5 | Các ca và chứng theo thời gian, loại thuốc | Thiếu phân tầng đầy đủ |
| Bảng S12 | 5 | V1 theo tầng, thành phần và nhánh | Số đếm và PPV bảng cũ. Thiếu hiệu chỉnh xác suất xác minh của sổ mới |
| Bảng S13 | 5 | V2 sàng lọc, đủ tiêu chuẩn, hoàn tất | Có số đếm, thiếu phân tích không đáp ứng |
| Bảng S14 | 1 | Số đợt thiếu nền | Có số đếm, cần đối chiếu đặc điểm nhóm loại |
| Bảng S15 | 0 | Nhật ký I | Có ghi phiếu, chưa xuất biên bản đã duyệt |
| Hình S1 | 1 | PS theo nhánh | Bảng tần số theo khoảng, thiếu hình xuất bản |
| Hình S2 | 1 | Các biến ngoài mô hình | Bảng trung bình và tối đa của trị tuyệt đối SMD |
| Hình S3 | 0 | Đoàn hệ B | Chờ chốt thiết kế chi tiết |
| Hình S4 | 2 | Thời điểm xét nghiệm đầu | Có first_test_day, thiếu đồ thị |
| Hình S5 | 5 | Độ nhạy và QBA | Chờ đủ ước lượng và KTC |
| Hình S6 | 5 | Tham số điểm lật | Cần tiên nghiệm và hình được kiểm định |
| Hình S7 | 5 | Mẫu V1 và V2 | Có số đếm, chưa có lưu đồ cuối |

## Giới hạn phát hành

Bản thử chỉ thao tác với dữ liệu giả lập. Chưa có đăng nhập của bệnh viện, khóa danh mục và SAP thật, chạy thử khôi phục trên máy đích hoặc nghiệm thu độc lập. Không chia sẻ số liệu hay tệp kết quả ra ngoài khi chưa có quy định che ô nhỏ. Chưa dùng các kịch bản để kết luận về hiệu quả, nguy cơ hay điều trị.
