# Nguồn phương pháp, phạm vi và mức xác minh

**Ngày rà soát:** 07/12/2026, chuẩn bị sản phẩm nghiên cứu năm 2027.  
**Đề cương đầu vào:** `de-cuong-vancomycin-auc-icu-dong-nai.docx` do người dùng cung cấp.  
**Quần thể:** người lớn ICU, truyền vancomycin ngắt quãng; đợt điều trị bắt đầu 01/01/2025–30/11/2026. Xem [kế hoạch phân tích](KE-HOACH-PHAN-TICH.md).

## 1. Công cụ này thực hiện nghiên cứu nào?

Công cụ thu thập dữ liệu, kiểm tra tính hợp lệ, ước tính AUC từ cặp đỉnh–đáy và lịch sử dùng thuốc, rồi so sánh AUC dự báo từ các phương trình CL. Đây là **thẩm định phương trình độ thanh thải theo quy ước nghiên cứu**. Việc dùng hệ số lấy từ một bài báo population-PK không tự biến phép tính liều/CL thành phân tích toàn bộ mô hình population-PK hoặc Bayesian.

Không gọi ứng dụng hiện tại là “phần mềm Bayesian đã kiểm định”, “mô hình population-PK mới”, “đã chứng minh chính xác” hay “công cụ kê đơn được phê duyệt”. Có thể nhập kết quả từ một phần mềm Bayesian ngoài để đối chiếu nếu ghi tên phần mềm, phiên bản, mô hình, dữ liệu đầu vào, thời điểm và cách tính AUC. Việc đó vẫn không biến thuật toán nội bộ thành Bayesian.

Một mô-đun Bayesian tương lai cần mô hình cấu trúc đầy đủ, các hiệp biến, phân bố biến thiên giữa bệnh nhân, hiệp phương sai nếu có, sai số quan sát, phương pháp cập nhật hậu nghiệm, kiểm thử số học và thẩm định trên tập độc lập. Các nhóm ngoài ICU, CRRT/ECMO và bệnh nhân chỉ có đáy cần đề cương/phương pháp phù hợp riêng; không áp dụng tự động kết quả của nghiên cứu hiện tại cho họ.

## 2. Danh mục nguồn đã đọc và nội dung xác nhận

| Nguồn | Nội dung đã xác nhận | Mức truy cập và giới hạn |
| --- | --- | --- |
| Rybak 2020 [1] | Đích AUC/MIC 400–600 cho MRSA nghiêm trọng, giả định MIC bằng 1 mg/L; phân biệt Bayesian và phương trình hai nồng độ | Trang chính thức IDSA và bản hướng dẫn AJHP/nguồn tóm tắt chính thức |
| Rodvold 1988 [2] | Phương trình Hình 1: `CL=0,79 × CrCl+15,7`; cả hai clearance có đơn vị mL/phút/1,73 m²; 37 người lớn, CrCl đo 24 giờ | Toàn văn PDF gốc, Hình 1 trang 850, đã đọc; hệ số 15,7 được xác nhận |
| Llopis-Salvia 2006 [3] | Nghiên cứu hai ngăn ở bệnh nhân nặng, 50 bệnh nhân gồm 30 xây dựng/20 thẩm định | Tóm tắt gốc đã đọc; toàn bộ phần phương pháp không truy cập được trong lần rà soát này |
| Guo 2019 [4] | Bảng 2 cho CL Llopis `0,034 × CrCl+0,015 ×WGT`, đơn vị L/giờ, CrCl mL/phút, WGTkg; mô tả CrCl dùng Cockcroft–Gault | Toàn văn nghiên cứu ngoại kiểm gốc, dùng để kiểm tra chéo; không thay thế việc xác minh mọi quy ước của bài 2006 |
| Goti 2018 [5] | Nghiên cứu hai ngăn ở bệnh nhân nội trú có/không thẩm tách; CrCl và tình trạng thẩm tách trong mô hình cuối | Metadata/tóm tắt gốc đã đọc; chưa đọc được toàn bộ bảng hệ số và xử lý dữ liệu của bài gốc |
| Goti erratum 2019 [6] | Có đính chính chính thức cho bài 2018 | Xác nhận metadata/DOI; **chưa đọc được nội dung đính chính** |

Các nguồn triển khai thứ cấp được tìm thấy cho Goti có khác biệt về ngưỡng tuổi để nâng SCr thấp (>60 hoặc >65 tuổi), quy tắc chặn CrCl và một số tham số khác. Không dùng sự đồng thuận của các công cụ trên mạng để đánh dấu toàn văn gốc đã xác minh. Cần đọc bài 2018 và đính chính 2019 trước khi bật biến thể “theo đúng nguồn gốc”.

## 3. Phương trình trong phân tích chính

