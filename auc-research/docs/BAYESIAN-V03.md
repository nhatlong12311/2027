# Tích hợp Bayesian v0.3 — bộ phân tích ứng viên nghiên cứu

Nguồn nội bộ khôi phục: `de_cuong_kiem_dinh_vancomycin.docx` v0.3 (04/12/2026), `yeu_cau_trich_xuat_du_lieu_vancomycin.docx`, `vancomycin_data_template.xlsx` v0.2, và `vanco_research_starter.zip` (Python starter v0.2). Không đưa hồ sơ bệnh nhân lên repo. Không truy cập được mã hoặc cơ sở dữ liệu riêng tư của site PharmaDesk, vì vậy không tuyên bố đồng bộ/nhập tự động từ site cũ.

## Những phần được nối

- Trường dùng chung của AUC và Bayesian vẫn lưu trên record cũ. Bổ sung giờ có kết quả, chất lượng thời gian, vị trí lấy máu, trạng thái cuối/hủy/sửa, metadata của cặp TDM gốc (không nhập lại nồng độ), giờ có SCr, mã liều/giờ dự kiến, liều bỏ riêng khỏi liều thực, chuyển khoa, RRT/ECMO theo đoạn, thông số màng/circuit/downtime, nguồn giá trị.
- Mốc chia theo đề cương: bắt đầu 01/12/2024 00:00 đến trước 01/12/2026; phát triển trước 01/12/2025, kiểm định từ đó về sau, giờ +07:00. Đây là mốc đề xuất, chưa khóa. Người có đợt sớm không vào kiểm định muộn; ca thiếu mã, ngày dịch chưa xác minh hoặc chưa xác nhận đợt được giữ ở trạng thái cần xử lý. Dự đoán đích và giờ có kết quả phải trước cuối giai đoạn; không dùng phần đợt bắc qua mốc để chọn mô hình.
- Bae 2019, Table 2/Eq. 1,3,5: port JS nghiệm giải tích hai ngăn cho truyền IV thực tế, MAP bằng Nelder–Mead đa khởi điểm trong eta space. Hàm mục tiêu giữ log SD phụ thuộc nồng độ. Chỉ hỗ trợ nhánh người lớn không RRT/ECMO, PK gần như không đổi, trạng thái ban đầu đã xác nhận drug-free; biến thể CG cân nặng thực tế xác nhận, không làm tròn creatinin. Hiệp phương sai ngoài đường chéo bằng 0 là giả định tái dựng, chưa đối chiếu mã tác giả. Không dùng mẫu dưới/vượt ngưỡng làm số đo chính xác; port JS chưa cài likelihood kiểm duyệt của Python. Có kiểm thử đối chiếu fixture SciPy gốc (eta, C dự báo, AUC cùng cửa sổ).
- Từng mẫu giữ lại được dự đoán với cùng t0 trước khi lấy mẫu; các kịch bản prior, đáy đầu, toàn bộ mẫu đã biết, đáy thuộc cặp, và đỉnh–đáy (nếu xác nhận cặp và có mẫu thứ ba). Chỉ dùng mẫu định lượng cuối có giờ thực, giờ có kết quả, vị trí hệ thống; mục tiêu không tham gia fit. Chỉ hiệp biến nền đã có tại t0; mô hình hiện tĩnh, chưa áp dụng động học thay đổi. Đây là dự đoán PK hồi cứu có điều kiện theo liều thực dùng, không phải dự báo tiến cứu. Lưu trường đầu vào, t0, ID mẫu, eta, tham số, trạng thái hội tụ, ngoại suy, phiên bản record.
- Thống kê theo giai đoạn và kịch bản: median PE, median APE, RMSE mg/L, P20/P30, số người và số dự đoán, thất bại/ngoại suy; KTC percentile bootstrap 2.000 lần lấy lại cụm người bệnh; trung vị chỉ số từng người và KTC cân bằng. Phân tích ghép cặp đáy/đỉnh-đáy chỉ trên cùng mẫu, model và t0. Ngoại suy khỏi khoảng quần thể báo cáo không vào thống kê chính xem trước. Không chọn prior thắng từ tập test.
- Màn hình Bayesian có nút chạy Worker độc lập, xuất JSON/CSV dự đoán và HTML báo cáo với phương pháp, số liệu, bàn luận điều kiện. AUC/Carkeet không đổi. Dữ liệu người bệnh chỉ xử lý trên ứng dụng đã xác thực và bản xuất nội bộ, không được ghi vào GitHub.

