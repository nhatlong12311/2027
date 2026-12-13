# Triển khai ngoại trú tại máy chủ bệnh viện — pilot có kiểm soát

**Không cài lên GitHub Pages hay Supabase để lưu bệnh nhân.** Pages chỉ dùng SIM-. Đề cương 1.4 mục 13 yêu cầu dữ liệu tại cơ sở. IT cần cấp máy chủ Linux được duyệt, lưu trữ mã hóa, sao lưu, chính sách truy cập và reverse proxy HTTPS xác thực nội bộ. Chưa có endpoint/credentials cơ sở trong phiên này; vì vậy chưa thể phát hành kho thật.

1. Lấy mã thư mục triple-whammy từ nhánh main của repo 2027. Chỉ mã nguồn; không đưa nguồn HIS, khóa nối, .env hay SAP nội bộ vào GitHub.
2. Tạo thư mục mã hóa dữ liệu và cấu hình ngoài repo; cấp quyền uid/gid 1000 của container hoặc cấu hình tài khoản dịch vụ thích hợp. Tạo sap.json từ analysis/sap-config.example.json; điền tham chiếu đăng ký/SAP, vòng lặp MI, ngưỡng bootstrap theo quyết định được duyệt. Bản mẫu không phải SAP đã khóa. B1–B3/QBA cần input đã đối chiếu riêng.
3. Tạo tệp env ngoài repo (0600): TW_PROXY_SECRET (ngẫu nhiên ít nhất 32 ký tự), TW_APPROVED_ACTORS (chỉ mã tài khoản data steward/người lập trình được phép xem dữ liệu nguồn, phân cách dấu phẩy), TW_ETHICS_REF, TW_PUBLIC_ORIGIN (URL HTTPS nội bộ). Không cung cấp cho người trích/thẩm định V1 quyền xem kho toàn bộ; cần quy trình che nhánh độc lập. Không mặc định mọi tài khoản bệnh viện đều có quyền.
4. Cấu hình reverse proxy của bệnh viện: xác thực phiên, strip mọi header x-tw-actor/x-tw-proxy-secret do trình duyệt gửi, inject mã actor đã xác thực và secret server-side; proxy riêng tới 127.0.0.1:8791; không mở cổng 8791 ra mạng. Xác nhận request origin và HTTPS. Không đưa secret vào frontend. Giới hạn log không chứa payload.
5. Từ thư mục deploy, đặt TW_ENV_FILE, TW_APPROVED_DATA_DIR, TW_APPROVED_CONFIG_DIR trỏ tới vị trí đã duyệt; docker compose up -d --build. Hoặc Node 24 và R/jsonlite/mice/survival đã cài: nạp env nội bộ, node deploy/preflight.mjs, node server.mjs. Compose dùng host network Linux để giữ localhost; Docker image chưa được kiểm thử trên hạ tầng bệnh viện. Kiểm tra version gói trong JSON kết quả.
6. Kiểm tra tài khoản không quyền bị 403, thử dữ liệu giả lập trong môi trường test riêng, kiểm tra backup/restore, hash, CAS và khóa; phê duyệt ATTT, đạo đức và kiểm định độc lập trước dữ liệu thật. Mở URL nội bộ do IT cấp. Không dùng mã SIM- cho dữ liệu thật hoặc thử fixture trong kho bệnh nhân.
7. Form A: tải 7 CSV và A0/A8; chỉ trích theo truy vấn được duyệt. Kho web pilot giới hạn 20 MB. Với HIS lớn, chạy convert-form-a.mjs offline trên máy chủ cơ sở để tạo snapshot và báo cáo khả thi; không gửi snapshot về GitHub. Chạy R runner với file nội bộ; chưa có pipeline lưu/nhập nhiều triệu dòng và giao diện phân quyền V1/V2 hoàn chỉnh. Không coi đây là bản sản xuất đã nghiệm thu.

Gói này triển khai được về mặt mã nguồn, nhưng IT phải cung cấp địa chỉ, xác thực, tài nguyên và nghiệm thu. Không có tài khoản hoặc secret mặc định.

## Cấu hình bổ sung cho biểu mẫu

Chỉ dùng biến môi trường và tệp cấu hình đặt ngoài kho mã nguồn, do IT quản lý. Proxy phải lấy danh tính từ phiên đã xác thực rồi thay toàn bộ header nhận diện của phía khách. Mỗi người chỉ có một tài khoản nghiệp vụ. Phiên hết hạn và đăng xuất do proxy kiểm soát. Địa chỉ gốc của tài khoản biểu mẫu tự hiển thị forms.html.

| Cấu hình | Yêu cầu |
|---|---|
| TW_FORM_ROLES | Đối tượng JSON ánh xạ mã nhân sự giả danh sang đúng một vai trò. Không được trùng danh sách TW_APPROVED_ACTORS |
| manager, abstractor | Quản lý B, E, I và người trích C. B thủ công dành cho thử quy trình, không tự tạo khóa nối |
| reviewer, arbiter | Hai người khác nhau nộp D. Trọng tài nộp D5 nếu hai kết quả khác nhóm hoặc có mức 4 |
| coordinator, interviewer, pharmacist | Ba vai trò riêng cho F, G, H. Phiếu H chỉ hiện các sản phẩm ngoài đơn cần nhận dạng |
| TW_V1_PLAN, TW_V1_SECRET | Tệp kế hoạch JSON tuyệt đối và bí mật riêng tối thiểu 32 ký tự do IT tạo. Không dùng lại bí mật proxy |
| TW_V2_ETHICS_REF, TW_V2_FRAME | Căn cứ chấp thuận riêng và đường dẫn tuyệt đối đến danh sách V2 đã được duyệt. Thiếu một trong hai sẽ chặn tác nghiệp V2 |
| TW_HIS_INBOX | Thư mục nguồn tuyệt đối, gắn chỉ đọc. Đóng băng cả lô trong suốt lần chạy |
| TW_HIS_APPROVAL_REF, TW_HIS_QUERY_SHA256 | Khớp approval_ref của A8 và query_sha256 của A0. IT phải kiểm tra bản truy vấn và chữ ký độc lập |