Phân tích chính làm đúng lựa chọn của đề cương: dùng **Cockcroft–Gault theo cân nặng thực tế, SCr nền không làm tròn**, đơn vị CrCl mL/phút, cho tất cả phương trình. Vì lựa chọn này có thể khác cách xây dựng mô hình gốc, tên báo cáo phải ghi **CG thống nhất / phương trình thích nghi**.

| Phương trình | CL dùng trong nghiên cứu (L/giờ) | Điều phải nói rõ |
| --- | --- | --- |
| Rodvold – CG thống nhất | `(0,79 × CrCl+15,7)×0,06` | Đây là áp dụng thích nghi vào CrCl không chuẩn hóa BSA; không phải phương trình gốc giữ nguyên đơn vị |
| Llopis-Salvia – CG thống nhất | `0,034 × CrCl+0,015 × TBW` | Chỉ dùng phần CL điển hình; không mô phỏng hai ngăn hoặc biến thiên giữa bệnh nhân |
| Goti – CG thống nhất | `4,5 ×(CrCl/120)^0,8` | Bản phương trình của đề cương, không tự chặn CrCl/nâng SCr; chưa xác nhận đủ quy tắc gốc và đính chính |

`AUC24_dự_báo = tổng liều duy trì/ngày / CL`. Giá trị này là phơi nhiễm ổn định tiên nghiệm; không dự báo trực tiếp AUC24 giờ đầu sau liều nạp. Không hiệu chỉnh CL dự báo bằng nồng độ vancomycin trong phân tích tiên nghiệm.

Danh sách phương trình, quy ước hiệp biến, ngưỡng đánh giá, mẫu phân tích và phương pháp KTC phải được khóa trước phân tích chính. Việc sửa hệ số do xác minh nguồn phải tăng phiên bản và giải thích, không lựa chọn theo kết quả có lợi.

## 4. Rodvold theo chuẩn hóa BSA

Hình 1 của bài gốc nêu cả CL vancomycin và CrCl theo **mL/phút/1,73 m²**. Biến thể độ nhạy giữ đúng chuẩn hóa:

```text
CrCl_chuẩn_hóa = CrCl_CG × 1,73/BSA
CL_L/giờ = (0,79 × CrCl_chuẩn_hóa + 15,7) × BSA/1,73 × 0,06
```

Chiều cao và công thức BSA phải được ghi rõ. Với BSA thiếu thì không tính biến thể này. Ngay cả khi đổi đơn vị đúng, dùng CG thay cho CrCl đo 24 giờ vẫn là một khác biệt so với nguồn. Chỉ được gọi là “chuẩn hóa BSA theo Rodvold, thay CrCl đo bằng CG”, không tuyên bố đã tái tạo hoàn toàn nghiên cứu gốc.

Phương trình liều mg/kg/24 giờ khác được trình bày trong phần ứng dụng của bài 1988 dùng CrCl chuẩn hóa theo 70 kg. Không trộn phương trình đó với Hình 1 hoặc dùng hệ số chuẩn hóa 70 kg như thể là 1,73 m².

## 5. Giới hạn của tham chiếu và suy luận

Cặp đỉnh–đáy cho phép ước tính tốc độ thải trừ dưới giả định pha sau phân bố. Mô hình một ngăn và CL không đổi có thể không phù hợp ở một số bệnh nhân ICU. Chồng chất lịch sử liều xử lý tích lũy trước ổn định nhưng không khắc phục mọi sai số mô hình, sai giờ lấy mẫu hoặc thay đổi chức năng thận.

AUC24,TDM của đề cương là xấp xỉ hình thang ở pha truyền và tích phân hàm mũ sau truyền. AUC24,ss suy ra từ CL cá thể là tham chiếu cùng bản chất với AUC liều/CL dự báo. Hai giá trị đều không phải “AUC thực đo bằng lấy mẫu dày”.

Các tiêu chí MDPE±20%, MDAPE≤30%, F20≥35%, F30≥50% là quy ước trong kế hoạch. Không đạt không nên bị che giấu; đạt không đồng nghĩa có thể kê đơn an toàn. Báo cáo cả nhầm lẫn phân loại gần 400/600 và các giới hạn tương đồng.

Mẫu hồi cứu đơn trung tâm, loại nhiều nhóm bệnh nặng, lịch sử thuốc không hoàn hảo, cân nặng ước tính và CrCl ước tính đều giới hạn khả năng khái quát. Các liên quan giữa liều, CrCl và AUC không chứng minh quan hệ nhân quả hoặc lợi ích lâm sàng. Đề cương không thiết kế để chứng minh giảm tử vong, hiệu quả kháng sinh hoặc an toàn của phần mềm kê đơn.

## 6. Những phần phải hoàn thiện trước báo cáo chính thức

