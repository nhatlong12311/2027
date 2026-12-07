# Kế hoạch phân tích nghiên cứu vancomycin AUC – ICU Đồng Nai

**Phiên bản phương pháp:** 1.1.0, chuẩn bị cho báo cáo năm 2027; rà soát ngày 07/12/2026.  
**Nguồn xây dựng:** đề cương `de-cuong-vancomycin-auc-icu-dong-nai.docx` do chủ nhiệm cung cấp.  
**Giai đoạn lấy dữ liệu:** các đợt điều trị bắt đầu từ **01/01/2025 đến 30/11/2026**, tính theo giờ Việt Nam. Năm 2027 là năm thực hiện và báo cáo; không tự đổi quần thể sang các ca điều trị năm 2027.

Đây là nghiên cứu hồi cứu, đơn trung tâm về mức phơi nhiễm vancomycin ban đầu và khả năng dự báo của các phương trình độ thanh thải. Kế hoạch này phải được nhóm nghiên cứu rà soát, bổ sung các thông tin hành chính còn thiếu và khóa trước khi phân tích chính. Khóa trong ứng dụng ghi nhận phiên bản; không thay thế phê duyệt khoa học hoặc đạo đức. Ma trận truy vết 39 yêu cầu ở `public/protocol-content.js` nối từng mục đề cương với tính toán, biểu mẫu và báo cáo; đó là đặc tả nghiệm thu, không phải xác nhận đã thu thập hay duyệt dữ liệu thực.

## 1. Câu hỏi và đại lượng cần ước tính

| Cấu phần | Phân tích chính | Phân tích phụ |
| --- | --- | --- |
| Mức phơi nhiễm ban đầu | Tỷ lệ dưới đích, đạt đích và vượt đích của AUC24,TDM tại TDM đầu tiên | AUC24,TDM liên tục; AUC24,ss; thông số PK; AUC0–24/AUC24–48 tái dựng khi đủ lịch sử |
| Dự báo tiên nghiệm | AUC24 dự báo từ liều duy trì/CL phương trình, so với AUC24,ss cá thể | Thay tham chiếu bằng AUC24,TDM; đối chiếu kết quả phần mềm Bayesian ngoài nếu đã nhập đầy đủ nguồn |

Phân loại AUC: **<400**, **400–600**, **>600 mg·h/L**; hai biên 400 và 600 thuộc nhóm đạt đích. Đích được dùng theo giả định MIC bằng 1 mg/L. Không suy luận rằng đạt đích đồng nghĩa thành công lâm sàng, đặc biệt khi không xác định nhiễm MRSA nghiêm trọng [1].

AUC24,TDM là giá trị quy đổi từ khoảng liều lấy mẫu theo phép xấp xỉ của đề cương. AUC24,ss là phơi nhiễm ổn định suy ra từ liều/CL. Không gọi hai đại lượng này là AUC đo trực tiếp hoặc tiêu chuẩn vàng.

## 2. Quần thể và sơ đồ chọn mẫu

Mỗi bệnh nhân chỉ đóng góp **đợt điều trị đủ tiêu chuẩn đầu tiên và một cặp TDM đầu tiên**. Mã nghiên cứu phải nhất quán để tránh nhập trùng; bảng đối chiếu danh tính được giữ riêng tại bệnh viện.

Quần thể chính gồm người từ 18 tuổi, ở ICU lúc bắt đầu vancomycin và lúc TDM, truyền ngắt quãng, có lịch sử dùng thuốc đầy đủ, SCr nền trong 24 giờ trước liều đầu và cặp đỉnh–đáy hợp lệ sau liều 3 hoặc 4. SCr quanh TDM phải đủ để xác định chức năng thận ổn định.