### Giao mẫu và báo cáo

Kế hoạch V1 gồm approval_ref, seed nguyên, repeat_positions là danh sách vị trí trích lặp đã duyệt tính từ 1 sau 50 hồ sơ đầu. Nếu có giao tầng cần chọn overlap_priority là S2a hoặc S2b. Nếu tổng dương tính trên 500 và có hơn 200 chứng dương, s1_control_counts phải phân bổ đúng 200 cho các thành phần creatinine, admission và both hiện có. Nút **Giao mẫu V1 đã duyệt** nằm ở mục **Xác thực** của người quản trị dữ liệu nguồn. Chỉ chạy một lần khi dữ liệu đã đối chiếu và chưa khóa. Không chia sẻ mã nối cho bác sĩ thẩm định.

Tệp V2 là đối tượng JSON, mỗi khóa ngẫu nhiên V2-… trỏ tới index_date theo YYYY-MM-DD, eligible kiểu boolean và arm thuộc paracetamol, topical hoặc systemic. Không lưu họ tên, liên hệ hay ảnh trong tệp này. Điều phối viên đối chiếu mã và ngày trên phiếu F. Khóa danh sách khi bắt đầu thu thập. Người phỏng vấn chỉ được giao phiếu có chấp thuận phù hợp. Tình trạng F và mức độ hoàn tất thực tế cần được đối chiếu khi chốt.

Phiếu B–I được ghi nối tiếp vào form_entries. Sao lưu bằng cơ chế backup nhất quán của SQLite, gồm cả dữ liệu ngoài sổ nhập tay. Nút sao lưu JSON của website không bao gồm sổ phiếu, danh sách nối và cơ sở dữ liệu lô. Sao lưu các tệp này riêng trên vùng đã mã hóa và thử khôi phục trước khi vận hành. Không khóa bộ dữ liệu trước khi đóng các phiếu còn chờ. Khi khóa, máy chủ từ chối nộp thêm.

### Kiểm tra lô lớn

Đặt A0.json, A8.json và bảy CSV đúng tên vào TW_HIS_INBOX. Dùng **Nhập dữ liệu → Kiểm tra lô tại cơ sở → Cập nhật tiến độ**. Có thể rời trang và quay lại. Dữ liệu được đọc dưới dạng luồng, đối chiếu khóa rồi chuẩn hóa từng nhóm 200 người. Chỉ công bố tệp SQLite sau khi giao dịch hoàn tất và kiểm tra toàn vẹn. Tên bản lưu dựa vào SHA-256, nội dung trùng sẽ dùng lại bản cũ. Thư mục indexed nằm trong TW_DATA_DIR. Cần bảo toàn cả tệp trích gốc theo đúng chính sách lưu trữ.

Lô lớn cung cấp kiểm tra chất lượng và số đếm gộp, chưa tự thay thế sổ nhập tay hoặc cấp dữ liệu cho R. Để đối chiếu hiệu năng, IT chạy `node deploy/benchmark.mjs` từ thư mục triple-whammy. Một lần chạy Node 24.24.0 trên môi trường thử có 30.000 người giả lập, 430.000 dòng, 26.872.814 byte đầu vào, 14,5 giây cho bước nhập và 310.964 KiB RSS đỉnh. Ca thử lặp lại ba hồ sơ mẫu, không đại diện cho phân bố hoặc tốc độ HIS thật.

### Xác nhận trước phân tích

Trong cấu hình SAP nội bộ, cox_ties chỉ chấp nhận breslow hoặc efron. Để trống nếu chưa chốt. pp_history_ref cần xác nhận định nghĩa đau mới, lượt khám kể từ ngày chỉ số, sử dụng lịch sử tới ngày trước và ưu tiên kiểm duyệt khi trùng ngày. Mã hiện tại dùng chỉ định trên lượt khám để dựng biến đau, cần đối chiếu với ICD và thời điểm thật trước khi bật. b_penalty_ref chỉ được điền sau khi kiểm định độc lập phương pháp hợp lý có điều kiện với hiệu chỉnh Jeffreys và khoảng theo hợp lý hồ sơ. Cần xác nhận cách ghép bootstrap với MI, ngưỡng hội tụ, dung sai bắt cặp, từng tệp ứng viên và đầu vào QBA.

Không ghi tham chiếu giả để mở khóa. Kết quả phụ thuộc phiên bản dữ liệu, mã phân tích, cấu hình và các tệp bổ sung. Máy chủ sẽ bỏ kết quả không khớp. Chạy lại chẩn đoán sau thay đổi mã. Thiếu stage5_ref sẽ chặn độ nhạy, V1/V2 theo nhánh, QBA và phần B. Kết quả cần người có thẩm quyền duyệt trước sử dụng. Các màn hình kiểm tra chất lượng không thay thế quyết định này.