- Thông tin chủ nhiệm, tác giả, thời gian lấy dữ liệu được phê duyệt, số/ngày phê duyệt khoa học và đạo đức.
- Quy trình bệnh viện: liều nạp, duy trì, giờ lấy mẫu, phương pháp định lượng vancomycin/creatinin và giới hạn định lượng.
- Bản gốc Llopis để xác nhận loại cân nặng trong CG; bản gốc Goti và đính chính 2019 để xác nhận hệ số/quy tắc xử lý.
- Quy ước khoảng liều thực tế và độ nhạy đỉnh 60–75 phút; thay đổi này phải được ghi trong phiên bản khóa.
- Lựa chọn phương pháp KTC LoA: yêu cầu Carkeet chính xác trong đề cương hoặc bootstrap phân vị đang triển khai; ghi trung thực sai khác.
- Kiểm tra thủ công độc lập các ca đã ổn định/chưa ổn định/có liều nạp, kiểm tra nhập liệu ngẫu nhiên 10%, rồi khóa dữ liệu.
- Nhà nghiên cứu/nhà thống kê kiểm tra các phân tích cần điều kiện bổ sung (gán nhiều lần, hồi quy đa danh mục, chẩn đoán mô hình), duyệt bản thảo và STROBE/RECORD.

Đánh dấu một mục “đã xác minh” trong giao diện không tạo bằng chứng nguồn. Nhật ký hoặc hồ sơ nghiên cứu phải lưu người kiểm tra, ngày, bản tài liệu và quyết định. Nếu chưa có dữ liệu bệnh nhân, báo cáo hiển thị chưa có kết quả; dữ liệu mẫu chỉ minh họa thao tác.

## Tài liệu tham khảo đã xác định

1. Rybak MJ, Le J, Lodise TP, et al. Therapeutic monitoring of vancomycin for serious methicillin-resistant *Staphylococcus aureus* infections: a revised consensus guideline and review. *Am J Health Syst Pharm*. 2020;77(11):835–864. [doi:10.1093/ajhp/zxaa036](https://doi.org/10.1093/ajhp/zxaa036). [Trang hướng dẫn chính thức IDSA](https://www.idsociety.org/practice-guideline/vancomycin/).
2. Rodvold KA, Blum RA, Fischer JH, et al. Vancomycin pharmacokinetics in patients with various degrees of renal function. *Antimicrob Agents Chemother*. 1988;32(6):848–852. [doi:10.1128/AAC.32.6.848](https://doi.org/10.1128/AAC.32.6.848). [PDF gốc, Hình 1 trang 850](https://journals.asm.org/doi/pdf/10.1128/aac.32.6.848?download=true).
3. Llopis-Salvia P, Jiménez-Torres NV. Population pharmacokinetic parameters of vancomycin in critically ill patients. *J Clin Pharm Ther*. 2006;31(5):447–454. [doi:10.1111/j.1365-2710.2006.00762.x](https://doi.org/10.1111/j.1365-2710.2006.00762.x). [PubMed 16958822](https://pubmed.ncbi.nlm.nih.gov/16958822/).
4. Guo T, van Hest RM, Roggeveen LF, et al. External evaluation of population pharmacokinetic models of vancomycin in large cohorts of intensive care unit patients. *Antimicrob Agents Chemother*. 2019;63(5):e02543-18. [Toàn văn và Bảng 2](https://journals.asm.org/doi/10.1128/aac.02543-18).
5. Goti V, Chaturvedula A, Fossler MJ, Mok S, Jacob JT. Hospitalized patients with and without hemodialysis have markedly different vancomycin pharmacokinetics: a population pharmacokinetic model-based analysis. *Ther Drug Monit*. 2018;40(2):212–221. [doi:10.1097/FTD.0000000000000490](https://doi.org/10.1097/FTD.0000000000000490). [PubMed 29470227](https://pubmed.ncbi.nlm.nih.gov/29470227/).
6. Hospitalized patients with and without hemodialysis have markedly different vancomycin pharmacokinetics: a population pharmacokinetic model-based analysis: Erratum. *Ther Drug Monit*. 2019;41(4):549. [doi:10.1097/FTD.0000000000000666](https://doi.org/10.1097/FTD.0000000000000666). [PubMed 31306395](https://pubmed.ncbi.nlm.nih.gov/31306395/). Nội dung đính chính chưa được đọc trong lần rà soát này.

Các tài liệu khác trong đề cương, gồm tài liệu trong nước và phương pháp thống kê, cần được hoàn chỉnh thư mục và kiểm tra phạm vi hỗ trợ trước nộp. Không đánh dấu toàn bộ danh mục đề cương là “đã xác minh” từ việc chỉ xác nhận sáu nguồn trên.