Loại khỏi quần thể chính và phân tích mở rộng nếu có truyền liên tục; lọc máu ngắt quãng/CRRT/lọc màng bụng/thay huyết tương/ECMO trong 48 giờ trước liều đầu đến mẫu đáy; vancomycin IV trong 7 ngày trước đó; thay đổi liều duy trì/khoảng cách liều; bỏ liều hoặc chậm hơn 2 giờ; có thai; bỏng ≥20% diện tích cơ thể; cắt cụt chi lớn; cặp mẫu không hợp lệ hoặc thiếu dữ liệu thiết yếu. Ghi rõ phạm vi thời gian khi trả lời các câu hỏi sàng lọc.

Chức năng thận không ổn định, chưa đánh giá được độ ổn định, hoặc lấy mẫu sau liều 2/từ liều 5 trở đi được phân vào **nhóm phân tích độ nhạy**, nếu các điều kiện còn lại hợp lệ. Không tự đưa bệnh nhân lọc máu/ECMO vào nhóm này.

Phân biệt hồ sơ chưa hoàn chỉnh, hồ sơ bị loại, hồ sơ chỉ dùng cho độ nhạy, hồ sơ đủ điều kiện chính và hồ sơ cần kiểm tra. Trường trống không có nghĩa là “không”. Sơ đồ chọn mẫu phải ghi số đã sàng lọc, số có TDM, số chưa đủ thông tin, số bị loại, số chính và số mở rộng. Một hồ sơ có thể có nhiều lý do; khi cộng thành sơ đồ không trùng lặp cần quy tắc ưu tiên lý do và ghi rõ quy tắc đó.

## 3. Chuẩn hóa thời gian, đơn vị và chức năng thận

Ngày giờ nhập không kèm múi giờ được hiểu là **UTC+07:00**. Luôn ghi ngày cùng giờ để xử lý truyền qua nửa đêm. Lưu cả giờ thực hiện và nguồn giờ; không dùng giờ y lệnh như thể là giờ thực tế.

SCr nhập bằng mg/dL hoặc µmol/L; đổi µmol/L sang mg/dL bằng cách chia 88,4. Không nâng SCr thấp lên một ngưỡng mặc định. Nồng độ vancomycin dùng mg/L, liều mg, cân nặng kg, chiều cao cm, khoảng thời gian giờ, CL L/giờ.

CrCl Cockcroft–Gault = `(140 − tuổi) × cân nặng / (72 × SCr)`; nhân 0,85 nếu nữ. Phân tích chính dùng cân nặng thực tế và SCr gần liều đầu nhất trong **24 giờ trước liều đầu**. Các dự báo tiên nghiệm không sử dụng SCr sau dùng thuốc hoặc nồng độ vancomycin.

Phân nhóm CrCl: <30; 30 đến <60; 60 đến <130; ≥130 mL/phút. Gọi nhóm cuối là **ARC ước tính**, không khẳng định ARC đo được.

Đánh giá ổn định từ SCr nền qua các lần xét nghiệm đến SCr gần mẫu đáy nhất trong ±24 giờ. Cần ít nhất hai thời điểm xét nghiệm khác nhau, gồm một lần sau liều đầu; không dùng lại duy nhất SCr nền để kết luận ổn định khi TDM được thực hiện sớm. Không ổn định nếu tăng ≥0,3 mg/dL trong 48 giờ hoặc ≥1,5 lần nền; hoặc giảm ≥0,3 mg/dL/≥33% theo định nghĩa vận hành của đề cương. Điều kiện tăng 0,3 phải kiểm tra khoảng cách thời gian; không áp dụng ngưỡng 48 giờ cho hai mẫu xa nhau hơn. Nếu thiếu SCr quanh TDM thì ghi “chưa đánh giá được”, không coi là ổn định. Đây không phải bộ đánh giá đầy đủ AKI theo KDIGO vì không có tiêu chí nước tiểu.

## 4. Cặp TDM và quy ước khoảng liều

Cặp mẫu chính phải đáp ứng đồng thời:

