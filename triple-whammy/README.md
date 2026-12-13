# Triple Whammy ngoại trú · PharmaDesk 2027
Nguồn: đề cương v1.4 ngày 13/12/2026 do người dùng cung cấp. Thư mục và kho dữ liệu độc lập hoàn toàn với auc-research và nghiên cứu ngừng sớm ở thư mục gốc. Website Pages /2027/ngoai-tru/ chỉ minh họa; /2027/ giữ nguyên Vancomycin.

## Sổ trống trên máy tính tại cơ sở

1. Trên máy được duyệt, mở [trang tải sổ trống](https://nhatlong12311.github.io/2027/ngoai-tru/nhap-lieu/) rồi chọn **Tải ứng dụng nhập liệu**. Mở tệp HTML vừa tải bằng Edge hoặc Chrome. Trang công khai chỉ có nút tải và hướng dẫn.
2. Chọn **Tạo sổ mới**, điền mã người nhập, đặt mật khẩu từ 12 ký tự và chọn **Tạo sổ trống**. Lưu tệp mới có đuôi `.twdb` trong thư mục nội bộ được phép, ngoài các thư mục đồng bộ. Sổ khởi tạo có 0 hồ sơ. Điền tham chiếu phê duyệt đạo đức thực tế trước khi nhập hồ sơ. Người dùng chịu trách nhiệm đối chiếu phê duyệt và phạm vi được phép lưu tại cơ sở.
3. Trong **Nhập hồ sơ**, dùng mã nghiên cứu đã giả danh, chọn **Lưu dòng mới** rồi thêm lượt khám và các bảng liên quan. Giữ bảng nối mã riêng. **Nhập từ HIS** cho phép nạp bộ 9 tệp vào sổ trống hoặc bổ sung CSV theo mẫu chuẩn hóa (tối đa 15 MB mỗi lần). Đối chiếu số dòng trên màn hình xem trước rồi xác nhận ghi.
4. Lưu từng dòng. Ở chế độ ghi trực tiếp, chờ thông báo đã ghi và đọc lại tệp. Nếu dùng chế độ tải xuống, kiểm tra nơi lưu sau mỗi lần ghi và giữ đúng bản mới nhất. Dùng **Sao lưu** với tên khác, kiểm tra mở lại bản sao và bảo quản mật khẩu riêng theo quy định của cơ sở. Mất mật khẩu sẽ không có cách đặt lại. Ứng dụng khóa sau 15 phút không thao tác, mọi thay đổi chưa lưu sẽ mất.
5. Lần sau mở lại tệp HTML, chọn **Mở sổ**, nhập mã người nhập và mật khẩu, chọn **Mở sổ đã lưu** rồi chọn đúng tệp `.twdb`. Chỉ một người nhập trên một máy tại một thời điểm.

Sổ mã hóa cục bộ (AES-GCM 256, PBKDF2-SHA256, 600.000 vòng), tối đa 64 MiB. Không đồng bộ, không gửi tệp qua mạng, không lưu dữ liệu nghiên cứu trong bộ nhớ lưu trữ của trình duyệt. Mã người nhập do người dùng khai báo. Sổ phục vụ nhập và kiểm tra số đếm gộp, chỉ nhận kết quả tổng hợp V1/V2 đã đối chiếu. Quy trình phân quyền, làm mù, khóa dữ liệu và phân tích chính thức vẫn cần hệ thống cơ sở đã được duyệt. Không đưa sổ hoặc dữ liệu nghiên cứu lên GitHub.

## Tự cập nhật kết quả và bàn luận

Mở **Kết quả & bàn luận** trong sổ HTML. Ứng dụng dựng lại bản thảo từ dữ liệu đã lưu khi xem hoặc xuất. Nếu đã có sổ, mở lại tệp .twdb. [Bản minh họa có ca giả lập](https://nhatlong12311.github.io/2027/ngoai-tru/#ban-thao) hoàn toàn tách khỏi sổ thật. [Tải bộ phân tích ngoại tuyến cho IT](https://nhatlong12311.github.io/2027/ngoai-tru/nhap-lieu/Phan-tich-noi-bo.zip) và xem [hướng dẫn](local/HUONG-DAN.md).

Giai đoạn 0 tính lưu đồ, mốc cỡ mẫu, tỷ lệ xét nghiệm và AKI gộp khi xác định được mẫu số. Bản thảo nêu nguyên nhân chưa thể tính và các điểm có thể gây sai lệch. Phần diễn giải được tạo theo quy tắc từ dữ liệu và bằng chứng đã đối chiếu. Không gửi hồ sơ cho dịch vụ tạo văn bản. Sau phân tích R có kiểm tra nguồn, bản kết quả chỉ đọc bổ sung chẩn đoán ở giai đoạn 3, nguy cơ chính và phụ ở giai đoạn 4, phân tích mở rộng ở giai đoạn 5. Bản thảo ghi tách số đếm thô và ước lượng sau trọng số. Mỗi lần sửa dữ liệu cần chạy lại phân tích R khi muốn báo cáo kết quả hiệu chỉnh. Xuất Word có bảng chỉnh sửa được, CSV và bản in giữ đồ thị. Các bản xuất này chưa mã hóa và chưa che ô nhỏ, chỉ dùng trong phạm vi được phép.

Bằng chứng tham khảo để đối chiếu trong phần bàn luận được trích từ tóm tắt của [Lapi 2013](https://pubmed.ncbi.nlm.nih.gov/23299844/), [Dreischulte 2015](https://pubmed.ncbi.nlm.nih.gov/25874600/) và [Calvo 2023](https://pubmed.ncbi.nlm.nih.gov/36960493/). Tỷ số tốc độ, tỷ số chênh và tỷ số nguy cơ có mẫu số khác nhau. Bằng chứng này không thay cho kết quả từ dữ liệu bệnh viện.

## Thử trực tiếp trên website

1. Mở [sổ ngoại trú](https://nhatlong12311.github.io/2027/ngoai-tru/), chọn **Nhập dữ liệu** rồi **Thử với 3 ca giả lập**. Đối chiếu số ca thiếu nền, xét nghiệm trùng và cảnh báo. Chỉ áp dụng nếu muốn thay bộ giả lập đang xem.
2. Chọn **Tiến độ & kết quả** để xem số đếm gộp. Mục **Bản thảo & xuất** có bản HTML và thống kê JSON.
3. Mở [phiếu xác thực](https://nhatlong12311.github.io/2027/ngoai-tru/forms.html). Chọn **BS1** để xem bản trích có sẵn. Với hồ sơ trích lặp, dùng **TRICH** và **TRICH2** rồi đổi sang **BS1** và **BS2**. Mục trọng tài chỉ hiện khi có chỉ định phân xử.
4. Chọn **PV** để thử phiếu G trên hồ sơ đã có chấp thuận giả lập. Chọn ngày phỏng vấn từ 26/06 đến 06/07/2026 và từ ngày chấp thuận 01/07/2026 trở đi. Thêm từng sản phẩm ngoài đơn ở G9, sau đó chọn **DS** để phân loại. Chọn **QL** để thử B, E và I.

Mỗi thẻ thử có phiên riêng. Tải lại sẽ xóa dữ liệu mới nhập. Không điền thông tin người bệnh thật kể cả ở trường ghi chú. Máy chủ cơ sở chỉ cấp đúng vai trò sau xác thực.


## Đã triển khai
Sáu bảng thô (bệnh nhân, lượt khám, đơn, xét nghiệm, nhập viện, thủ thuật), phiếu rà soát A/B, V1/V2. CSV có khóa, không ghi đè, đối chiếu liên kết; sửa từng dòng. Tính sơ bộ phần A theo ngày chỉ số, rửa trôi, hai đơn trong 180 ngày và phủ gần nhất, trung vị creatinine, tiêu chuẩn loại, đợt đủ đầu tiên, cửa sổ theo dõi đầy đủ, AKI gộp (creatinine ≥1.5 nền, tăng 26.5 trong 48h có giờ thật, N17 nhập viện), cỡ mẫu 215/513. Chỉ số theo nhánh chỉ là số đợt, không hiệu ứng. B đếm ứng viên nguồn, không phải đoàn hệ đủ chuẩn. V1/V2 có sổ phiếu theo vai trò, tách khỏi các bảng tổng hợp cũ. Bản thảo khả thi tự cập nhật. Demo cho thử sửa và mô phỏng mở bảng thô, không phải RR hiệu chỉnh.

## Chưa hoàn thiện / cần nhóm nghiên cứu quyết định
Đã đối chiếu đề cương 1.4, SAP 1.2, biểu mẫu 1.0, nghiên cứu con 1.1 và khung 32 đầu ra 1.0. Xem [ma trận nguồn, kiểm thử và các phần còn thiếu](TRACEABILITY.md). Hạ tầng cơ sở, danh mục bệnh viện, các quyết định SAP và kiểm định độc lập vẫn cần được phê duyệt.

## Lưu trữ
Theo mục 13, dữ liệu nghiên cứu ở máy chủ cơ sở sau phê duyệt, không đẩy lên GitHub hoặc Supabase hiện tại. Pages dùng dữ liệu SIM- trong RAM, không localStorage/API. Không nhập dữ liệu thật. Mã nguồn máy chủ pilot `server.mjs` dùng SQLite độc lập, phiên bản CAS, audit actor, chỉ listen localhost. IT triển khai sau phê duyệt qua reverse proxy TLS xác thực nội bộ: strip các header x-tw-actor/x-tw-proxy-secret của client, inject actor đã xác thực và secret dài ≥32 ký tự, cấu hình TW_DATA_DIR thư mục riêng không web-accessible, TW_PROXY_SECRET, TW_APPROVED_ACTORS danh sách mã, TW_ETHICS_REF, TW_PUBLIC_ORIGIN HTTPS. Node 24. Không có token hoặc dữ liệu bệnh nhân trong repo. Thư mục DB cần được loại khỏi Git, sao lưu mã hóa và kiểm thử bảo mật. Không phải triển khai sản xuất đã chứng nhận. Dữ liệu pilot tối đa 20 MB, tệp 10 MB; cỡ mẫu toàn nghiên cứu hàng chục nghìn người cần pipeline trích HIS phân lô, DB quan hệ và phân tích R đã xác nhận, không dùng nhập từng dòng hoặc snapshot toàn bộ ở quy mô đó. Server chưa được triển khai tại bệnh viện.

## Kiểm thử
`node --test triple-whammy/tests/*.test.mjs` từ root. `node triple-whammy/build.mjs auc-research/dist/pages/ngoai-tru` ghép riêng tài nguyên tĩnh vào artifact Pages hiện tại; không sửa Vancomycin.

Kiểm tra bổ sung: thiếu giờ/nơi xét nghiệm khiến kết cục chưa xác định nếu chưa có bằng chứng AKI khác; không đồng nhất với không xét nghiệm. Bộ nguồn HIS có 7 CSV và 2 JSON. Bộ CSV của sổ nhập tay là bộ riêng. Máy chủ không nhận mã SIM-, từ chối kho Vancomycin, kiểm tra khóa và chống ghi đè; kiểm thử HTTP/SQLite thực tế bằng fixture cách ly. Bản Pages không gọi API, không dùng bộ nhớ bền vững. Sao lưu nội bộ phải lưu tại vị trí được duyệt.

## Bộ phân tích R (mô-đun chính, cần nghiệm thu)
Thêm bảng covariates.csv nhập hiệp biến đã đối chiếu, không tự coi thiếu là không bệnh. Mẫu ZIP tự thêm bảng này; snapshot pilot cũ được bổ sung bảng trống. Dữ liệu chuẩn hóa theo Phần A, không mở dữ liệu theo nhánh ở màn hình khả thi. Máy chủ nội bộ chạy Rscript với jsonlite và mice (chỉ khi thiếu), cấu hình TW_SAP_CONFIG trỏ tới bản sao analysis/sap-config.example.json được phê duyệt. Chưa mặc định m/maxit/seed, danh sách tương tác, ngưỡng bootstrap thành công hoặc phân loại chứng âm/dương. Trước chạy chẩn đoán cần đạo đức, đăng ký, SAP, danh mục, đối chiếu; sau khi khóa dữ liệu và xác nhận chẩn đoán, chạy phân tích. Kết quả gắn hash và phiên bản, không hiển thị bản cũ. Không gửi dữ liệu tới CI, GitHub hoặc Supabase. R dùng logistic PS và OW, saturated weighted risk (tương đương Poisson log và mô hình identity hai nhánh), sandwich stacked score có đạo hàm trọng số, Rubin, ≥1000 bootstrap toàn pipeline (đắt; máy chủ cần đủ tài nguyên), ESS, SMD/VR, phân bố PS, chẩn đoán xét nghiệm/chứng âm/dương và các kết cục phụ. Thiếu biến toàn bộ, mô hình phân kỳ, MICE logged events, thiếu rà soát hoặc chưa đủ theo dõi -> dừng thay vì bịa ước lượng. Liều nền chuẩn hóa, phiên bản CKD-EPI, định nghĩa chứng âm/dương và cửa sổ hiệp biến cần SAP/danh mục; các tham chiếu do người nghiên cứu xác nhận, không phải xác minh pháp lý tự động. Kiểm thử base R kiểm tra cân bằng OW, tương đương GLM, đạo hàm sandwich số và Rubin; chưa xác nhận toàn pipeline MICE, bootstrap lớn trên dữ liệu thật. Đối chiếu trạng thái từng mô-đun ở TRACEABILITY.md. Website Pages chỉ demo. Server pilot giới hạn 20MB và không đủ cho toàn bộ HIS; sử dụng offline runner với file nguồn đã chuẩn hóa trên máy cơ sở hoặc pipeline cơ sở dữ liệu lớn đã nghiệm thu.

Bổ sung: V1 PPV, tỷ lệ AKI trong âm tính có thông tin và V2 ngoài đơn có KTC Wilson, không suy độ nhạy toàn phần. Part B nhận CSV ứng viên tập nguy cơ đã chuẩn hóa/kiểm định độc lập (definition,set_id,patient_id,case,index_date,entry_date,followup_end,first_event,age,sex,background,exposure và toàn bộ b_covariates); chọn tối đa 10 chứng, cho phép ca tương lai làm chứng, loại ca trước chỉ số, bắt cặp ±2 tuổi, giới, năm vào đoàn hệ, dung sai thời gian theo dõi theo SAP bắt buộc; conditional logistic theo B1–B3 và từng nền thuốc. Chưa tự dựng đầy đủ bảng ứng viên B từ HIS, chưa nghiệm thu xử lý phụ thuộc khi lặp chứng. E-value, trọng số nghịch xác suất xét nghiệm ghép OW và bootstrap, kịch bản sai phân loại theo tham số CSV (se1,se0,sp1,sp0,control_contamination) được bổ sung. Không gọi kịch bản là QBA xác suất hoàn chỉnh. Trước kết quả final cần bản chẩn đoán trên cùng hash đoàn hệ; khóa và mã biên bản không đổi hash. Cấu hình SAP/đầu vào B/QBA là tệp nội bộ, không commit. Chưa kiểm thử toàn pipeline R MI/≥1000 bootstrap trên dữ liệu bệnh nhân, chưa triển khai server bệnh viện.

## Đối chiếu SAP 1.2 và biểu mẫu 1.0 ngày 13/12/2026
Đề cương 1.4 nêu thiết kế không đổi so với 1.3. Cập nhật spline tự nhiên bốn nút 5/35/65/95 cố định trên đoàn hệ gốc; nhóm phòng khám dưới 50; mức phân loại thưa yêu cầu bảng gộp có xác nhận; sáu biến liên tục, hai tương tác định trước, năm là phân loại; n_adm ngoài mô hình. Điền khuyết riêng từng nhánh với kết cục, m=max(20, làm tròn lên % có ít nhất một biến thiếu), tham số số vòng lặp cần chốt. Hai vòng bổ sung số hạng mất cân bằng, SMD mẫu số SD chưa trọng số; NC tiền sử AKI refit bỏ prior_aki; mô hình xét nghiệm gồm điều trị, spline tuổi/eGFR/số ngày creatinine, chuyên khoa, lợi tiểu, suy tim, ĐTĐ. NNH chỉ khi KTC RD dương. Nút trùng, mức thưa, rank deficiency, thiếu toàn bộ biến và logged events phải được giải quyết có ghi nhận trước mở kết cục. Phần B chuyển nhóm tham chiếu kết hợp cả hai thuốc nền/không NSAID; mức dưới 5 ca dừng chờ Firth có điều kiện thay vì báo OR không ổn định. Mở V1/V2, B, QBA chỉ khi cấu hình stage5_ref đã xác nhận. Cấu hình còn cần khóa; pipeline MI/độ nhạy đầy đủ chưa nghiệm thu. Giá trị -97/-98/-99 và bảng A1–A8 được chuẩn hóa ở bước nhập, không coi thiếu là 0.

## Form A v1.0: nhập HIS
Nút tải ZIP chứa đúng bảy CSV A1–A7, A0 và A8 JSON. Khóa toàn bộ mã thuốc/ICD trước khi nạp (mảng cờ rỗng chỉ cho mã đã đối chiếu); giữ dữ liệu gốc và nhật ký trích tại cơ sở. CKD-EPI 2021, cửa sổ loại thai kỳ, protein niệu và quy tắc dẫn xuất cần xác nhận; không tự xem mã chưa đối chiếu là không bệnh. Mã thiếu -97/-98/-99 không thành 0. Giá trị phi số cần rà soát, giá trị creatinine ngoài 20–5000 cần xác nhận. A8 cờ ICD: aki, renal_exclusion, pregnancy, acute_illness, indication_<6 mức>, 8 bệnh nền, nc_care, pc_gi; danh mục thuốc gồm group, ingredient, diuretic_class, cox2, quantity_dose_same_unit (nếu được duyệt). Nạp lại bộ nguồn không tự ghi đè V1/V2; phải xác nhận thay nguồn, sao lưu, đối chiếu lại 5%. A0/A8 là bản cấu hình vận hành do nhóm xác nhận, không phải danh mục bệnh viện đã duyệt. Pilot có giới hạn 15 MB nhập web/20 MB kho; chưa đủ quy mô HIS hàng chục nghìn bệnh nhân.

## Cập nhật khung kết quả và triển khai
Danh mục 32 bảng/hình theo bộ khung 1.0, trạng thái và giai đoạn, không điền giả cho ô thiếu. HTML bản thảo nội bộ và JSON kết quả có nguồn phiên bản. QBA 100.000 lần lặp PV/OTC theo SAP và nghiên cứu con, chỉ khi có tệp tham số V1/V2 đã duyệt, không tự suy độ nhạy S3; kết quả là kịch bản. Mô hình gắn hash cấu hình với chẩn đoán, tránh dùng kết quả nếu đổi cấu hình. Xem [hướng dẫn triển khai cơ sở](deploy/README.md). Gói Docker/preflight và công cụ offline có sẵn, chưa chạy trên máy chủ bệnh viện; vẫn còn mô-đun Firth, IPCW/Cox, phân nhóm và V1/V2 phân quyền cần nghiệm thu/hoàn thiện. Không nhập thật vào Pages.

## Đối chiếu khung bảng và hình 1.0

Tên 32 mục, cột và nhãn dòng lấy từ bộ khung do nhóm cung cấp. Dữ liệu hiển thị theo giai đoạn. Bảng trống giữ vị trí và không mang số liệu mẫu. Xem [quy trình nội bộ và các lựa chọn cần duyệt](local/HUONG-DAN.md) và [phạm vi kiểm thử](TRACEABILITY.md). Phải chạy lại bước chẩn đoán sau thay đổi mã, mô hình hoặc dữ liệu. Bản xuất Word nhúng hình tại máy, nội dung S15 do nhóm tự ghi trong Nhật ký. Xác nhận chính sách ô nhỏ trước khi xuất bản.

Từ thư mục gốc kho mã, chạy kiểm thử mở rộng trên môi trường có Node 24, R, jsonlite, mice và survival.

~~~sh
node --test triple-whammy/tests/*.test.mjs
TW_TEST_MICE=1 Rscript triple-whammy/analysis/test-core.R
node triple-whammy/tests/native-run.mjs
~~~

Kiểm thử dùng dữ liệu tổng hợp và tự tạo cấu hình thử trong thư mục tạm. Không dùng cấu hình thử làm quyết định nghiên cứu. Dữ liệu thật, tệp cấu hình và biên bản thuộc máy nội bộ được phê duyệt.