## Cách nhập

1. Mã người bệnh dùng chung, mã đợt, khoa đầu, tình trạng RRT/ECMO đầu và toàn đợt; xác minh đợt và cờ dịch ngày.
2. Nhập đoạn truyền thực với mã liều nếu gián đoạn; liều bỏ vào bảng riêng. SCr và TDM gốc chỉ nhập một lần, thêm metadata giờ có kết quả và tình trạng xét nghiệm. Các mẫu khác thêm riêng.
3. RRT/ECMO khai báo đầy đủ các đoạn thực chạy, thông số trước/sau màng, cơ sở số đo/cài đặt, downtime, thay màng/circuit; chưa có prior được kích hoạt cho các nhóm này.
4. Nếu ca phù hợp Bae, hoàn thành rà soát PK tĩnh, căn cứ drug-free, thời điểm căn cứ/thông tin nền đã có, quy tắc cân nặng CG; người thu thập xác nhận đã đối chiếu hồ sơ. Không suy diễn thuốc đã hết từ khoảng nghỉ. Nhóm Bae chưa đủ điều kiện vẫn được lưu và xuất.
5. Mở Bayesian · dữ liệu chung → Chạy kiểm định ứng viên. Xuất kết quả riêng, không thay đổi bản thảo AUC. Kết quả đều là xem trước đến khi khóa kế hoạch/phê duyệt.

## Chưa hoàn tất và quyết định cần khóa

Model registry có Bae đã port nhưng chưa thẩm định lâm sàng; Goti/Tong/Ulldemolins/Cheng/IHD còn thiếu thông số, hiệp phương sai, quy tắc hoặc mã nguồn theo audit ban đầu. Chưa có model CRRT/ECMO được kích hoạt, chưa tối ưu liều, chưa dự báo tiến cứu khóa t0, chưa khoảng dự đoán phân bố, chưa nhánh AUC lấy mẫu phong phú hoặc khẳng định AUC thật. Chưa nhập dữ liệu lịch sử từ site PharmaDesk; cần bản export trống/giả lập hoặc quyền nguồn. Bộ template CSV hiện tại chưa khớp toàn bộ cột gốc; JSON sao lưu là bản đầy đủ của các trường thu thập. Cần bổ sung báo cáo phân tầng theo trạng thái từng thời điểm, inventory theo tháng, audit thí điểm 20–30 đợt, phân tích cỡ mẫu Bayesian dựa vào độ chính xác thực tế, và bản thảo đầy đủ y văn sau dữ liệu thật. Không coi các đầu ra xem trước là bài báo hoàn chỉnh.

Các dữ liệu thiếu hoặc không có xác nhận phải để thiếu. Thu thập thật chỉ sau phê duyệt khoa học/đạo đức và hạ tầng bệnh viện. Không dùng kết quả nghiên cứu thay điều trị.

Nguồn Bae: https://doi.org/10.3390/pharmaceutics11050224 . Thông số và giới hạn nguồn lấy từ MODEL_NOTES/model_registry trong starter đã khôi phục; chưa xác minh lại toàn văn tác giả trong lần cập nhật này.


