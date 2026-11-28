# Tạo bộ dữ liệu phân tích bằng R

Bộ mã v0.1 tính lại biến dẫn xuất cho nghiên cứu ngừng sớm vancomycin tại ICU. Mỗi dòng trong `adsl.csv` tương ứng một ca vào đoàn hệ. Số đợt bị loại vẫn có trong `sodo_sangloc.csv`. Người thu thập đối chiếu chênh lệch với hồ sơ trước khi khóa bộ dữ liệu.

## Chạy từ CSV của biểu mẫu

Cần Node.js 18+ để xuất CSV, R 4.1+ và các gói `readxl`, `dplyr`, `tidyr` (1.2+) và `lubridate`. Lệnh sau cài các gói còn thiếu trong R.

```r
install.packages(c("readxl", "dplyr", "tidyr", "lubridate"))
```

Từ thư mục gốc của bản repo đã cập nhật, chạy hai lệnh sau. Chọn đường dẫn trên máy của đơn vị cho từng đợt xuất. Thư mục CSV đích của lệnh Node phải là thư mục mới.

```sh
node xuat-bang.cjs ../csv-khao-sat-01
Rscript --vanilla phan-tich-r/04_kiemtra_xuat.R ../csv-khao-sat-01 ../ket-qua-khao-sat-01
```

R đọc các bảng một dòng mỗi ca và ghép theo `study_id`. Nếu có mã trùng, thiếu khóa hoặc tập mã khác nhau, chương trình dừng và báo tên bảng. Bảng lâm sàng, creatinin và nhật ký thuốc giữ từng lần ghi của mỗi ca. Ca trong bảng chính cần có giờ liều đầu và T0.

Nếu đã có một tệp Excel hoặc bộ năm CSV gồm `sangloc`, `chinh`, `lamsang`, `creat` và `nhatky`, dùng đường dẫn đầu vào đó ở lệnh R. Khi dùng RStudio, có thể sửa đường dẫn trong `00_cauhinh.R` rồi chạy `source("04_kiemtra_xuat.R")` từ thư mục này. Nhật ký ghi lại cấu hình và phiên bản gói cho từng lần chạy.

## Đọc bảng đối chiếu H10

Trong `lech.csv`, lọc `bien_nhap` theo `h10_cr_n2`, `h10_cr_n3`, `h10_cr_n7` hoặc `h10_cr_n14`. Cột `gia_tri_nhap` chứa kết quả từ nguồn, cột `gia_tri_r` chứa kết quả tính lại. Cả hai dùng µmol/L. Một dòng xuất hiện nếu hai giá trị lệch quá sai số làm tròn của biểu mẫu hoặc chỉ một bên có giá trị.

Ví dụ từ ca giả lập có T24 lúc 14:00 ngày 04/12. Hai kết quả creatinin là **110** lúc 10:00 và **150** lúc 15:00 ngày 06/12. Mốc ngày 2 là 14:00 ngày 06/12.

| Mốc | Biểu mẫu GitHub | R v0.1 | Lý do cần đối chiếu |
|---|---:|---:|---|
| Ngày 2 | 150 | 110 | Biểu mẫu chọn mẫu gần mốc nhất (sau mốc 1 giờ). R chọn mẫu cuối trong khoảng trên 24 đến hết 48 giờ sau T24. |
| Ngày 7 và 14 | 150 | Trống | Trong ca thử, thời gian quan sát kéo dài đến ngày 14. Biểu mẫu tìm mẫu gần mốc nhất trong chuỗi đã ghi. R chỉ lấy mẫu trong từng ngày tương ứng. |

[Xem các dòng H10 xuất từ ca giả lập](tests/lech-h10-gia-lap.csv)

Quy tắc H10 đang chờ nhóm nghiên cứu chốt. Tệp đối chiếu giữ cả hai kết quả. Nếu ca thiếu giờ hoặc đơn vị, kiểm tra thêm `kiemtra.csv` và các dòng trong `adcr.csv`.

## Các tệp kết quả

| Tệp | Dùng để |
|---|---|
| `adsl.csv` | Phân tích một dòng mỗi ca. H4 dùng `aki14` từ kết luận AKI đã xác nhận. |
| `adcr.csv`, `adsofa.csv` | Đối chiếu từng lần đo creatinin và từng mốc SOFA. |
| `lech.csv`, `kiemtra.csv` | Xem các giá trị tính khác nhau và dữ liệu cần kiểm tra lại. |
| `sodo_sangloc.csv`, `sodo_doanhe.csv` | Đếm đợt sàng lọc, ca vào đoàn hệ, nhóm điều trị và các tập nguy cơ. |
| `thieu_ma.csv`, `thieu_adsl.csv` | Xem số ô trống, NA, UNK trước chuẩn hóa và số biến phân tích còn thiếu theo nhóm. |
| `nhat_ky_chay.txt` | Tra ngày chạy, đường dẫn, cấu hình và phiên bản R. Các bảng cũng có tệp RDS để giữ kiểu dữ liệu khi mở lại trong R. |

## Quy ước đang thử nghiệm

- `00_cauhinh.R` giữ các lựa chọn dự thảo của tài liệu Word, gồm cách đếm ngày dùng thuốc, chọn creatinin tham chiếu 48 giờ và phân loại ra viện mã 5. Nhóm cần chốt trước phân tích chính thức. Mã R tính cả hai trường hợp SOFA chỉ dùng vasopressin hoặc đang thay thế thận theo công thức dự thảo. Biểu mẫu có thể để trống thành phần đó.
- Khi nhập CSV của biểu mẫu, R giải mã 8/9 theo từng trường phân loại. Giá trị đo bằng 8/9 và mã ổ nhiễm A11 bằng 8/9 giữ ý nghĩa gốc. K11 bằng 9 xếp mức 5 theo từ điển. K11 đang trống thì kết quả xếp hạng để trống.
- Tập nguy cơ AKI yêu cầu có creatinin nền và đơn vị hợp lệ. Ca chưa có lần đo sau T24 và chưa ghi nhận thay thế thận trong cửa sổ để trống kết quả AKI tự tính. Để xác định biến cố thay thế thận, R cần giờ bắt đầu trong thời gian quan sát. Các ngày thiếu thông tin dùng thuốc không được tính thành ngày đã xác nhận không dùng.
- Các kết quả kiểm thử dưới đây dùng dữ liệu giả lập. Khảo sát khả thi 20–30 đợt và rà soát các quy ước ở mục 9 của từ điển là các bước tiếp theo của nhóm.

## Lặp lại kiểm thử

Mỗi lần chạy chương trình đều chạy các ca thử của tài liệu ở `02_ca_thu.R`. Để kiểm tra thêm luồng từ phiếu giả lập qua bộ xuất CSV của repo đến ADSL và bảng H10, dùng lệnh sau từ thư mục gốc.

```sh
node phan-tich-r/tests/tu-csv.cjs
```

Kiểm thử tạo dữ liệu trong thư mục tạm. Môi trường đã kiểm tra dùng R 4.5.0, readxl 1.4.5, dplyr 1.1.4, tidyr 1.3.1 và lubridate 1.9.4.
