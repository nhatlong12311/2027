# Sổ nghiên cứu vancomycin tại ICU

Biểu mẫu tiến cứu cho nghiên cứu ngừng sớm vancomycin theo kinh nghiệm. Mỗi ca có một mã nghiên cứu để sàng lọc, ghi quyết định tại T24 và bổ sung kết cục trong quá trình theo dõi.

<a id="nhap-lieu"></a>

## Nhập liệu

1. Đăng nhập GitHub và mở Codespace của repo. Nếu đây là lần đầu, chọn **Create codespace**. [Mở GitHub Codespaces](https://github.com/codespaces/new?repo=1475509804)
2. Tại **Terminal**, chạy lệnh dưới đây từ thư mục gốc của repo.

   ```bash
   python app.py
   ```

3. Mở toàn bộ đường dẫn riêng mà Terminal hiển thị, gồm cả phần sau dấu `#`. Giữ cổng **8713** ở chế độ **Private**. Chọn **Ca mới** khi bắt đầu một đợt sàng lọc, hoặc nhập mã NC- để mở lại ca đã ghi.

Sau khi bạn ngừng nhập khoảng 1,4 giây, ứng dụng lưu phiếu vào nhánh mặc định của repo. Khi thấy **Đã lưu trên GitHub**, dữ liệu đã được GitHub xác nhận. Mỗi mã ca có một tệp JSON tại `vancomycin-icu/ca/`. Khi hai người cùng sửa, ứng dụng giữ bản nháp để đối chiếu nếu phiên bản trên GitHub đã thay đổi.

## Dùng trên máy tại đơn vị

Tải mã nguồn hoặc gói ứng dụng từ bản thử. Trên máy có Python 3.9+ và GitHub CLI, dùng `gh auth login` bằng tài khoản có quyền ghi vào repo này, sau đó chạy `python app.py`. Ứng dụng mở biểu mẫu tại máy và dùng repo `nhatlong12311/2027` theo mặc định. [Hướng dẫn thao tác](HUONG-DAN.txt)

## Tài liệu nghiên cứu

- [Lộ trình nghiên cứu và các quyết định cần chốt](docs/LO-TRINH.md)
- [Bản dùng thử với dữ liệu giả lập](https://phieu-vancomycin-icu-nhatlong.bountifulhornbill2.chatgpt.site)

Giữ bảng nối mã tại bệnh viện. Chỉ lưu dữ liệu nghiên cứu vào repo theo phạm vi đơn vị cho phép. Quyền đọc repo bao gồm quyền xem các phiên bản phiếu trong lịch sử Git.
