# Sổ nghiên cứu vancomycin tại ICU

## Phân hệ mới: nghiên cứu AUC ICU 2027

**[Mở biểu mẫu AUC và trang kết quả riêng tư](https://vancomycin-auc-icu-2027-nhatlong.bountifulhornbill2.chatgpt.site)** · **[Hướng dẫn nhập liệu, phân tích và xuất bản thảo](auc-research/README.md)**

Phân hệ AUC bám đề cương ICU Đồng Nai: nhập từng ca hoặc ba bảng CSV, kiểm tra dữ liệu, tính AUC, so sánh các phương trình CL, theo dõi tiến độ và xuất Word/CSV/JSON. **Phiên bản 1.1.0** bổ sung KTC chính xác Carkeet cho giới hạn đồng thuận, phân nhóm/độ nhạy đầy đủ, kiểm tra cỡ mẫu Lu từ thí điểm, bảng tính Excel đối chiếu PK, kiểm tra độc lập 10% hồ sơ và bản thảo sáu chương kèm bảng/hình/bàn luận. Mã nguồn tại `auc-research/`. Hồ sơ được lưu trên trang riêng tư; dữ liệu minh họa tách khỏi nghiên cứu thật. Đây là phân hệ độc lập với nghiên cứu ngừng sớm vancomycin bên dưới.

---

Biểu mẫu tiến cứu cho nghiên cứu ngừng sớm vancomycin theo kinh nghiệm. Mỗi ca có một mã nghiên cứu để sàng lọc, ghi quyết định tại T24 và bổ sung kết cục trong quá trình theo dõi.

<a id="nhap-lieu"></a>

## Nhập liệu

1. Đăng nhập GitHub và mở Codespace của repo. Nếu đây là lần đầu, chọn **Create codespace**. [Mở GitHub Codespaces](https://github.com/codespaces/new?repo=1475509804)
2. Tại **Terminal**, chạy lệnh dưới đây từ thư mục gốc của repo.

   ```bash
   python app.py
   ```

3. Mở toàn bộ đường dẫn riêng mà Terminal hiển thị, gồm cả phần sau dấu `#`. Giữ cổng **8713** ở chế độ **Private**. Chọn **Ca mới** khi bắt đầu một đợt sàng lọc, hoặc nhập mã NC- để mở lại ca đã ghi.

Bấm **Lưu lên GitHub** ở đầu hoặc cuối phiếu, rồi chờ **Đã lưu trên GitHub**. Mỗi ca có một tệp JSON tại `vancomycin-icu/ca/`. Chọn **Ca mới** cho mỗi đợt tiếp theo. 15 loại phiếu được dùng lại cho mỗi ca. Nếu một người khác vừa sửa cùng ca, mở lại phiên bản mới trước khi cập nhật.

## Nhập theo từ điển dữ liệu v0.1

Tại Phiếu 0, điền số thứ tự sàng lọc S01. Khi ca vào đoàn hệ, điền mã nghiên cứu dạng `VAN-001` ở S14. Mã `NC-…` ở đầu trang dùng để mở lại hồ sơ. Sổ sàng lọc có nút đối chiếu S01 và S14 trùng giữa các đợt.

- **Phiếu 5** có 10 dòng theo thời gian. Ba dòng đầu lần lượt là liều đầu, T0 và T24. Bảy dòng tiếp theo ghi từng ngày sau T24 đến khi kết thúc theo dõi. Tổng SOFA chờ đủ sáu thành phần.
- **Phiếu 3** ghi cả giờ lấy mẫu và giờ labo bắt đầu nuôi cấy. C10 dùng giờ bắt đầu của labo nếu có, nếu thiếu thì tính từ giờ lấy mẫu đến T0.
- **Phiếu 10** giữ kết quả creatinin và đơn vị gốc ở từng lần đo. `h11_aki_td` do phần mềm tính, còn `h11_aki_xn` do người thu thập đối chiếu và ghi.
- **Phiếu 13** hiển thị các điểm cần đối chiếu theo R01–R32. Có thể lưu ca đang theo dõi và bổ sung dữ liệu sau. Với K11 đã xác nhận không rõ, K16 xếp mức 5. Khi K11 chưa nhập, K16 để trống.
- **Tải các bảng của ca** xuất JSON dùng tên biến trong từ điển. Mỗi mốc lâm sàng, lần đo và người thẩm định là một dòng. Các bảng liên kết bằng `study_id`. Tệp này dành cho điều phối viên. Dùng hai phiếu riêng tại 11B khi gửi cho bác sĩ thẩm định.

Hồ sơ cũ tiếp tục mở bằng mã NC đã cấp. Dữ liệu ngày 1–7 ở I01 được đưa sang Phiếu 5 khi mở. Mở một ca để đọc không tạo commit. Các lần chỉnh sửa tiếp theo lưu theo phiên bản hồ sơ 3.

### Xuất CSV toàn bộ nghiên cứu

Ở thư mục repo đã cập nhật dữ liệu từ GitHub bằng `git pull --ff-only`, chạy `node xuat-bang.cjs` (Node.js 18+). Lệnh in đường dẫn thư mục kết quả, tạo từng tệp CSV cho các bảng có dòng và báo mã trùng hoặc thiếu để điều phối viên đối chiếu trước khi xuất. Để chọn đích khác, thêm đường dẫn đến một thư mục mới sau tên lệnh. Mỗi tệp CSV dùng UTF-8 và có tiêu đề là tên biến trong từ điển.

Để tạo bộ phân tích một dòng mỗi ca và đối chiếu H10 ở ngày 2, 3, 7, 14, chạy bộ mã R trên thư mục CSV vừa xuất. [Hướng dẫn và ví dụ H10](phan-tich-r/README.md)

### Các quy ước chờ nhóm nghiên cứu chốt

Đợt khảo sát khả thi dự kiến 20–30 đợt. Hai phép tính thử đang theo công thức mục 5 của từ điển: số ngày thuốc từ ngày lịch kế tiếp ngày có T24 và creatinin tham chiếu thấp nhất trong 48 giờ có thể gồm mẫu trước T24. Nhóm cần duyệt cả hai trước phân tích chính thức.

Khi thiếu khí máu, biểu mẫu cho phép nhập SpO₂ và giữ trống điểm hô hấp. Cũng giữ trống thành phần phụ thuộc quy tắc chưa chốt khi chỉ dùng oxy lưu lượng cao với P/F dưới 200, chỉ dùng vasopressin hoặc đang thay thế thận. Mỗi ngày dùng giá trị thực đo. Loại biến cố ra viện mã 5 và K16 cho người còn sống ngoài tập nguy cơ AKI để trống. Ghi từng tiêu chí xin về hấp hối trong K09 sau khi đơn vị chốt tiêu chí. Các quyết định về bệnh phẩm, creatinin nền và xác minh ngày 28 vẫn theo Phụ lục D.

## Các phiếu thu thập

Ghi mọi đợt ở **Phiếu 0**. Mở **Sổ sàng lọc toàn khoa** để tra lại từng dòng. Sau khi xác nhận đạt T0 và vào đoàn hệ (S11 = 1, S13 = 1), tiếp tục với Phiếu 1–13. Các bảng bệnh phẩm, định lượng vancomycin, rà soát, thuốc và creatinin cho phép ghi từng lần. Các trường tự động gồm T24, sáu thành phần SOFA, tổng SOFA và các kết cục theo cửa sổ đã định.

**Phiếu 11B** tạo hai tệp HTML độc lập từ cùng gói bằng chứng đã che nhóm. Mỗi bác sĩ hoàn tất trên thiết bị của mình và trả lại một tệp JSON. Điều phối viên nhập hai kết quả vào phiếu, đối chiếu và lưu kết luận. [Hướng dẫn thu thập và thẩm định](HUONG-DAN.txt)

## Dùng trên máy tại đơn vị

Tải mã nguồn hoặc gói ứng dụng từ bản thử. Trên máy có Python 3.9+ và GitHub CLI, dùng `gh auth login` bằng tài khoản có quyền ghi vào repo này, sau đó chạy `python app.py`. Ứng dụng mở biểu mẫu tại máy và dùng repo `nhatlong12311/2027` theo mặc định. [Hướng dẫn thao tác](HUONG-DAN.txt)

## Tài liệu nghiên cứu

- [Lộ trình nghiên cứu và các quyết định cần chốt](docs/LO-TRINH.md)
- [Bản dùng thử với dữ liệu giả lập](https://phieu-vancomycin-icu-nhatlong.bountifulhornbill2.chatgpt.site)

Giữ bảng nối mã tại bệnh viện. Chỉ lưu dữ liệu nghiên cứu vào repo theo phạm vi đơn vị cho phép. Quyền đọc repo bao gồm quyền xem các phiên bản phiếu trong lịch sử Git.

