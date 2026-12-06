# Kế hoạch phân tích nghiên cứu vancomycin AUC – ICU Đồng Nai

**Phiên bản phương pháp:** 1.0, chuẩn bị cho báo cáo năm 2027.  
**Nguồn xây dựng:** đề cương `de-cuong-vancomycin-auc-icu-dong-nai.docx` do chủ nhiệm cung cấp.  
**Giai đoạn lấy dữ liệu:** các đợt điều trị bắt đầu từ **01/01/2025 đến 30/11/2026**, tính theo giờ Việt Nam. Năm 2027 là năm thực hiện và báo cáo; không tự đổi quần thể sang các ca điều trị năm 2027.

Đây là nghiên cứu hồi cứu, đơn trung tâm về mức phơi nhiễm vancomycin ban đầu và khả năng dự báo của các phương trình độ thanh thải. Kế hoạch này phải được nhóm nghiên cứu rà soát, bổ sung các thông tin hành chính còn thiếu và khóa trước khi phân tích chính. Khóa trong ứng dụng ghi nhận phiên bản; không thay thế phê duyệt khoa học hoặc đạo đức.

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

Phân tích mẫu đỉnh “60 ±15 phút” trên quần thể chính được triển khai là **60–75 phút** vì quần thể chính đã yêu cầu ≥60 phút. Mẫu 45–<60 phút không được âm thầm đưa vào quần thể chính. Nếu muốn một phân tích mở rộng 45–75 phút, phải đặt tên riêng và bổ sung kế hoạch trước khóa.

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

Bland–Altman trên `d = ln(dự_báo/tham_chiếu)`; tỷ số chệch `exp(trung bình d)` và LoA 95% `exp(trung bình d ±1,96 × SD d)`. Khoảng chấp nhận đặt trước 0,80–1,25. **Ứng dụng hiện có thể dùng KTC bootstrap phân vị cho LoA; phải ghi rõ đây là xấp xỉ, khác yêu cầu KTC chính xác Carkeet trong đề cương.** Không ghi “chính xác” cho phương pháp bootstrap. Kiểm tra chệch tỷ lệ bằng hồi quy hiệu số log theo trung bình log.

So sánh ba nhóm AUC bằng Kruskal–Wallis hoặc ANOVA phù hợp; biến phân loại dùng Chi bình phương hoặc Fisher khi cần. So sánh trị tuyệt đối PE bằng Wilcoxon dấu hạng; F20, F30 và phân loại đúng/sai bằng McNemar mid-p. Hiệu chỉnh Holm trong từng họ so sánh ba phương trình. Ghi đúng biến thể kiểm định, xử lý đồng hạng và số cặp hợp lệ. Không hiển thị p khi phương pháp chưa được thực thi hoặc điều kiện tính không đạt.

Mô hình chính dự kiến: `ln(AUC24,TDM)` theo `ln(liều duy trì mg/kg/ngày)`, `ln(CrCl nền)`, liều đầu mg/kg, thời gian đến TDM, vận mạch và thở máy. Biến được xác định trước; không chọn biến tự động theo p. Giới hạn khoảng một tham số trên 15 ca đầy đủ; kiểm tra đa cộng tuyến, phần dư và quan hệ phi tuyến. Tác động được chuyển thành phần trăm thay đổi AUC với KTC 95%, ghi rõ bước tăng (10% liều/CrCl, 5 mg/kg liều đầu, 12 giờ TDM).

**Dưới 97 ca hợp lệ:** theo đề cương chỉ mô tả và đơn biến; đây là cỡ mẫu định hướng độ chính xác, không phải ngưỡng chứng minh chất lượng. Logistic đa danh mục là phân tích phụ, chỉ xem xét khi nhóm nhỏ nhất ≥20 và số biến phù hợp; không tự fit khi thiếu cỡ mẫu, phân tách hoàn toàn hoặc ma trận suy biến. Kết quả chưa thực hiện phải có trạng thái và lý do.

## 8. Độ nhạy, thiếu dữ liệu và kiểm soát chất lượng

Các phân tích đặt trước: chỉ gần ổn định; mở rộng nhóm thận không ổn định/chưa rõ hoặc lấy mẫu ngoài liều 3–4; đổi tham chiếu AUC; thay cân nặng trong CG; quy ước nguồn gốc phương trình khi xác minh đủ; mẫu đỉnh 60–75 phút. Phân tầng theo CrCl, BMI, vận mạch và gần ổn định. Mỗi bảng ghi đúng n; không so sánh tỷ lệ giữa các tập mẫu khác nhau như thể là dữ liệu ghép cặp.

Độ nhạy cân nặng ở người có chiều cao: TBW nếu BMI<18,5; IBW nếu BMI 18,5–<25; AdjBW=`IBW+0,4 × (TBW−IBW)` nếu BMI≥25. Công thức IBW/BSA cụ thể của phần mềm phải được ghi cùng phiên bản; không gán chiều cao thiếu để tạo kết quả.

Không gán giá trị thay thế cho nồng độ, AUC tham chiếu hoặc chiều cao. Báo cáo thiếu từng biến; với biến giải thích thiếu <5% dùng ca đầy đủ; từ 5% cân nhắc gán nhiều lần cùng nhà thống kê, đối chiếu ca đầy đủ. Ứng dụng không được tự điền giá trị trung bình rồi báo như dữ liệu quan sát.

Thí điểm 10–20 hồ sơ. Kiểm tra độc lập ngẫu nhiên 10% hồ sơ; ghi người kiểm tra, sai khác và cách giải quyết. Sửa dữ liệu phải có dấu vết phiên bản; khóa dữ liệu và phiên bản phân tích trước xuất bản cuối. Dữ liệu mẫu minh họa có nhãn riêng và không tham gia phân tích thật.

## 9. Bản thảo tự động và điều kiện hoàn thành

Phần mềm có thể điền bảng, biểu đồ, số đếm, mô tả số liệu, kết quả thống kê đã thực thi và đoạn diễn giải có điều kiện. Phần còn thiếu ghi rõ “chưa có/chưa xác minh/chưa thực hiện”. Không tự tạo tác giả, số phê duyệt đạo đức, kết cục lâm sàng, p, dữ liệu bị loại, bằng chứng ngoại kiểm hay kết luận phù hợp của mô hình.

Trước nghiệm thu cần xác nhận: phê duyệt khoa học/đạo đức; thí điểm; nguồn và phương trình; khóa kế hoạch; kiểm tra độc lập; khóa dữ liệu; tái lập phân tích; rà soát STROBE/RECORD; chủ nhiệm duyệt nội dung. Bản thảo tự động là đầu ra để nhóm tác giả kiểm tra, không phải bằng chứng nghiên cứu đã hoàn tất.

## Tài liệu dẫn trong kế hoạch

1. Rybak MJ và cs. Therapeutic monitoring of vancomycin for serious MRSA infections. *Am J Health Syst Pharm*. 2020;77:835–864. [doi:10.1093/ajhp/zxaa036](https://doi.org/10.1093/ajhp/zxaa036). Các nguồn phương trình và trạng thái xác minh được liệt kê trong tài liệu nguồn đi kèm.
