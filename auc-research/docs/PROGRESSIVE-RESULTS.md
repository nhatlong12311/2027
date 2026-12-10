# Tiến độ và kết quả tự cập nhật — 2027

Sau khi lưu ca hoặc nhập gộp, kết quả cũ bị vô hiệu hóa. Lưu một ca xong tải lại toàn bộ kho (nếu thất bại vẫn báo đã lưu ca nhưng kho chưa đồng bộ). Mở Tiến độ & kết quả, Bayesian, bản thảo Bayesian hoặc trang AUC để tính lại tự động từ snapshot đã lưu. Hai Worker chạy độc lập, có thời hạn, cùng phiên nguồn; kết quả đến trước hiển thị trước. Không tính theo từng phím gõ, không cộng bản nháp chưa lưu. Nếu mở trang khác hoặc đổi nguồn, không hiển thị kết quả cũ; hủy Worker cũ khi đổi phiên nguồn. Lỗi có nút Tải mới & tính lại.

Số đếm khả thi, mục tiêu AUC, tỷ lệ đạt đích, bảng phương trình, ba prior phát triển, cờ thiếu dữ liệu và bản thảo Bayesian trên web. Không đặt cỡ mẫu giả cho Bayesian hoặc kết luận prior thắng. Bản thảo và xuất kết quả vẫn ghi là dự thảo. Kết quả Bayesian JSON mang metadata phiên bản từng hồ sơ, cấu hình, lúc đồng bộ và trạng thái khóa; kết quả AUC có provenance sẵn. Xuất báo cáo gắn dữ liệu đã chụp ở thời điểm tính, không lấy dữ liệu chỉnh sau.

Bảo vệ tập kiểm định: giao diện không tự mở hiệu năng khi đang thu thập dù prior đã được khóa; chỉ truyền kế hoạch đã khóa cho bộ tính khi bộ dữ liệu cũng khóa. Đây là chốt vận hành bổ sung để tránh xem lặp tập kiểm định, không thay công thức hoặc tiêu chí lựa chọn quần thể. Có thể thấy số đếm khả thi theo tháng. Demo có nhãn và không ghi vào kho thật.

Kiểm thử hồi quy bao gồm nguồn synthetic lưu qua API, chỉnh dữ liệu, số liệu và bản thảo tự cập nhật, giữ tập kiểm định che khi chưa khóa, cô lập tài khoản. Chưa phải kiểm định mô hình bằng bệnh nhân thật. Kiểm thử tích hợp trực tiếp trình duyệt với tài khoản người dùng và phê duyệt bệnh viện còn cần xác nhận.
