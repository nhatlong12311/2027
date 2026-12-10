# PharmaDesk Research: GitHub Pages + Supabase
Project nghiên cứu riêng cghtubmhuvlksdpaxwfx (Singapore). Không thay đổi project kiểm kê kho. Website https://nhatlong12311.github.io/2027/.
Backend Edge Function pharmadesk-research xác minh JWT và tài khoản email đã xác nhận, kiểm tra pharmadesk_access.active. Bảng không có quyền anon/authenticated; service role chỉ ở server. Kho theo user UUID, CAS phiên bản toàn kho và từng hồ sơ, giữ khóa dữ liệu/đề cương và ngăn demo vào kho thật.
## Kích hoạt tài khoản
1. Dashboard project mới → Authentication → Users → Add user → Create new user. Tạo email và mật khẩu mạnh do người dùng giữ, xác nhận email. Tắt Allow new users to sign up trong cấu hình Auth; không bật anonymous sign-in.
2. Sao chép UUID của đúng tài khoản đã tạo. SQL Editor project mới, chạy (thay UUID chính xác):
```sql
insert into public.pharmadesk_access(user_id,active,approved_at)
select id,true,now() from auth.users
where id='UUID-CUA-TAI-KHOAN-DA-XAC-NHAN'::uuid and email_confirmed_at is not null
on conflict(user_id) do update set active=true,approved_at=now();
```
3. Mở website, đăng nhập, lưu phiếu giả lập nhập tay với mã thử nghiệm không phải bệnh nhân; kiểm tra lại trên thiết bị khác. Tài khoản chưa cấp quyền không mở được kho. Thu hồi bằng active=false.
## Lưu trữ và giới hạn
Token và bản nháp chưa lưu chỉ ở RAM của tab, không localStorage. Bấm Lưu hồ sơ để ghi Supabase; đóng/tải lại trang làm mất nháp chưa lưu. Đăng xuất xóa phiên. Mỗi tài khoản một kho, không tự chia sẻ hồ sơ. Nhật ký 200 thao tác gần nhất, giới hạn kho 20 MB; cần nâng cấp trước khi chạm giới hạn. Free có thể tạm dừng; sao lưu định kỳ vào nơi được bệnh viện cho phép.
GitHub Pages có origin dùng chung với Pages khác cùng chủ. CSP giảm rủi ro, nhưng không thay thế host riêng. Không nhập thông tin nhận diện. Chỉ sử dụng dữ liệu giả danh sau phê duyệt khoa học/đạo đức và hạ tầng bệnh viện. Chưa xác nhận tuân thủ pháp lý/chứng nhận lâm sàng. Chưa nhập dữ liệu từ Sites cũ.
CI kiểm tra API, lưu/đọc mô phỏng, phiên bản, khóa và build/login. Kiểm tra trực tiếp với tài khoản được cấp quyền trước khi nhập hồ sơ thật.
