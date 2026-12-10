# PharmaDesk · Vancomycin Research 2027

Một lần nhập liệu cho hai nghiên cứu độc lập: kiểm định Pop-PK/Bayesian và AUC ICU. Giao diện chính theo phong cách PharmaDesk gốc, thanh phân hệ ngang, bảng tiến độ chung và sổ đợt điều trị. Các bộ phân tích và cơ chế lưu giữ nguyên.

**[Mở trang nghiên cứu riêng tư](https://vancomycin-auc-icu-2027-nhatlong.bountifulhornbill2.chatgpt.site)**

Phân hệ này độc lập với bộ phiếu nghiên cứu ngừng sớm vancomycin đã có ở thư mục gốc của repo. Mỗi bệnh nhân được nhập bằng mã nghiên cứu, không dùng họ tên hoặc mã bệnh án.

## Hai nghiên cứu, một lần nhập dữ liệu

Mục **Bayesian · dữ liệu chung** bổ sung sổ đợt dùng chung, phân luồng AUC/Bayesian, nồng độ bổ sung, nhật ký RRT/CRRT/ECMO và xuất JSON/CSV chuẩn hóa. Xem [hướng dẫn và phạm vi tích hợp](docs/TICH-HOP-HAI-NGHIEN-CUU.md). Hồ sơ chỉ Bayesian không vào mẫu số AUC. Đã nối bộ tính ứng viên Bae 2019 (hai ngăn, không RRT/ECMO) và kiểm định mẫu giữ lại xem trước theo đề cương v0.3; chưa thẩm định lâm sàng hoặc tích hợp trực tiếp site PharmaDesk cũ. Xem [hướng dẫn Bayesian v0.3](docs/BAYESIAN-V03.md). Không đẩy dữ liệu bệnh nhân lên GitHub.

## Bắt đầu sử dụng

1. Mở trang, vào **Thiết lập đề cương**. Kiểm tra tên đề tài, chủ nhiệm, thông tin phê duyệt, thời gian hồ sơ và cỡ mẫu mục tiêu. Thời gian mặc định giữ nguyên đề cương: **01/01/2025–30/11/2026**; năm báo cáo **2027**. Phương pháp cần được nhóm nghiên cứu chốt trước phân tích chính thức.
2. Chọn **Thêm hồ sơ**. Điền năm phần: thông tin ca; điều kiện chọn; lịch sử dùng thuốc; creatinin và TDM; đối chiếu và lưu. Tất cả thời điểm là giờ Việt Nam, UTC+07:00.
3. Bấm **Lưu hồ sơ** và chờ thông báo phiên bản đã lưu. Có thể lưu nháp khi còn thiếu dữ liệu. Bảng bên phải tự tính và chỉ rõ lý do chưa đủ điều kiện.
4. Mở **Kết quả dữ liệu** và **So sánh & đánh giá**. Mỗi bảng sử dụng đúng quần thể, mẫu số và giá trị tham chiếu. Dữ liệu thiếu không được tự biến thành số 0.
5. Chọn **Bản thảo nghiên cứu** để đọc và tải Word hoặc HTML đủ sáu chương. **Xuất dữ liệu** tạo ZIP gồm ba CSV gốc, kết quả từng ca, CSV cho từng bảng, SVG cho từng hình, bản thảo HTML, toàn bộ phân tích JSON, cấu hình, từ điển biến và SHA-256 nhận diện bộ dữ liệu. **Sao lưu** tải JSON để phục hồi.
6. Trong **Thiết lập đề cương**, ghi quy trình và xét nghiệm của bệnh viện, mẫu số sàng lọc đã đối chiếu, danh sách 10–20 ca thí điểm để kiểm tra cỡ mẫu Lu. Chọn ngẫu nhiên 10% hồ sơ để đối chiếu độc lập, hoàn tất sai khác rồi khóa dữ liệu. **Excel đối chiếu PK** tải bảng tính có công thức để kiểm tra độc lập từng ca.

Bạn có thể mở **Xem dữ liệu minh họa** để thử các chức năng. Bộ 24 ca này hoàn toàn giả lập, được gắn nhãn và tách khỏi dữ liệu nghiên cứu. Thoát minh họa sẽ trở lại hồ sơ thật.

## Nhập nhiều ca qua CSV

Tải **Biểu mẫu CSV** từ trang. Gói gồm:

| Tệp | Nội dung |
| --- | --- |
| `patients.csv` | Một dòng cho một bệnh nhân/đợt đầu đủ điều kiện, gồm biến nền, sàng lọc, TDM. |
| `doses.csv` | Một dòng cho mỗi liều thực truyền, liên kết bằng `id`. |
| `creatinines.csv` | Một dòng cho mỗi lần xét nghiệm, có thời điểm và đơn vị. |
| `data-dictionary.csv` | Tên biến, nghĩa và quy ước thiếu. |
| `HUONG-DAN.txt` | Định dạng ngày giờ, đơn vị, cách nhập. |

Chọn đồng thời ba CSV khi nhập. Mã trùng được báo và bỏ qua, không tự ghi đè hồ sơ đang có. Khi sửa ca đã lưu, dùng biểu mẫu để kiểm tra phiên bản. Có thể nhập lại tệp sao lưu JSON; cấu hình từ bản sao lưu được xem và lưu riêng, không tự thay đổi kế hoạch đã khóa.

## Các đầu ra có sẵn

| Nhóm đầu ra | Nội dung |
| --- | --- |
| Tiến độ | Số hồ sơ sàng lọc, đủ điều kiện chính, chỉ vào độ nhạy, còn thiếu/cần đối chiếu, đã rà soát, tiến độ so với cỡ mẫu. |
| Từng ca | CrCl, BMI/BSA khi có chiều cao, ke, t½, Cmax/Cmin, Vd, CL, AUC24,TDM, AUC24,ss, phơi nhiễm sớm nếu đủ lịch sử. |
| Mô tả | Tuổi, cân nặng, chức năng thận, bệnh cảnh, liều, nồng độ, phân loại liều nạp, khoảng cách liều, TDM sau liều nào, thuốc dùng kèm. |
| Đạt đích | Dưới 400, 400–600, trên 600 mg·h/L; n, tỷ lệ và KTC 95% Wilson. |
| Dự báo | Rodvold, Llopis-Salvia, Goti theo quy ước CG thống nhất; MDPE, MDAPE, MPE, MAPE, RMSE, F20, F30, phân loại đúng. |
| Tương đồng | Kappa trọng số tuyến tính, bảng 3×3, phân tán, Bland–Altman log/tỷ số; KTC 95% LoA chính xác tham số Carkeet xét cặp; KTC xét riêng từng LoA bổ sung; Q–Q và chệch tỷ lệ. |
| So sánh | Wilcoxon ghép cặp, McNemar mid-p, hiệu chỉnh Holm; từng phân nhóm và độ nhạy có đầy đủ sai số dự báo, KTC bootstrap/Wilson và Carkeet riêng. |
| Yếu tố liên quan | So sánh ba nhóm; hồi quy ln(AUC) với sai số chuẩn HC3 khi đủ ca; đa danh mục khi đủ cỡ mẫu và hội tụ. |
| Phân tích bổ sung | Phơi nhiễm 0–24/24–48 giờ khi đủ lịch sử; liên quan liều đầu–AUC0–24; AKI qua creatinin với mẫu số theo dõi; nhóm được chọn/không vào chính; tình trạng dữ liệu thiếu. |
| Thí điểm và chất lượng | Cỡ mẫu Lu từ danh sách thí điểm xác định trước; chọn ngẫu nhiên 10% hồ sơ tái lập được; ghi người đối chiếu, sai khác, giải quyết và phiên bản dữ liệu. |
| Bản thảo | Tóm tắt, sáu chương theo đề cương, Bảng 4.1–4.11 cùng các bảng chi tiết, biểu đồ, tổng quan, bàn luận theo dữ liệu và đối chiếu y văn, hạn chế, kết luận có điều kiện, 46 mục tài liệu và trạng thái xác minh. |
| Excel | Ba sheet, đầu vào một ca và tối đa 500 liều thực truyền; công thức PK, chồng chất lịch sử liều, AUC và dự báo CL để đối chiếu với ứng dụng. |

## Carkeet và cỡ mẫu Lu trong phiên bản 1.1.0

KTC LoA dùng phương pháp **Carkeet (2015)** trên `ln(AUC dự báo/AUC tham chiếu)`, rồi lấy hàm mũ để biểu diễn tỷ số. KTC cho **cặp LoA** theo Bảng 2 là kết quả chính; KTC xét **từng LoA** theo Bảng 1 là bổ sung. Độ bao phủ và mức tin cậy đều 95%. Bộ tính dùng tích phân số cho phân bố dung sai chuẩn chính xác; không lấy bootstrap percentile thay cho Carkeet. Tính chính xác là có điều kiện theo giả định hiệu số log phân bố chuẩn và các bệnh nhân độc lập. Biểu đồ Q–Q, Jarque–Bera và kiểm tra chệch tỷ lệ hỗ trợ đánh giá giả định.

MDPE, MDAPE, MPE, MAPE, RMSE và RMSE% vẫn dùng bootstrap theo bệnh nhân với hạt giống cố định; F20, F30 và tỷ lệ phân loại đúng dùng Wilson. KTC riêng được tính cho các phân nhóm và phân tích độ nhạy.

**Lu (2016)** dùng kiểm tra cỡ mẫu sau thí điểm tại mục 3.4c, với giới hạn tỷ số 0,80–1,25 đã định trước. Nhập danh sách 10–20 mã thí điểm, ngày chốt, căn cứ chọn và lực thống kê dự kiến. Công cụ tìm cỡ mẫu nguyên nhỏ nhất theo phương trình 5 và phân bố t không trung tâm; kết quả có thể nhỏ hơn số làm tròn từ phương trình xấp xỉ 6 trong bảng của bài gốc. Lu lập kế hoạch theo KTC Bland–Altman xấp xỉ, không ước tính lực của KTC Carkeet. Nếu LoA dự kiến đã vượt giới hạn chấp nhận, công cụ báo không khả thi theo giả định đó. Không tự thay đổi cỡ mẫu mục tiêu hoặc lấy toàn bộ dữ liệu sau phân tích làm thí điểm.

## Phạm vi khoa học

Đây là **công cụ nghiên cứu và thẩm định phương trình CL**, không phải phần mềm kê liều Bayesian. Phân tích chính dùng AUC24,ss cá thể làm tham chiếu cho dự báo; AUC24,TDM là kết cục chính của mô tả mức phơi nhiễm và là tham chiếu phụ của đánh giá dự báo.

Phương trình TDM dùng khoảng cách **thực tế** giữa lần truyền được lấy mẫu và liều tiếp theo. AUC24,ss dùng tổng liều duy trì theo khoảng cách **y lệnh** chia CL. Sự khác nhau được gắn cờ và mô tả trong kế hoạch phân tích.

Các phương trình dùng CrCl Cockcroft–Gault/cân nặng thực tế thống nhất và được ghi là biến thể nghiên cứu. Rodvold gốc chuẩn hóa BSA; Llopis-Salvia/Goti có quy ước nguồn cần xác minh thêm. Có đính chính Goti năm 2019. Không tuyên bố đã tái lập mô hình quần thể gốc.

Các giới hạn đã hiển thị trong ứng dụng:

- Không tự gán nhiều lần dữ liệu thiếu. Biến độc lập thiếu từ 5% trở lên được cảnh báo để cân nhắc kế hoạch phù hợp.
- Hồi quy đa biến đòi hỏi ít nhất 97 ca hoàn chỉnh và thiết kế không suy biến. Với sáu biến đã định trước, đa danh mục yêu cầu ít nhất 60 ca trong nhóm nhỏ nhất; không tự lựa chọn bớt biến theo kết quả.
- Mốc cỡ mẫu và ngưỡng sai số không chứng minh an toàn kê đơn. Tham chiếu là ước tính theo mô hình một ngăn, không phải AUC đo trực tiếp.
- Khi chưa có dữ liệu thật, hệ thống chưa có kết quả nghiên cứu để kết luận hiệu năng tại bệnh viện. Bản thảo luôn cần tác giả rà soát, bổ sung thông tin thực tế và phê duyệt trước nộp.

Các số đối chiếu y văn luôn giữ đúng quần thể và kết cục: tỷ lệ AUC ≥400 hoặc AUC/MIC >400 không được coi là tỷ lệ đạt khoảng 400–600. Thông tin chưa đọc được từ toàn văn nguồn được ghi rõ trong bản thảo. Mục “đã xác minh nguồn” cần hồ sơ kiểm tra của nhóm nghiên cứu.

Xem [kế hoạch phân tích](docs/KE-HOACH-PHAN-TICH.md) và [nguồn, phương trình, phạm vi](docs/NGUON-VA-PHAM-VI.md).

## Dữ liệu và phiên bản

Trang trực tuyến có quyền truy cập riêng tư; API yêu cầu danh tính và phân tách hồ sơ theo tài khoản. Hồ sơ lưu trong cơ sở dữ liệu D1 của trang, có kiểm tra phiên bản trước khi cập nhật và nhật ký thay đổi. GitHub lưu mã nguồn, tài liệu và bộ kiểm thử; ứng dụng không tự đẩy hồ sơ bệnh nhân lên GitHub.

Nháp chưa lưu được giữ trong trình duyệt và có thể phục hồi. Chỉ thông báo máy chủ xác nhận phiên bản mới có nghĩa là đã lưu. Khi hai phiên cùng sửa một ca, phiên cũ sẽ bị chặn ghi đè. Khi khóa dữ liệu, hệ thống chặn nhập/sửa; cần lý do mở khóa. Phương pháp đã khóa cần phiên bản mới cùng lý do sửa đổi.

Sao lưu JSON định kỳ và trước mỗi đợt phân tích. Lịch sử nhật ký trực tuyến hiển thị 200 mục gần nhất; bảng audit trong cơ sở dữ liệu giữ các mục cũ. Bản sao JSON/ZIP là dữ liệu nghiên cứu và cần được quản lý theo quy định đơn vị.

## Chạy tại máy nếu cần

Yêu cầu Node.js 22.13 trở lên; CI dùng Node.js 24. Chạy ứng dụng và kiểm thử JavaScript không cần cài thư viện ngoài. Excel đã tạo sẵn; script dựng lại dùng `@oai/artifact-tool` trong môi trường tạo tài liệu. Script tham chiếu số học dùng Python/SciPy là tùy chọn, không phải phụ thuộc khi sử dụng trang.

```bash
cd auc-research
npm start
```

Mở địa chỉ `http://127.0.0.1:8714` mà chương trình in. Dữ liệu cục bộ nằm trong `runtime/research-data.json`, được loại khỏi Git. Bản cục bộ và trang trực tuyến là hai kho riêng; dùng sao lưu/nhập JSON để chuyển có kiểm soát.

```bash
npm test
npm run build
```

`npm test` kiểm tra PK, thống kê, Carkeet, Lu, chất lượng dữ liệu, lưu/nhập và xuất báo cáo. Có tham chiếu độc lập bằng tích phân ODE, SciPy và NumPy/QR cho những phép tính quan trọng; Carkeet được kiểm tra từ n=2 đến n=10.001 và ví dụ PEFR trong bài gốc. Tất cả dữ liệu kiểm thử là giả lập. Kiểm thử không thay thế thẩm định lâm sàng.

`npm run build` tạo Worker ESM độc lập cùng migration D1. Chỉ bản phát hành với danh tính Sites mới cho phép lưu trực tuyến. `npm run dev` là môi trường phát triển dùng dữ liệu cục bộ riêng, không dùng cho triển khai công khai.



## Cập nhật phạm vi 11/12/2026
Theo xác nhận người nghiên cứu: hiện chỉ thu thập người lớn ICU và ngoài ICU, không lọc máu (IHD/CRRT/SLED/PD), không ECMO. Các trường vẫn được giữ để tương thích dữ liệu/mở rộng sau; không mặc định cờ chưa biết thành Không. Đợt có RRT/ECMO được đưa vào outside_scope của Bayesian, không vào hiệu năng. Suy thận chưa lọc máu không tự loại. AUC giữ nguyên đề cương gốc. Bổ sung dashboard tính khả thi theo nhóm, tháng bắt đầu đã xác minh, người/đợt, TDM, giờ kết quả, mẫu kiểm duyệt, cặp có mẫu về sau và lịch liều; chỉ là số đếm dữ liệu lưu, không thay mẫu số HIS. Ghi nhận sửa đổi phạm vi trong hồ sơ phê duyệt trước khi khóa. Không xem các prior dành riêng RRT/ECMO là điều kiện hoàn thành giai đoạn hiện tại.


## Giao diện PharmaDesk
Bản tích hợp dùng bảng màu và cấu trúc điều hướng từ `nhatlong12311/pharmadesk-goc/ui/assets/theme.css` và `workspace.css`, cùng các phân hệ nhập liệu theo nghiên cứu Bayesian. Site Bayesian riêng tư cũ không truy cập được để kiểm tra từng điểm ảnh; đây là giao diện tái dựng, không phải bản sao nguyên trạng. Không tải font từ dịch vụ ngoài, không sao chép tệp font; dùng Mulish nếu đã có trên thiết bị và font hệ thống dự phòng. `#records` là sổ tất cả đợt, `#bayesian` là tính khả thi và kiểm định, `#results` là AUC (có các tab tiến độ/sàng lọc/so sánh/bản thảo), `#exports` là dữ liệu và báo cáo. Trong hồ sơ, bước 4 có các tab Nồng độ, Creatinin & theo dõi, Mở rộng RRT/ECMO. Không thay số bước trong nháp cũ. Không đổi mã đợt, cơ sở dữ liệu, API, phương trình PK hoặc tiêu chuẩn phân tích. Không dùng GitHub Pages công khai để lưu dữ liệu bệnh nhân. Bản build worker kiểm tra cả tài nguyên giao diện và API khóa prior. Cần deploy vào máy chủ riêng tư đã được phê duyệt mới nhập dữ liệu thật.


### Giao diện theo ảnh tham chiếu Bayesian (11/12/2026)
Trang tổng quan được chỉnh theo ảnh cung cấp: logo PharmaDesk, menu viên thuốc 5 mục ở giữa, bốn thẻ (đợt, người duy nhất, mẫu nồng độ, bản ghi nháp trên máy chủ), dải tiến độ, hướng dẫn bắt đầu, nơi lưu dữ liệu và đợt cập nhật gần đây. Nháp trình duyệt hiển thị riêng; trạng thái kết nối/lưu và các số đếm lấy từ dữ liệu thật hoặc phiên minh họa. Mục Tiến độ & kết quả chứa hai nghiên cứu độc lập; các route AUC cũ vẫn truy cập được. Thiết lập qua nút bánh răng, giờ UTC+07:00. Tái dựng từ ảnh tổng quan; các trang khác kế thừa giao diện, chưa có ảnh tham chiếu riêng. Không thay thuật toán, dữ liệu hoặc API. Kiểm thử DOM giả lập kiểm tra render và route, không phải kiểm tra ảnh chụp trình duyệt.


## GitHub Pages (bản xem thử)
Xem [cách bật GitHub Pages](docs/GITHUB-PAGES.md). Workflow chỉ phát hành giao diện và ca giả lập ở chế độ chỉ đọc, không chứa hoặc lưu hồ sơ thật; bản máy chủ riêng tư giữ nguyên.


## Supabase lưu trữ riêng
Xem [kích hoạt tài khoản và lưu trữ](docs/SUPABASE-LIVE.md). Bản Pages dùng đăng nhập để mở kho, không lưu hồ sơ bệnh nhân trên GitHub.


## Tiến độ tự cập nhật
Xem [cơ chế cập nhật kết quả](docs/PROGRESSIVE-RESULTS.md). Kết quả và bản thảo tính từ hồ sơ đã lưu khi mở phân hệ, giữ riêng hai nghiên cứu.
