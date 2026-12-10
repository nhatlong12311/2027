# GitHub Pages — bản xem thử PharmaDesk Research 2027

**Chỉ dữ liệu giả lập, chỉ đọc, không lưu bệnh nhân.** Repo hiện private; không đổi visibility. Pages thường công khai kể cả khi nguồn private, và không chạy API/DB của ứng dụng. Không dùng Pages để thu thập dữ liệu bệnh viện. Việc bật Pages có thể yêu cầu gói GitHub hỗ trợ repo private.

## Bật một lần trên GitHub
1. Mở https://github.com/nhatlong12311/2027/settings/pages .
2. Build and deployment → Source → **GitHub Actions**. Nếu không có tùy chọn, kiểm tra quyền admin/gói GitHub; không chuyển repo chứa đề cương nghiên cứu sang public để giải quyết.
3. Mở https://github.com/nhatlong12311/2027/actions/workflows/pharmadesk-pages.yml → Run workflow → main → Run workflow.
4. Khi job deploy thành công, mở URL ghi ở environment github-pages. URL mặc định dự kiến https://nhatlong12311.github.io/2027/ (chỉ xác nhận sau deploy). Push main sau này tự build/publish khi Pages đã bật.

## Nội dung phát hành
Build tĩnh chỉ lấy danh sách 21 asset giao diện từ public/, tạo URL tương đối cho /2027/, tự mở dữ liệu giả lập AUC và Bayesian. Không đưa server/, runtime/, hồ sơ, dữ liệu sao lưu, repo gốc nghiên cứu ngừng sớm, ZIP hoặc bí mật vào artifact. Các trường nhập/sửa bị khóa; không đọc/ghi localStorage của trang github.io, không gọi API thật, không nhập file, không thoát chế độ minh họa. Các trang tiến độ, phân tích, bảng và báo cáo thử được mở với dữ liệu giả lập. Bản mã nguồn dùng với máy chủ riêng tư không bị đổi phương thức lưu.

## Website nhập liệu thật
Cần chạy Worker/backend với xác thực, cơ sở dữ liệu riêng tư và phê duyệt của bệnh viện. Bản site riêng tư cũ https://vancomycin-auc-icu-2027-nhatlong.bountifulhornbill2.chatgpt.site/ chưa được triển khai từ main mới. Không đặt token DB/GitHub vào JS hoặc commit dữ liệu bệnh nhân. GitHub chỉ quản lý mã nguồn. Hạ tầng triển khai riêng tư không được tạo tự động bởi workflow Pages.