## Chốt kế hoạch và bảo vệ hai đề tài
Mặc định hồ sơ mới có phạm vi AUC chờ xác nhận; hồ sơ cũ giữ phạm vi cũ. Chỉ khi xác nhận thuộc khung sàng lọc AUC thì mới vào mẫu số. Cặp TDM có metadata dưới/vượt ngưỡng, hủy/sửa hoặc lấy ở vị trí lọc được chặn khỏi tính AUC. Nhánh Bayesian che hiệu năng tập kiểm định cho đến khi người phụ trách lưu khóa phiên bản `bae-preview-1`, tham chiếu phê duyệt và audit, xác nhận đã chốt trước khi xem tập kiểm định. Đây là khóa riêng nhánh đánh giá ứng viên, không thay thế kế hoạch nhiều prior hoàn chỉnh hoặc chứng nhận nghiên cứu. Khóa không sửa qua giao diện; sửa đổi khoa học cần lập phiên bản mới. Mã nguồn nghiên cứu không phải hệ thống quản lý bí mật tập test độc lập; dữ liệu thô vẫn truy cập được bởi người thu thập có quyền. Bản kiểm tra tổng hợp dùng `allowTest` chỉ trong fixture, UI không truyền cờ này.


## Trao đổi sáu bảng theo mẫu v0.2
Các bảng `Dot_dieu_tri`, `Truyen_thuoc`, `Nong_do`, `Theo_doi`, `RRT_sessions`, `ECMO_runs` giữ thứ tự cột của file `vancomycin_data_template.xlsx`, thêm một số cột mở rộng về trạng thái, mã nguồn, dữ liệu đầy đủ đến đâu và trạng thái định lượng. `Study_inventory` chỉ có hàng tổng sơ bộ trên hồ sơ đã xác minh, không thay HIS. Xuất JSON hoặc CSV riêng. Hỗ trợ nhập 6 CSV cùng lúc với tên bảng chuẩn, mã liên kết, kiểu số, ngày giờ, múi giờ +07:00, duplicate/orphan checks; mã đợt nguồn được giữ, mã AUC tạo xác định nếu cần. Không nhập mẫu minh họa, không ghi đè ca trùng. Mọi ca nhập là nháp, AUC chờ xác nhận. Chuyển mẫu đã xác minh sang trường TDM đầu bằng nút chuyển, không nhập lại nồng độ. Giữ sự kiện bỏ/không rõ riêng, không tự tính thành liều thực. Bảng mẫu không lưu toàn bộ biến AUC/khai báo Bayesian, nên sao lưu JSON gốc vẫn cần thiết. Không khẳng định định dạng export thực tế của site PharmaDesk nếu chưa kiểm tra tệp mẫu từ site. Không tự diễn giải thời gian đã dịch; chưa xác minh kết quả hủy/sửa không được fit. Các quan sát gốc chưa hỗ trợ giữ trong JSON và xuất Theo_doi để rà soát.


## Minh họa và kiểm tra frontend
Chế độ minh họa thêm bốn đợt Bayesian giả lập độc lập, không tăng mẫu số AUC; có ca prior/đáy, ca đỉnh–đáy có mẫu thứ ba, ca CRRT được chặn đúng phạm vi. Ca đầu sử dụng số kiểm chuẩn Python starter, các ca khác mô phỏng có ghi nhãn. Không lưu minh họa vào dữ liệu thật. CI kiểm tra cú pháp từng tệp JS trình duyệt và server bên cạnh các test khoa học, lưu trữ và xuất dữ liệu.


## Cập nhật phạm vi 11/12/2026
Theo xác nhận người nghiên cứu: hiện chỉ thu thập người lớn ICU và ngoài ICU, không lọc máu (IHD/CRRT/SLED/PD), không ECMO. Các trường vẫn được giữ để tương thích dữ liệu/mở rộng sau; không mặc định cờ chưa biết thành Không. Đợt có RRT/ECMO được đưa vào outside_scope của Bayesian, không vào hiệu năng. Suy thận chưa lọc máu không tự loại. AUC giữ nguyên đề cương gốc. Bổ sung dashboard tính khả thi theo nhóm, tháng bắt đầu đã xác minh, người/đợt, TDM, giờ kết quả, mẫu kiểm duyệt, cặp có mẫu về sau và lịch liều; chỉ là số đếm dữ liệu lưu, không thay mẫu số HIS. Ghi nhận sửa đổi phạm vi trong hồ sơ phê duyệt trước khi khóa. Không xem các prior dành riêng RRT/ECMO là điều kiện hoàn thành giai đoạn hiện tại.


Xem [ba prior và giới hạn](BAYESIAN-MULTI-PRIOR.md) cho phạm vi hiện tại.
