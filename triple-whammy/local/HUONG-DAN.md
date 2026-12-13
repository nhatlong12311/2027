# PharmaDesk · Phân tích ngoại trú tại cơ sở

Bản 14/12/2026 dùng với sổ Triple Whammy v1.4. Chỉ sử dụng trên máy có quyền xử lý và lưu dữ liệu nghiên cứu. Các bảng và phần bàn luận là bản thảo cho nhóm nghiên cứu rà soát.

## Nhập và xem kết quả

Mở PharmaDesk-NgoaiTru.html trong Edge hoặc Chrome. Chọn Tạo sổ mới hoặc Mở sổ. Không nhập lại những dòng đã lưu trong bản cũ. Trong Thiết lập, điền tham chiếu đạo đức và ba ngày theo kỳ trích được duyệt. Mở Kết quả & bàn luận sau khi lưu. Chọn Xuất Word để nhận DOCX có bảng chỉnh sửa được. Dùng In / PDF để giữ biểu đồ. Các bản xuất Word, PDF, CSV chưa mã hóa và chưa che ô nhỏ. Chỉ lưu nội bộ và kiểm tra quy tắc chia sẻ của cơ sở.

## Phân tích R trên Windows

IT giải nén gói vào thư mục nội bộ đã hạn chế truy cập và duyệt mã nguồn trước khi dùng. Cần Node.js 24, R với Rscript trong PATH và các gói jsonlite, mice, survival đã kiểm tra. Ứng dụng không tự cài đặt. Không chạy trên thư mục đồng bộ hoặc máy dùng chung chưa được duyệt. Trong khi xử lý, tệp tạm chưa mã hóa nằm cạnh sổ trong thư mục .tw-run- riêng và được xóa khi tác vụ kết thúc bình thường. Nếu mất điện, IT kiểm tra thư mục tạm còn sót. Lưu sổ, đóng cửa sổ nhập trước khi phân tích.

1. Thống kê viên tạo bản cấu hình nội bộ từ sap-mau.json. Giữ nguyên cấu trúc biến. Đối chiếu tham chiếu phê duyệt, danh mục, đăng ký, SAP và xác minh độc lập với phiên bản dữ liệu. Mục local.dictionary_ref phải trùng giá trị danh mục của sổ HIS (phiên bản, dấu cách, dấu |, dấu cách, mã phê duyệt). Khóa seed, maxit, số lần bootstrap ít nhất 1.000 và tỷ lệ thành công tối thiểu trước khi chạy. Chọn nhóm tham chiếu phân tích tương tác trong subgroup_reference nếu được duyệt. Khóa trống sẽ không sinh tương tác tương ứng. Mọi tham chiếu do cơ sở xác thực.
2. Mở 01-Chan-doan.cmd. Chọn sổ nguồn .twdb, tệp cấu hình, nhập mật khẩu ở cửa sổ riêng. Mở tệp Chan-doan-v…twdb sinh cạnh sổ gốc bằng ứng dụng HTML. Dùng cùng mật khẩu sổ. Kiểm tra cân bằng, thiếu dữ liệu, tần suất xét nghiệm và chứng. Giai đoạn này che AKI theo nhánh.
3. Chỉ sau biên bản phê duyệt, lưu phiên bản sổ cố định tại cơ sở. Điền local.lock_ref, diagnostic_ref và diagnostic_grade (pass, moderate hoặc fail) theo đánh giá của nhóm, giữ nguyên cấu hình mô hình. Mở 02-Phan-tich.cmd. Chọn sổ nguồn, cấu hình và bản chẩn đoán tương ứng. Nếu sửa sổ hoặc mô hình, quay lại bước 2. Mở Ket-qua-v…twdb bằng ứng dụng HTML. Bản phân tích chỉ đọc và có mật khẩu. Sổ nguồn luôn giữ nguyên. Không dùng bản phân tích cũ để thay cho lần chạy của sổ đã sửa.
4. Chỉ khi giai đoạn 5 được duyệt mới bổ sung stage5_ref. Tệp B và QBA cần đường dẫn nội bộ tuyệt đối và phải được thẩm định. Nếu thiếu, bảng tương ứng sẽ ghi rõ lý do. Các kết quả V1/V2 trong sổ này là tổng hợp đã nhập, chưa hiệu chỉnh toàn bộ xác suất lấy mẫu.

Mục 32 đầu ra cho biết còn thiếu gì. Tùy dữ liệu và cấu hình, một số bảng chỉ có số liệu một phần. Không tự suy diễn nguyên nhân, phê duyệt SAP, thông số xét nghiệm, phân phối sai lệch hoặc kết quả bệnh viện từ y văn. Bản một máy không xác thực phân quyền nhiều người và chưa thay thế hệ thống nghiên cứu được nghiệm thu. Phiên bản sổ, mã băm, tham chiếu phê duyệt và lịch sử thuộc hồ sơ kiểm tra nội bộ.
