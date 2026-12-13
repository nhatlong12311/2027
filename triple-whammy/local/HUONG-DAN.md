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

## Đối chiếu khung 1.0

Giữ 32 mục theo thứ tự khung. Dấu gạch ngang biểu thị chưa mở, không áp dụng hoặc thiếu căn cứ tính. Kiểm tra chú thích ngay dưới bảng. Không coi đó là số 0. Word có bảng có thể sửa và hình nhúng, CSV chỉ có dạng bảng. Bản xuất không có mật khẩu và chưa che ô nhỏ. Chỉ lưu trong vùng được phép, duyệt quy tắc che ô dưới 5 người và các ô suy ngược trước khi chia sẻ.

Trong Nhật ký, ghi từng quyết định thay đổi kế hoạch để điền S15. Nội dung và mã người quyết định sẽ xuất sang báo cáo. Không ghi thông tin cá nhân. Để sửa, thêm dòng đính chính. Sổ cũ vẫn mở được. Phải chạy lại bước 01 sau khi cập nhật mã phân tích.

## Cấu hình cần xác nhận trước khi phân tích

- Bảng S8 chỉ chạy khi có s8_ref. Cần xác nhận quy tắc dùng ổn định như phần A, loại nếu thuốc nền còn lại vẫn phủ ngày chỉ số kể cả 30 ngày gia hạn. Nhóm chẹn kênh canxi loại thêm chẹn beta và cần s8_hypertension_codes là mảng mã ICD chính xác, đã duyệt trong ngày −365 đến 0. Cần kiểm tra đơn trị liệu trên danh mục. Người trùng giữa các quần thể làm dừng tương tác. Chỉ điền metamizole_ref khi đã chốt B6 so sánh metamizole đơn thuần với paracetamol, rửa trôi cả metamizole.
- B4 tính theo đợt, gom phương sai theo người. Khi một người có nhiều đợt và có dữ liệu thiếu, cần chốt mô hình điền khuyết theo cụm. Không thay bằng phân tích giả định độc lập. C4 thêm chỉ báo thiếu của từng biến PS vào mô hình của từng bộ đã điền.
- QBA dùng tệp analysis/qba-input.example.json đã điền và thẩm định. Không dùng mẫu trống để chạy. Đặt khối không dùng là null. Với Q3, record_level phải là true và hiệp biến phải đủ. Khi có giao tầng, v1.overlap_priority là S2a hoặc S2b theo quyết định lấy mẫu. Mô hình điểm xu hướng đã khóa không chứa kết cục nên trọng số không đổi khi phân loại lại trên dữ liệu đầy đủ. Với Q4, sensitivity là đối tượng có control_beta gồm hai tham số dương và ratio_trap gồm bốn điểm đã chốt. Kịch bản đặc hiệu chung và riêng đều dùng khoảng 0,999–1. Các kịch bản tách biệt và cần kiểm định thống kê độc lập.
- Bảng S12 và S13 chi tiết cần sổ phân vai riêng. Bản một máy chỉ đối chiếu các phiếu tổng hợp V1 và V2, không tự làm thay hai người thẩm định hoặc suy ra người không trả lời.

## Hai nguồn thay thế cho phần B

Dùng một nguồn. Tệp ứng viên đã thẩm định b_candidates_csv cần definition, set_id, patient_id, case, index_date, entry_date, followup_end, first_event, age, sex, background, exposure và các cột b_covariates. Cột tùy chọn S11 gồm duration_days, ingredient, cox2, injection, primary_aki, creat30 và bộ hiệp biến có tiền tố pre_. B1, B2 và B3 dùng ngày biến cố riêng. Giữ ứng viên có thể trở thành ca sau đó.

Nếu chọn dựng từ dữ liệu chuẩn hóa, giữ trống b_candidates_csv. Chỉ đặt b_source thành đối tượng sau khi xác nhận toàn bộ các lựa chọn dưới đây. Đặt b_followup_tolerance_days theo quyết định thực tế. Phải có phiếu B tại ngày vào, năm sinh, giới, lượt khám cuối và đủ thời gian phủ nguồn. Khi chưa thống nhất các quy ước, giữ b_source là null.

| Khóa | Giá trị mà phiên bản này hỗ trợ |
|---|---|
| approval_ref | Mã biên bản đã phê duyệt tại cơ sở |
| baseline | entry, creatinine và eGFR tại thời điểm vào |
| start | day_after_entry, bắt đầu ngày kế tiếp |
| end | definition_specific, dừng ở ca đầu của từng định nghĩa hoặc mốc kiểm duyệt sớm hơn |
| tie_rule | include_event_on_end, tính ca xảy ra ngay ngày kết thúc |
| drug_rule | covered_at_index, thuốc nền phủ ngày chỉ số. Nếu không có nhóm tương ứng, dừng đối chiếu |
| creat_window | plus_minus_30, kiểm tra từ 30 ngày trước đến 30 ngày sau |
| icd | Đối tượng có mảng mã đầy đủ cho diabetes, heart_failure, coronary, cerebrovascular, liver, copd |

Bắt cặp theo chênh năm sinh, giới, năm vào và dung sai thời gian theo dõi. Tuổi dùng trong nhóm trên 75 hiện xấp xỉ theo năm sinh. Số ngày thiếu quy ước 30. Cùng hoạt chất NSAID gộp nếu gián đoạn không quá 60 ngày, chỉ dùng đơn đã có đến ngày chỉ số. Không suy ra hoạt chất đại diện khi có nhiều NSAID hiện dùng. Kiểm tra lại các định nghĩa trên với nhóm nghiên cứu trước khi dùng bộ B. Danh mục và quy tắc thật phải được lưu riêng tại bệnh viện.