- Đỉnh lấy từ 1 đến 2 giờ sau **kết thúc** truyền.
- Đáy lấy trong 60 phút trước lần truyền kế tiếp và trước khi lần truyền đó bắt đầu.
- Hai mẫu trong cùng khoảng liều, cách nhau ít nhất 4 giờ; đỉnh lớn hơn đáy, cả hai dương và trong giới hạn định lượng thực tế của xét nghiệm.
- Liều, giờ truyền và giờ lấy mẫu được xác định; xác nhận đầy đủ toàn bộ lịch sử từ liều đầu.

**Quy ước triển khai được làm rõ:** AUC24,TDM dùng khoảng liều **thực tế** từ bắt đầu liều được lấy mẫu đến bắt đầu liều kế tiếp. Ngoại suy Cmin và hệ số `24/khoảng liều` phải dùng cùng khoảng thực tế này. Tổng liều duy trì/ngày và AUC24,ss dùng khoảng liều **được kê**. Lưu cả hai khoảng, hiển thị sai lệch và không hòa trộn trong cùng công thức. Đây là làm rõ phương pháp cần được chủ nhiệm chấp thuận khi khóa kế hoạch.

Phân tích mẫu đỉnh “60 ±15 phút” trên quần thể chính là **giao của 45–75 phút với tiêu chuẩn đỉnh 60–120 phút, tức 60–75 phút**. Mẫu 45–<60 phút không được đưa vào quần thể chính hoặc độ nhạy này. Báo cáo ghi rõ giao của hai điều kiện để tránh hiểu là đã phân tích toàn bộ khoảng 45–75 phút. Nếu muốn một phân tích mở rộng 45–75 phút, phải đặt tên riêng và bổ sung kế hoạch trước khóa.

## 5. Tính dược động học

Giả định một ngăn, thải trừ bậc nhất, thông số không đổi trong giai đoạn đánh giá, không có thuốc tồn dư trước đợt điều trị. Với đỉnh `C1` tại `t1`, đáy `C2` tại `t2`:

```text
ke = ln(C1/C2)/(t2 − t1)
t½ = ln(2)/ke
Cmax = C1 × exp[ke × (t1 − giờ kết thúc truyền)]
Cmin = C2 × exp[−ke × (giờ bắt đầu liều kế tiếp − t2)]
AUC24,TDM = [Tinf × (Cmax + Cmin)/2 + (Cmax − Cmin)/ke] × 24/τ_thực_tế
```

Pha truyền dùng hình thang và Cmin cuối khoảng thay cho nồng độ trước liều: **đây là phép xấp xỉ có giả định gần ổn định**, không phải tích phân chính xác khi chưa ổn định.

Với mỗi liều đã truyền xong trước mẫu đỉnh, có lượng `Di`, thời gian truyền `Ti`, giờ kết thúc `ei`:

```text
Si = (Di/Ti)/ke × (1 − exp[−ke × Ti]) × exp[−ke × (t1 − ei)]
Vd = tổng(Si)/C1
CL_cá_thể = ke × Vd
Liều_duy_trì_ngày = liều_duy_trì × 24/τ_kê_đơn
AUC24,ss = Liều_duy_trì_ngày/CL_cá_thể
```

Nguyên lý chồng chất phải dùng toàn bộ liều trước đỉnh, kể cả liều nạp. Liều truyền dở khi lấy mẫu, truyền chồng lấn, thiếu liều hay lịch sử không xác định phải được kiểm tra trước tính toán.

AUC0–T tái dựng theo cân bằng khối lượng `(lượng thực truyền đến T − Vd × C(T))/CL`, với C(T) từ chồng chất và tính cả phần liều đã truyền nếu T nằm trong một lần truyền. Chỉ xuất AUC0–24/AUC24–48 khi lịch sử thực tế đã được xác nhận đầy đủ tới mốc tương ứng. Không tự giả định các liều chưa ghi là đã được dùng. Kết quả là thăm dò theo giả định PK không đổi, không phải đo trực tiếp.

