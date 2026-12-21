# Công cụ sàng lọc Triple Whammy và tra creatinin

Hai tệp HTML chạy độc lập trên máy được phép xử lý dữ liệu. Mở từng liên kết dưới đây trên GitHub và chọn **Download raw file** để tải về. Dùng Chrome hoặc Edge phiên bản mới để mở tệp đã tải. Không cần cài phần mềm hoặc kết nối mạng khi lọc.

| Công cụ | Tệp cần chọn trên máy | Kết quả |
|---|---|---|
| [Tra nhóm thuốc và sàng lọc y lệnh](./tra-nhom-thuoc.html) | Danh mục đã phân nhóm và y lệnh hoặc báo cáo kho, định dạng XLSX | Bảng đối chiếu thuốc, danh sách 5 nhóm và mốc triple whammy dạng CSV |
| [Tra creatinin trong một tháng](./creatinin.html) | Danh sách mốc dạng XLSX hoặc CSV và kết quả xét nghiệm dạng XLSX | Các lần xét nghiệm phù hợp và danh sách cần kiểm tra riêng |

**Giữ dữ liệu tại cơ sở.** Kho mã nguồn chỉ chứa công cụ và kiểm thử giả lập. Không đưa danh mục nội bộ, mã người bệnh, hồ sơ, tệp y lệnh, xét nghiệm hoặc kết quả xuất lên GitHub. Công cụ xử lý trong thẻ trình duyệt. CSV tải về có thể chứa mã và ngày, chưa được mã hóa. Chỉ lưu ở nơi được phép, ngoài thư mục đồng bộ. Khi xong, xóa phiên hoặc đóng thẻ. Thao tác đó không xóa các tệp đã tải về.

## 1. Tra nhóm thuốc và xuất mốc

1. Mở **tra-nhom-thuoc.html**, chọn danh mục đã lưu tại cơ sở. Có thể dùng trực tiếp tệp **Danh_muc_Triple_Whammy.xlsx**. Mỗi lần mở lại công cụ chỉ cần chọn tệp này, không phải tra lại các hoạt chất đã có.
2. Chọn tệp y lệnh. Công cụ đọc trang phù hợp đầu tiên, tìm tiêu đề trong 120 dòng đầu và đối chiếu mã dược, tên và các thông tin kèm theo nếu có. Không bỏ dấu câu hay khoảng trắng bên trong mã. Chọn **Cần đối chiếu** để rà soát thuốc chưa khớp hoặc chưa phân nhóm. Các dòng này chưa được dùng để suy ra phối hợp.
3. Chọn **Cùng ID y lệnh**, **Cùng ngày kê** hoặc **Trùng thời gian dự kiến**. Mỗi cách đếm giữ một nhóm cho một mã y tế. Không cộng các cách đếm với nhau. Kiểm tra các cảnh báo trước khi xuất.
4. Chọn **Tải mốc triple whammy** để chuyển sang bước 2, hoặc **Tải cả 5 nhóm** để rà soát. Các bộ lọc trong bảng thuốc chỉ áp dụng khi xuất bảng thuốc.

### Cấu trúc danh mục và y lệnh

Trang **Bảng mã** có một dòng cho mỗi mã. Mã dược và mã y tế nên lưu dạng văn bản để giữ số 0 ở đầu.

| Cột | Nội dung |
|---|---|
| A–D | Mã dược, Tên thuốc, Hoạt chất, Nhóm theo dõi |
| E–J | ACEI, ARB, Lợi tiểu, NSAID toàn thân, Para, NSAID bôi |
| K–M, O | Tùy chọn số lượng xuất, đơn vị, nguồn và tên thuốc khác đã xác nhận |

Điền đủ sáu cờ bằng 1 khi có thành phần hoặc 0 khi không có. Để trống cả sáu nếu chưa xác minh. Viên phối hợp có thể có nhiều cờ bằng 1. Phân biệt đường dùng khi duyệt danh mục. Cột nhóm chỉ phục vụ hiển thị, sáu cờ quyết định kết quả sàng lọc.