Gần ổn định nếu thời gian từ liều đầu đến đỉnh ≥4 lần t½ **hoặc** `|AUC24,TDM − AUC24,ss|/AUC24,ss ≤10%`. Ghi cờ rà soát nếu t½<2 hoặc >60 giờ, Vd<0,2 hoặc >2,5 L/kg; không tự loại vì chỉ vượt khoảng tham khảo.

## 6. Dự báo và tiêu chí so sánh

Danh sách cố định: Rodvold, Llopis-Salvia, Goti. Phân tích chính dùng quy ước CG thống nhất của nghiên cứu; tên hiển thị phải nêu đây là **phiên bản phương trình CL thích nghi**, không phải tái tạo toàn bộ mô hình gốc. Công thức, nguồn và các phần chưa xác minh được ghi tại [NGUON-VA-PHAM-VI.md](NGUON-VA-PHAM-VI.md).

`AUC_dự_báo = Liều_duy_trì_ngày/CL_dự_báo`; `PE% = 100 × (dự_báo − tham_chiếu)/tham_chiếu`.

| Chỉ số | Quy tắc |
| --- | --- |
| MDPE | Trung vị PE%; chấp nhận từ −20% đến +20% |
| MDAPE | Trung vị trị tuyệt đối PE%; chấp nhận ≤30% |
| F20/F30 | Tỷ lệ có trị tuyệt đối PE≤20%/≤30%; chấp nhận ≥35%/≥50% |
| Hỗ trợ | MPE, MAPE, RMSE đơn vị mg·h/L và RMSE phần trăm; phân loại đúng; kappa trọng số tuyến tính |

Báo cáo cả bốn tiêu chí và khoảng tin cậy, không chỉ một điểm xếp hạng. Các ngưỡng quy ước không bảo đảm an toàn kê đơn. Không chọn thêm/bớt phương trình theo kết quả tốt hay xấu.

## 7. Thống kê và cỡ mẫu

Biến liên tục: n có dữ liệu, trung bình/SD, trung vị/tứ phân vị. Biến phân loại: n, mẫu số và tỷ lệ. Không coi giá trị thiếu là 0 hoặc “không”. Tỷ lệ ba nhóm AUC, F20, F30 và phân loại đúng có KTC 95% Wilson.

Bootstrap ở **cấp bệnh nhân**, 2.000 lần, hạt giống được ghi trong báo cáo, cho MDPE/MDAPE/RMSE. Các so sánh trên cùng bệnh nhân phải giữ cặp, không bootstrap hai phương trình riêng rồi trừ các khoảng tin cậy.

Kappa dùng trọng số **tuyến tính** cho thứ tự dưới/đạt/vượt và bảng 3 ×3. Nếu mẫu suy biến không ước lượng được thì trả về không xác định, không ép bằng 0 hoặc 1.

Bland–Altman trên `d = ln(dự_báo/tham_chiếu)`; tỷ số chệch `exp(trung bình d)` và LoA 95% `exp(trung bình d ±1,96 × SD d)`. Khoảng chấp nhận đặt trước 0,80–1,25. **Từ phiên bản 1.1.0, KTC LoA dùng phương pháp tham số chính xác Carkeet (2015): cặp LoA theo Bảng 2 là kết quả chính; KTC của từng LoA theo Bảng 1 được cung cấp bổ sung.** Độ bao phủ quần thể p=0,95; KTC 95% dùng các mức gamma 0,025 và 0,975. Hệ số chính xác dùng phân vị chuẩn Φ⁻¹(0,975), còn vị trí LoA giữ 1,96 theo đề cương. Hệ số được tính bằng tích phân số và tìm nghiệm, không tra nội suy hoặc dùng bootstrap LoA thay thế.

“Chính xác” ở đây là **chính xác theo mô hình tham số**, với giả định các hiệu số log độc lập và phân phối chuẩn. Chẩn đoán phân phối log-hiệu số, cỡ mẫu và ngoại lệ phải được xem cùng biểu đồ; kiểm định phân phối chỉ là hỗ trợ, không tự xác nhận giả định. Khi n<2 không xuất KTC; SD quan sát bằng 0 phải có cờ riêng, không kết luận sai số trong quần thể bằng 0. Kiểm tra chệch tỷ lệ bằng hồi quy hiệu số log theo trung bình log. KTC bootstrap phân vị của LoA ở bản 1.0 đã được thay, không gọi lại là Carkeet.

So sánh ba nhóm AUC bằng Kruskal–Wallis hoặc ANOVA phù hợp; biến phân loại dùng Chi bình phương hoặc Fisher khi cần. So sánh trị tuyệt đối PE bằng Wilcoxon dấu hạng; F20, F30 và phân loại đúng/sai bằng McNemar mid-p. Hiệu chỉnh Holm trong từng họ so sánh ba phương trình. Ghi đúng biến thể kiểm định, xử lý đồng hạng và số cặp hợp lệ. Không hiển thị p khi phương pháp chưa được thực thi hoặc điều kiện tính không đạt.

Liên hệ giữa liều đầu mg/kg và phơi nhiễm sớm dùng tương quan Spearman như phân tích thăm dò trên các ca đủ lịch sử liều. Khi n≤9, p hai phía được tính bằng hoán vị toàn bộ n! cách ghép, lấy hai lần đuôi nhỏ hơn và bao gồm đồng hạng; khi n≥10, p dùng xấp xỉ t và ghi rõ phương pháp. Nếu một biến không có biến thiên hoặc không đủ cặp, báo không ước lượng được và lý do, không thay bằng rho=0 hay một p giả định.

Mô hình chính dự kiến: `ln(AUC24,TDM)` theo `ln(liều duy trì mg/kg/ngày)`, `ln(CrCl nền)`, liều đầu mg/kg, thời gian đến TDM, vận mạch và thở máy. Biến được xác định trước; không chọn biến tự động theo p. Giới hạn khoảng một tham số trên 15 ca đầy đủ; kiểm tra đa cộng tuyến (VIF), phần dư và quan hệ phi tuyến. Sai số chuẩn HC3 được dùng để giảm phụ thuộc giả định phương sai đồng nhất; HC3 không sửa được quan hệ sai dạng, nhiễu hay sai số tham chiếu. Tác động được chuyển thành phần trăm thay đổi AUC với KTC 95%, ghi rõ bước tăng (10% liều/CrCl, 5 mg/kg liều đầu, 12 giờ TDM).

**Dưới 97 ca hợp lệ:** theo đề cương chỉ mô tả và đơn biến; đây là cỡ mẫu định hướng độ chính xác, không phải ngưỡng chứng minh chất lượng. Logistic đa danh mục là phân tích phụ, nhóm đạt đích làm tham chiếu. Điều kiện nhóm nhỏ nhất ≥20 là điều kiện ban đầu; với sáu biến đặt trước và quy tắc ít nhất 10 ca của mỗi nhóm kết cục trên một biến, bản triển khai yêu cầu tối thiểu 60 ca ở mỗi nhóm cho mô hình sáu biến. Không tự rút biến theo p để vượt qua cổng cỡ mẫu, không fit khi phân tách hoặc ma trận suy biến. Nếu cần mô hình phạt cho mẫu nhỏ, phải xác định phương pháp, hệ số phạt và cách suy luận trong bổ sung SAP; ứng dụng không gọi mô hình không phạt là penalized. Kết quả chưa thực hiện phải có trạng thái và lý do.