Tệp y lệnh cần có **Mã dược**, **Tên dược**, **Mã y tế**, **Ngày y lệnh**, **ID y lệnh** và **Số ngày** để dùng đủ ba cách đếm. Nếu thiếu ID, dòng thuốc chỉ được xét theo ngày và khoảng dùng. Nếu thiếu số ngày hợp lệ, chỉ tính ngày kê. Tệp kho hoặc bảng chỉ có mã và tên thuốc dùng để đối chiếu danh mục.

Ngày cuối dự kiến của một thuốc là ngày kê cộng số ngày dùng trừ một. Mốc bắt đầu trùng là ngày đầu các thuốc đại diện cùng có hiệu lực theo y lệnh. Ngày cuối của tổ hợp là ngày kết thúc sớm nhất trong các dòng đại diện. Tệp chỉ phản ánh các y lệnh được cung cấp. Cần có đơn từ kỳ trước nếu muốn phát hiện các thuốc còn thời gian dùng sang kỳ này.

Hai nhóm nền gồm ACEI hoặc ARB và lợi tiểu. Khi có nhiều phối hợp, thứ tự ưu tiên là có NSAID toàn thân (triple whammy), para kèm NSAID bôi, chỉ para, chỉ NSAID bôi, rồi chỉ hai nhóm nền. Nếu có nhiều lần cùng nhóm, lấy mốc sớm nhất. Chữ “chỉ” áp dụng cho các thành phần đang xét.

## 2. Ghép xét nghiệm

1. Mở **creatinin.html** và chọn CSV UTF-8 vừa xuất, hoặc chọn báo cáo Excel có trang **Triple whammy** hay **Mốc theo dõi**. Cần cột **Mã y tế** và **Ngày triple whammy** hoặc **Bắt đầu trùng**. Nếu có cột **Nhóm**, chỉ nhận nhóm triple whammy. Nếu không có cột nhóm, dùng tệp chỉ gồm những mốc đã chọn.
2. Chọn tệp xét nghiệm và kiểm tra đúng trang, dòng tiêu đề, mã, ngày lấy mẫu, tên xét nghiệm, kết quả, đơn vị và loại mẫu. Nếu creatinin là cột riêng, chọn cột đó ở mục kết quả. Xử lý từng trang riêng.
3. Đối chiếu từ ngày bắt đầu đến hết ngày tương ứng của tháng sau. Nếu tháng sau thiếu ngày đó thì lấy ngày cuối tháng. Giữ các lần xét nghiệm lặp lại và số dòng gốc. Mốc trùng mã và ngày chỉ tính một lần. Nhiều mốc khác ngày có thể cùng khớp một lần xét nghiệm.
4. Tải CSV kết quả cùng các dòng cần kiểm tra nếu có. Giữ đơn vị gốc và kiểm tra loại mẫu khi tên xét nghiệm không ghi rõ. Creatinin không ghi bệnh phẩm được tạm xếp là creatinin máu nếu không có chỉ dấu mẫu khác. Loại creatinin niệu, tỷ số albumin/creatinin, eGFR và CK khỏi kết quả máu.

**Giới hạn.** Công cụ ghép xét nghiệm chuẩn hóa mã thuần số ngắn thành 8 chữ số. Kiểm tra quy ước mã trước khi dùng. Không tìm thấy kết quả trong tệp chưa đủ để kết luận người bệnh không làm xét nghiệm. Kết quả sàng lọc cần được kiểm tra theo đề cương trước khi đưa vào sổ nghiên cứu. Công cụ không tự ghi vào sổ hoặc chẩn đoán tổn thương thận.

## Kiểm thử

Chạy `node --test kiem-thu.test.mjs` trong thư mục này để kiểm tra các quy tắc bằng dữ liệu giả lập. Không cần tệp bệnh nhân.