Cỡ mẫu cho tỷ lệ dùng p=0,5, sai số tuyệt đối 0,10 và Z=1,96, cho n làm tròn lên 97; dự kiến thu toàn bộ 110–150 ca nếu khả thi. Cỡ mẫu cho tương đồng **Lu 2016** là vấn đề lập kế hoạch khác với **Carkeet 2015**: Lu cần độ chệch/SD từ tập thí điểm 10–20 hồ sơ chọn trước, giới hạn chấp nhận và công suất mong muốn. Bộ lập kế hoạch dùng phương trình 5 của Lu dựa trên **KTC Bland–Altman xấp xỉ** để tìm n nguyên nhỏ nhất; đây **không phải công suất của KTC Carkeet chính xác**. Không lấy kết quả hậu nghiệm toàn bộ mẫu rồi tuyên bố đó là tính cỡ mẫu tiên nghiệm. Danh sách mã thí điểm, tham số và ngày khóa phải được giữ; nếu số liệu thí điểm không đủ hoặc dự kiến LoA nằm ngoài giới hạn chấp nhận, phải báo trạng thái thay vì đưa một n có vẻ hợp lệ.

## 8. Độ nhạy, thiếu dữ liệu và kiểm soát chất lượng

Các phân tích đặt trước: chỉ gần ổn định; mở rộng nhóm thận không ổn định/chưa rõ hoặc lấy mẫu ngoài liều 3–4; đổi tham chiếu AUC; thay cân nặng trong CG; quy ước nguồn gốc phương trình khi xác minh đủ; mẫu đỉnh 60–75 phút. **Đổi AUC phải áp dụng cho cả hai mục tiêu**: với mục tiêu 1, lặp phân loại, so sánh ba nhóm và hồi quy theo AUC24,ss; với mục tiêu 2, tính lại sai số dự báo theo AUC24,TDM. Phân tầng theo CrCl, BMI, vận mạch và gần ổn định; bảng phân nhóm gồm các chỉ số dự báo và KTC, không chỉ số lượng bệnh nhân. Mỗi bảng ghi đúng n; không so sánh tỷ lệ giữa các tập mẫu khác nhau như thể là dữ liệu ghép cặp.

Độ nhạy cân nặng ở người có chiều cao: TBW nếu BMI<18,5; IBW nếu BMI 18,5–<25; AdjBW=`IBW+0,4 × (TBW−IBW)` nếu BMI≥25. Công thức IBW/BSA cụ thể của phần mềm phải được ghi cùng phiên bản; không gán chiều cao thiếu để tạo kết quả.

Không gán giá trị thay thế cho nồng độ, AUC tham chiếu hoặc chiều cao. Báo cáo thiếu từng biến; với biến giải thích thiếu <5% dùng ca đầy đủ; từ 5% cân nhắc gán nhiều lần cùng nhà thống kê, đối chiếu ca đầy đủ. Ứng dụng không được tự điền giá trị trung bình rồi báo như dữ liệu quan sát.

Thí điểm 10–20 hồ sơ. Kiểm tra độc lập ngẫu nhiên ít nhất 10% hồ sơ; lưu tập mã tại thời điểm rút mẫu, hạt giống, ngày chọn, người thu thập/người kiểm tra, ngày kiểm tra, các trường sai khác và cách giải quyết. Mẫu được chọn không đồng nghĩa đã kiểm tra; đã nhập tên người kiểm tra không đồng nghĩa bất đồng đã giải quyết. Báo cáo số phải kiểm, số đã kiểm, số có sai khác, mẫu số của tỷ lệ sai lệch và số còn chưa xử lý. Khi quần thể nhập liệu thay đổi, cần chỉ rõ mẫu chọn có còn phủ đủ 10% hay không. Sửa dữ liệu phải có dấu vết phiên bản; khóa dữ liệu và phiên bản phân tích trước xuất bản cuối. Dữ liệu mẫu minh họa có nhãn riêng và không tham gia phân tích thật.

Theo dõi AKI là mô tả bổ sung khi dữ liệu cho phép. Lưu ngày kết thúc vancomycin, mốc đã theo dõi, xác nhận đầy đủ và xét nghiệm creatinin. Không có tăng SCr trong dữ liệu thiếu không được phân loại thành “không AKI”. Không dùng dữ kiện sau ngừng điều trị như thể diễn ra trong thời gian dùng thuốc. Tiêu chí creatinin không bao gồm tiêu chí nước tiểu, và AKI trong điều trị không tự được quy kết do vancomycin.

## 9. Bản thảo tự động và điều kiện hoàn thành

Phần mềm điền bảng, biểu đồ, số đếm, mô tả số liệu, kết quả thống kê đã thực thi và đoạn diễn giải có điều kiện vào **bản thảo sáu chương theo đề cương**, gồm viết tắt, tổng quan tài liệu, phương pháp, Bảng 4.1–4.11, các bảng bổ sung, bàn luận, sản phẩm/kiến nghị, thư mục và phiếu thu thập. Phần còn thiếu ghi rõ “chưa có/chưa xác minh/chưa thực hiện”. Không tự tạo tác giả, số phê duyệt đạo đức, kết cục lâm sàng, p, dữ liệu bị loại, bằng chứng ngoại kiểm hay kết luận phù hợp của mô hình.

Bàn luận gắn với số liệu hiện có, mẫu số, KTC và kết quả độ nhạy; bao phủ thực hành liều, tỷ lệ đạt đích, chức năng thận, liều đầu và phơi nhiễm sớm, từng phương trình, ứng dụng và hạn chế. Bảng y văn ghi rõ quần thể, n, phương pháp, đích, thời điểm và nguồn. Không so sánh định lượng một tỷ lệ AUC/MIC >400 như thể là tỷ lệ AUC 400–600; không kiểm định chéo nghiên cứu chỉ từ phần trăm đã công bố. Trạng thái nguồn và giới hạn so sánh nằm trong `public/protocol-content.js` và [tài liệu nguồn](NGUON-VA-PHAM-VI.md).

Trước nghiệm thu cần xác nhận: phê duyệt khoa học/đạo đức; thí điểm; nguồn và phương trình; khóa kế hoạch; kiểm tra độc lập; khóa dữ liệu; tái lập phân tích; rà soát STROBE/RECORD; chủ nhiệm duyệt nội dung. Bản thảo tự động là đầu ra để nhóm tác giả kiểm tra, không phải bằng chứng nghiên cứu đã hoàn tất.

## 10. Công cụ, tái lập và sản phẩm

Phép tính chính và thống kê chạy bằng JavaScript trong phiên bản đã khóa. Các phép tính số học chủ chốt được đối chiếu bằng ca độc lập và tham chiếu SciPy; việc đó là kiểm tra triển khai, không phải thẩm định lâm sàng hoặc một lần chạy R/SPSS. Báo cáo phải ghi đúng môi trường thực sự sử dụng. Đề cương dự kiến Excel và R/SPSS; thay môi trường tính phải được công khai trong phương pháp, không giữ tên phần mềm chưa sử dụng.

Workbook Excel đối chiếu PK độc lập bổ sung cho app cho phép nhập **một ca với lịch sử tối đa 500 liều** và xem công thức. Các công thức đã được kiểm tra qua Artifact engine, xuất/đọc lại XLSX và ba ca độc lập gồm liều nạp, chưa ổn định và liều đều kéo dài với tham chiếu tích phân ODE; chưa kiểm tra trong ứng dụng Excel desktop. Đây không phải workbook tự nạp toàn bộ bộ dữ liệu nghiên cứu hay bộ thống kê thay thế app. CSV là dữ liệu dạng bảng để kiểm tra/trao đổi; JSON giữ cấu trúc và cài đặt để tái lập; Word/HTML là bản thảo được kết xuất. Bộ dữ liệu bệnh nhân mã hóa được giữ trong môi trường được phân quyền, không đưa vào kho mã công khai.

| Đầu ra theo đề cương | Nội dung phải xuất |
| --- | --- |
| Hình 4.1 | Tổng ICU dùng vancomycin, có TDM, nguyên nhân loại, nhóm chính/độ nhạy; nguồn và mức xác nhận mẫu số |
| Bảng 4.1–4.3 | Nhân khẩu/lâm sàng, sử dụng thuốc, TDM và thông số PK, số có dữ liệu |
| Bảng 4.4–4.5 | Ba nhóm AUC với Wilson, phân nhóm CrCl và liều đầu |
| Bảng 4.6–4.8 | So sánh nhóm, OLS và logistic đa danh mục, hoặc trạng thái không đủ điều kiện |
| Bảng 4.9–4.11 | Toàn bộ chỉ số dự báo, phân nhóm CrCl, tham chiếu phụ và độ nhạy |
| Bảng bổ sung | Nhầm lẫn 3×3, đáy×AUC, ghép cặp/Holm, BMI/vận mạch/gần ổn định, thiếu dữ liệu, chọn/loại, chất lượng và AKI |
| Biểu đồ | Phân bố AUC; AUC theo CrCl/liều đầu; AUC–CrCl; dự báo–tham chiếu; log Bland–Altman; PE–CrCl |
| Chương 5–6 | Bàn luận theo kết quả và nguồn đã kiểm chứng, kết luận hai mục tiêu, sản phẩm và đề xuất có điều kiện |
| Phụ lục | P1/P2, định nghĩa biến/công thức, nguồn và phiên bản phân tích |

## 11. Kiểm tra trước khi gọi là bản cuối

- Đủ tổng sàng lọc có nguồn; mỗi bệnh nhân/đợt chỉ đóng góp đúng một lần; số chọn/loại khớp giữa bảng và hình.
- Đủ phương pháp xét nghiệm, giới hạn định lượng, quy trình bệnh viện, nguồn giờ thực hiện thuốc và lịch sử liều.
- Danh sách phương trình, quần thể, tiêu chí chấp nhận và quy ước thời gian đã khóa; biến thể gốc chưa xác minh có trạng thái riêng.
- Đã kiểm tra độc lập ngẫu nhiên đủ 10%, xử lý sai khác và giữ dấu vết; đã khóa dữ liệu và ghi phiên bản phân tích.
- Bảng thống kê ghi đúng n, đơn vị, KTC, phương pháp; không có p/OR/kết luận cho phân tích không ước lượng được.
- KTC LoA ghi Carkeet theo cặp/từng giới hạn đúng vai trò; cỡ mẫu Lu ghi rõ tập thí điểm và giả định, không lẫn với KTC.
- Tỷ lệ y văn dùng đúng đích, thời điểm và phương pháp; không gọi phương trình nội bộ là Bayesian; bàn luận giữ giới hạn quan sát.
- Tác giả xác nhận số/ngày phê duyệt, rà STROBE/RECORD, nội dung chuyên môn và hình thức trước nộp/nghiệm thu.

## Tài liệu dẫn trong kế hoạch

1. Rybak MJ và cs. Therapeutic monitoring of vancomycin for serious MRSA infections. *Am J Health Syst Pharm*. 2020;77:835–864. [doi:10.1093/ajhp/zxaa036](https://doi.org/10.1093/ajhp/zxaa036). Các nguồn phương trình và trạng thái xác minh được liệt kê trong tài liệu nguồn đi kèm.
2. Carkeet A. Exact parametric confidence intervals for Bland–Altman limits of agreement. *Optom Vis Sci*. 2015;92(3):e71–e80. [doi:10.1097/OPX.0000000000000513](https://doi.org/10.1097/OPX.0000000000000513).
3. Lu MJ và cs. Sample Size for Assessing Agreement between Two Methods of Measurement by Bland–Altman Method. *Int J Biostat*. 2016;12(2). [doi:10.1515/ijb-2015-0039](https://doi.org/10.1515/ijb-2015-0039).
