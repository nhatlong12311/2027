# Nguồn phương pháp, phạm vi và mức xác minh

**Ngày rà soát:** 07/12/2026, chuẩn bị sản phẩm nghiên cứu năm 2027.  
**Phiên bản:** 1.1.0.  
**Đề cương đầu vào:** `de-cuong-vancomycin-auc-icu-dong-nai.docx` do người dùng cung cấp.  
**Quần thể:** người lớn ICU, truyền vancomycin ngắt quãng; đợt điều trị bắt đầu 01/01/2025–30/11/2026. Xem [kế hoạch phân tích](KE-HOACH-PHAN-TICH.md).

## 1. Công cụ này thực hiện nghiên cứu nào?

Công cụ thu thập dữ liệu, kiểm tra tính hợp lệ, ước tính AUC từ cặp đỉnh–đáy và lịch sử dùng thuốc, rồi so sánh AUC dự báo từ các phương trình CL. Đây là **thẩm định phương trình độ thanh thải theo quy ước nghiên cứu**. Việc dùng hệ số lấy từ một bài báo population-PK không tự biến phép tính liều/CL thành phân tích toàn bộ mô hình population-PK hoặc Bayesian.

Không gọi ứng dụng hiện tại là “phần mềm Bayesian đã kiểm định”, “mô hình population-PK mới”, “đã chứng minh chính xác” hay “công cụ kê đơn được phê duyệt”. Có thể nhập kết quả từ một phần mềm Bayesian ngoài để đối chiếu nếu ghi tên phần mềm, phiên bản, mô hình, dữ liệu đầu vào, thời điểm và cách tính AUC. Việc đó vẫn không biến thuật toán nội bộ thành Bayesian.

Một mô-đun Bayesian tương lai cần mô hình cấu trúc đầy đủ, các hiệp biến, phân bố biến thiên giữa bệnh nhân, hiệp phương sai nếu có, sai số quan sát, phương pháp cập nhật hậu nghiệm, kiểm thử số học và thẩm định trên tập độc lập. Các nhóm ngoài ICU, CRRT/ECMO và bệnh nhân chỉ có đáy cần đề cương/phương pháp phù hợp riêng; không áp dụng tự động kết quả của nghiên cứu hiện tại cho họ.

## 2. Danh mục nguồn đã đọc và nội dung xác nhận

| Nguồn | Nội dung đã xác nhận | Mức truy cập và giới hạn |
| --- | --- | --- |
| Rybak 2020 | Đích AUC/MIC 400–600 cho MRSA nghiêm trọng, giả định MIC bằng 1 mg/L; phân biệt Bayesian và phương trình hai nồng độ | Trang chính thức IDSA và bản hướng dẫn AJHP/nguồn tóm tắt chính thức |
| Rodvold 1988 | Phương trình Hình 1: `CL=0,79 × CrCl+15,7`; cả hai clearance có đơn vị mL/phút/1,73 m²; 37 người lớn, CrCl đo 24 giờ | Toàn văn PDF gốc, Hình 1 trang 850, đã đọc; hệ số 15,7 được xác nhận |
| Llopis-Salvia 2006 | Nghiên cứu hai ngăn ở bệnh nhân nặng, 50 bệnh nhân gồm 30 xây dựng/20 thẩm định | Tóm tắt gốc đã đọc; toàn bộ phần phương pháp không truy cập được trong lần rà soát này |
| Guo 2019 | Bảng 2 cho CL Llopis `0,034 × CrCl+0,015 ×WGT`, đơn vị L/giờ, CrCl mL/phút, WGTkg; mô tả CrCl dùng Cockcroft–Gault | Toàn văn nghiên cứu ngoại kiểm gốc, dùng để kiểm tra chéo; không thay thế việc xác minh mọi quy ước của bài 2006 |
| Goti 2018 | Nghiên cứu hai ngăn ở bệnh nhân nội trú có/không thẩm tách; CrCl và tình trạng thẩm tách trong mô hình cuối | Metadata/tóm tắt gốc đã đọc; chưa đọc được toàn bộ bảng hệ số và xử lý dữ liệu của bài gốc |
| Goti erratum 2019 | Có đính chính chính thức cho bài 2018 | Xác nhận metadata/DOI; **chưa đọc được nội dung đính chính** |
| Carkeet 2015 | Phân biệt KTC cho cặp LoA và từng LoA; giả định hiệu số có phân phối chuẩn | Bài gốc và Bảng 1–2 được dùng để triển khai; đối chiếu độc lập với tích phân số và phân vị t không trung tâm |
| Lu 2016 | Lập cỡ mẫu tương đồng dựa trên độ chệch/SD dự kiến và giới hạn chấp nhận | Dùng cho lập kế hoạch từ tập thí điểm được chỉ định trước; không thay phương pháp KTC Carkeet |
| DALI/Blot 2014 | Bảng 2 có 30/42 đạt AUC/MIC >400; phân nhóm ngắt quãng 9/18 | Toàn văn gốc; đích chỉ có giới hạn dưới, gồm cả truyền liên tục và không mặc nhiên là ngày đầu |
| Hodiamont 2021 | 82 bệnh nhân/104 đợt; AUC0–24 ≥400 là 53,8% trước và 88,0% sau triển khai liều nạp | Tóm tắt gốc tại kho tác giả Amsterdam UMC; không có trần 600 và không phải thử nghiệm ngẫu nhiên |
| Hoàng Hải Linh 2024 | Đúng bài trong đề cương; Tập 19 số đặc biệt 10/2024, trang 87–95, DOI 10.52389/ydls.v0i0.2290 | Metadata/tóm tắt tạp chí, trang được kiểm tra chéo từ danh mục công bố của Trường ĐH Dược Hà Nội; 45 bệnh nhân/58 nồng độ/9 mô hình |
| Biagi 2019 | Đã xác định bài “AUC-Based Monitoring of Vancomycin: Closing the Therapeutic Window”, 3(4):743–746 | Metadata gốc J Appl Lab Med, DOI 10.1373/jalm.2018.027391; bài bình luận, không dùng cửa sổ cũ để thay đích 2020 |
| Trần Thị Minh Đức 2023 | 62 bệnh nhân hồi sức thần kinh; đạt 400–600 là 25,8% ban đầu, 61,3% sau hiệu chỉnh | Tóm tắt và thư mục gốc, Tạp chí Y học Quân sự 48(4):83–94; phương pháp Bayesian khác ứng dụng |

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

## 6. Phần đã bổ sung và phần cần bằng chứng thực tế

Phiên bản 1.1.0 có dữ liệu tổng quan sáu mục theo Chương 2, bảy mốc đối chiếu y văn và nội dung hướng dẫn bàn luận theo từng kết quả. Mỗi mốc đối chiếu có nguồn, quần thể, mẫu số, phương pháp, đại lượng và giới hạn so sánh. KTC LoA tham số chính xác Carkeet thay KTC bootstrap của phiên bản trước; báo cáo nêu rõ KTC theo cặp là chính và theo từng LoA là bổ sung. Bộ tính cỡ mẫu Lu dùng phương trình 5 dựa trên KTC Bland–Altman xấp xỉ để lập kế hoạch từ thí điểm; công suất này không phải công suất của KTC Carkeet chính xác.

Các điểm còn phụ thuộc hồ sơ hoặc quyết định của nhóm tác giả:

- Thông tin chủ nhiệm, tác giả, thời gian lấy dữ liệu được phê duyệt, số/ngày phê duyệt khoa học và đạo đức.
- Quy trình bệnh viện: liều nạp, duy trì, giờ lấy mẫu, phương pháp định lượng vancomycin/creatinin và giới hạn định lượng.
- Bản gốc Llopis để xác nhận loại cân nặng trong CG; bản gốc Goti và đính chính 2019 để xác nhận hệ số/quy tắc xử lý.
- Quy ước khoảng liều thực tế và giao điều kiện mẫu đỉnh 60–75 phút phải được ghi trong phiên bản khóa; không gọi đây là đã phân tích thêm mẫu 45–<60 phút.
- Xác định mã của 10–20 hồ sơ thí điểm trước khi dùng để lập cỡ mẫu Lu; lưu tham số giả định và ngày quyết định. Không dùng toàn bộ kết quả đã xem để viết lại phần tính mẫu ban đầu.
- Kiểm tra thủ công độc lập các ca đã ổn định/chưa ổn định/có liều nạp, kiểm tra nhập liệu ngẫu nhiên 10%, rồi khóa dữ liệu.
- Nhà nghiên cứu/nhà thống kê kiểm tra các phân tích cần điều kiện bổ sung (gán nhiều lần, hồi quy đa danh mục, chẩn đoán mô hình), duyệt bản thảo và STROBE/RECORD.

Đánh dấu một mục “đã xác minh” trong giao diện không tạo bằng chứng nguồn. Nhật ký hoặc hồ sơ nghiên cứu phải lưu người kiểm tra, ngày, bản tài liệu và quyết định. Xác minh metadata không đồng nghĩa xác minh công thức gốc; xác minh được công thức thích nghi của đề cương không đồng nghĩa xác minh mọi biến thể nguồn gốc. Nếu chưa có dữ liệu bệnh nhân, báo cáo hiển thị chưa có kết quả; dữ liệu mẫu chỉ minh họa thao tác.

## 7. Thay đổi môi trường tính và ý nghĩa của kiểm thử

Đề cương dự kiến Excel cho PK và R/SPSS cho thống kê. Sản phẩm dùng JavaScript cho tính toán/phân tích chính và có workbook Excel đối chiếu PK độc lập cho một ca với tối đa 500 liều. Phải ghi đúng công cụ đã dùng; không tuyên bố đã chạy R/SPSS. Workbook này không tự chuyển toàn bộ cơ sở dữ liệu thành bảng thống kê Excel. Các công thức đã được kiểm tra qua Artifact engine, xuất/đọc lại XLSX và ba ca độc lập gồm liều nạp, chưa ổn định và liều đều kéo dài với tham chiếu tích phân ODE; chưa kiểm tra trong ứng dụng Excel desktop. Các phép thử độc lập với SciPy, tích phân ODE, hồi quy và Hessian kiểm tra tính đúng của triển khai số học; chúng không chứng minh hiệu quả lâm sàng hay tính an toàn của phần mềm kê đơn.

## 8. Quy tắc dùng y văn trong bản thảo tự động

- DALI và Hodiamont dùng ngưỡng dưới >400 hoặc ≥400, không có trần 600; không đối chiếu phần trăm như cùng kết cục 400–600.
- Kết quả trước/sau hiệu chỉnh ở Việt Đức là dữ liệu nghiên cứu đó, không phải kết quả tại Đồng Nai hoặc bằng chứng hiệu quả của ứng dụng.
- Ngoại kiểm dự báo nồng độ, dự báo AUC bằng mô hình toàn bộ và phương trình CL điển hình có đại lượng khác nhau; không chuyển MDPE hoặc thứ hạng giữa chúng.
- Nghiên cứu mô phỏng phải được gọi là mô phỏng; tỷ lệ AKI quan sát phải đi cùng tiêu chí, thời điểm, mẫu số và giới hạn nhiễu.
- Bàn luận số liệu thực phải giữ KTC và kết quả không thuận lợi. Chưa ước lượng được là trạng thái có thông tin, không được thay bằng số 0 hoặc một đoạn kết luận tích cực.
- Thư mục dưới đây giữ đủ các tài liệu dự kiến của đề cương và các nguồn bổ sung đã tìm được. Chỉ tài liệu có phạm vi hỗ trợ phù hợp mới được gắn với một nhận định; không coi việc xuất hiện trong danh mục là đã đọc toàn văn.

## 9. Ma trận truy vết đề cương → biểu mẫu → xử lý → báo cáo

Ma trận 39 yêu cầu là đặc tả theo đề cương; các mục có điều kiện chỉ có kết quả khi đủ dữ liệu, cỡ mẫu hoặc nguồn đã xác minh. Không dùng bảng này như chứng nhận người nghiên cứu đã hoàn tất các cổng chất lượng.

| Mục đề cương | Yêu cầu | Xử lý | Biểu mẫu | Báo cáo/điều kiện |
| --- | --- | --- | --- | --- |
| 1;3.1–3.3 | Đúng hai mục tiêu, hồi cứu đơn trung tâm; người lớn ICU; 01/01/2025–30/11/2026; báo cáo 2027 | Cổng ngày, tuổi, ICU | Thông tin đề tài và sàng lọc | Bìa, Chương 1 và 3; Mốc đầu chỉ đổi bằng kế hoạch được phê duyệt, có phiên bản |
| 3.1 | Một bệnh nhân, đợt đủ tiêu chuẩn đầu tiên; TDM đầu | Chống trùng và cờ lần đầu | Mã hóa, xác nhận lần đầu | Sơ đồ Hình 4.1 |
| 3.1.2 | Truyền liên tục, RRT/ECMO/thay huyết tương, tồn dư, thai, bỏng, cắt cụt, đổi/bỏ/chậm liều | Loại cứng có lý do | Câu hỏi sàng lọc với phạm vi thời gian | Số loại từng lý do và thứ tự ưu tiên |
| 3.5.2 | SCr nền, quanh TDM; thận ổn định/không ổn định/chưa rõ | Chuẩn hóa đơn vị, kiểm tra cặp SCr và thời gian | Bảng creatinin và assay | Nhóm chính, mở rộng và thiếu dữ liệu |
| 3.5.3 | Đỉnh 1–2h, đáy ≤60 phút, cùng khoảng, cách ≥4h, liều 3–4 | Kiểm tra thứ tự và định lượng | Giờ, nồng độ, phương pháp và LLOQ/ULOQ | Mô tả lấy mẫu và cờ chất lượng |
| 3.5.4;P2 | Toàn bộ lịch sử truyền thực tế, kể cả liều nạp và liều sau đáy | Trình tự, chồng lấn, thiếu khoảng | Một liều/một dòng, giờ thực/nguồn/ghi chú | Phụ lục P2 và hạn chế giờ mặc định |
| 3.5;P1 | Tuổi, giới, cân nặng/cách cân, chiều cao, nhiễm khuẩn, vi sinh/MIC, vận mạch, thở máy, độc thận | Không dùng giá trị thiếu như 0 | Biểu mẫu bệnh nhân + microbiology/micMethod | Bảng 4.1 và tỷ lệ thiếu từng biến |
| 3.5.2 | CG cân nặng thực, SCr nền trước liều, không làm tròn; nhóm CrCl và BSA | CG/IBW/AdjBW/BSA, µmol/L÷88,4 | Đơn vị và SCr nền có dấu giờ | ARC ước tính, công thức và độ nhạy cân nặng |
| 3.5.1 | Liều đầu liên tục mg/kg; định nghĩa nạp; 20–35/20–25 mg/kg và ≤3g | Tổng liều/ngày và phân loại nạp | Nhãn nạp, duy trì, khoảng kê | Bảng 4.2; nhóm liều đầu ở 4.5 |
| Điểm xác minh | Đối chiếu quy trình bệnh viện và xét nghiệm | Ghi nhận dữ kiện; không suy ra quy định | Tên/phiên bản/ngày, nạp/duy trì/lấy mẫu/truyền, assay | Chương 3 và 5; trạng thái chưa có |
| 3.4 | Thu toàn bộ liên tiếp; n97 cho tỷ lệ; Lu2016 từ thí điểm10–20 ca | Lu phương trình5, theo từng phương trình CL; trạng thái khi không đủ giả định | Mã thí điểm, thời điểm/lý do chọn, công suất | Cỡ mẫu dự kiến/đạt được, giả định và giới hạn; Lu dùng KTC BA xấp xỉ; không tính lực cho KTC Carkeet |
| 3.5.4 | ke, t½, Cmax/Cmin, AUC24,TDM, Vd chồng chất, CL, AUC24,ss | Truyền hữu hạn đầy đủ; actual τ cho TDM, prescribed τ cho ss | Kết quả từng hồ sơ có đơn vị | Bảng 4.3 và phụ lục công thức |
| 3.5.4 | AUC0–24 và AUC24–48 tái dựng, liên quan liều đầu | Cân bằng khối lượng, thuốc truyền dở, xác nhận đủ lịch sử | Xác nhận mốc quan sát 24/48h | Kết quả thăm dò và bàn luận 5.3 |
| 3.5.4 | Gần ổn định: ≥4t½ hoặc chênh tương đối ≤10%; cờ t½/Vd bất thường | Cờ rà soát không tự loại | Giải trình xác minh dữ liệu | Tỷ lệ gần ổn định và phân nhóm |
| 3.5.5 | Ba nhóm AUC <400/400–600/>600, MIC giả định1 | Phân loại biên, Wilson | Dashboard có mẫu số | Bảng 4.4 và đồ thị phân bố |
| 3.5.5 | Đáy <10/10–15/15–20/>20 và trùng phân loại AUC | Quy tắc biên không trùng, bảng chéo | Kết quả TDM | Bảng bổ sung đáy × AUC, diễn giải giới hạn |
| 3.5.5 | AKI creatinin tùy dữ liệu, thời gian dùng thuốc và theo dõi | Cổng đủ SCr/coverage; không gán thiếu thành không | renalFollowup và creatinin, độc thận | Mẫu số đánh giá được, tiêu chí và giới hạn |
| 3.5.6 | Ba phương trình CL thích nghi, tiên nghiệm; khóa danh sách trước nồng độ | Không sử dụng TDM để hiệu chỉnh dự báo | Khóa kế hoạch và nguồn | Công thức, đơn vị, phiên bản thích nghi |
| 3.5.6;Điểm xác minh | Chuẩn hóa BSA Rodvold và biến thể gốc sau xác minh | Rodvold BSA; Llopis/Goti gốc chưa ước lượng | Nguồn/ghi chú xác minh | Nêu cụ thể nguồn chưa đủ, không tạo kết quả; Llopis/Goti gốc cần toàn văn/quy tắc đã xác minh |
| 3.7;4.1–4.3 | n, mean/SD, median/IQR và tỷ lệ có mẫu số | Tổng hợp đúng biến, không gán thiếu | Dashboard/tải bảng | Bảng 4.1–4.3 |
| 4.5 | Phân loại AUC theo CrCl và liều đầu | Bảng chéo + tỷ lệ | Kết quả nhóm | Bảng 4.5 và đồ thị tương ứng |
| 3.7;4.6 | Ba nhóm AUC; 8 biến đặt trước | Kruskal–Wallis; Chi bình phương/Fisher phù hợp | Kết quả có loại kiểm định | Bảng 4.6, n và p hai phía |
| 3.7;4.7 | OLS ln(AUC), 6 biến đặt trước, không tự chọn biến | Cổng n≥97, VIF, phần dư, HC3, phi tuyến | Trạng thái đủ/không đủ | Bảng 4.7, % thay đổi theo10%/5mgkg/12h |
| 3.4;3.7;4.8 | Logistic đa danh mục, đích làm tham chiếu, hạn chế EPV | Cổng nhóm và tham số, hội tụ/phân tách | Trạng thái và lý do | Bảng 4.8 hoặc lý do không ước lượng; Không tự tuyên bố đã dùng penalized nếu chưa thực thi |
| 3.5.7;4.9 | CL/AUC dự báo; MDPE/MDAPE/F20/F30/MPE/MAPE/RMSE đơn vị và% | PE mẫu số tham chiếu; bootstrap2000/Wilson | So sánh ba phương trình | Bảng 4.9 đủ mọi chỉ số và ngưỡng |
| 3.5.7;3.7 | Phân loại đúng, kappa tuyến tính, bảng3×3 | Kappa suy biến có trạng thái | Kết quả phân loại | Bảng nhầm lẫn và phân loại sai gần biên |
| 3.5.7 | Log Bland–Altman, LoA95%, KTC Carkeet, ngưỡng0,80–1,25 | Cặp LoA chính; từng LoA bổ sung; hồi quy chệch tỷ lệ | Chỉ số và biểu đồ | Tỷ số bias/LoA/KTC, giả định log-hiệu số chuẩn; n<2 không có KTC; phương pháp tham số chính xác dùng tích phân số |
| 3.7 | Wilcoxon /PE/ và McNemar mid-p F20/F30/phân loại đúng; Holm | Giữ cặp bệnh nhân,3cặp trong mỗi họ | Bảng so sánh | p thô/đã hiệu chỉnh và n cặp |
| 3.7;4.10 | Đủ chỉ số theo CrCl, BMI, vận mạch, gần ổn định | Chia nhóm đặt trước, CI theo từng n | Kết quả phân nhóm | Bảng4.10 và bảng bổ sung |
| 3.7;4.11 | Gần ổn định, mở rộng, đổi AUC cả2mục tiêu, cân nặng, nguồn gốc, đỉnh60±15 | Tập mẫu/đại lượng rõ; đỉnh giao chính60–75phút | Tên và trạng thái từng độ nhạy | Bảng4.11; kết quả cả mô tả/yếu tố và dự báo; 45–<60phút không đạt tiêu chuẩn chính; không đưa thêm ngầm |
| 3.7 | Thiếu từng biến; không gán tham chiếu/chiều cao; ≥5% cân nhắc MI | Ca đầy đủ và trạng thái MI | Danh sách thiếu cần bổ sung | Bảng thiếu, mẫu số mô hình, nêu chưa MI nếu chưa làm |
| 3.8;Hình4.1 | Mẫu liên tiếp; tổng ICU dùng vancomycin, có cặp TDM, chọn/loại | Không suy mẫu số tổng từ n nhập | Tổng sàng lọc, nguồn/người/ngày xác minh | Hình4.1 và đối chiếu chọn/loại |
| 3.6;3.8 | Thí điểm10–20, kiểm tra độc lập ngẫu nhiên10%, xử lý sai khác | Danh sách chọn ngẫu nhiên có seed | Collector/reviewer/ngày/sai khác/giải quyết | Tỷ lệ kiểm tra, sai lệch, còn chưa giải quyết |
| 3.9 | Mã hóa, kiểm soát truy cập, khoa học/đạo đức trước thu thập | Không tạo phê duyệt giả | Thông tin số/ngày và xác nhận | Chương3, checklist và trạng thái bản thảo |
| 4 | Đủ phân bố, nhóm CrCl/liều đầu, AUC–CrCl, predicted–reference, logBA, PE–CrCl | Dữ liệu biểu đồ đúng tập/đơn vị | Đồ thị và xuất | Hình4.1 và các hình kết quả |
| 1–6 | Đủ bìa/viết tắt/6chương/thư mục/CRF | Cung cấp số liệu thực đã tính | Xuất Word và HTML | Giữ cấu trúc đề cương và bảng4.1–4.11 |
| 5 | Đủ quần thể/thực hành, đạt đích, liều đầu, mô hình, ứng dụng, hạn chế | Gắn điều kiện diễn giải với kết quả | Ghi chú tác giả cần xác nhận | Bàn luận có nguồn và benchmark có caveat |
| 6 | Báo cáo, bộ dữ liệu mã hóa, công cụ tính đã kiểm tra, đề xuất quy trình | Kết quả có phiên bản; Excel đối chiếu PK1ca/tối đa500liều | Xuất dữ liệu/JSON/CSV/Word/Excel đối chiếu | Không tự nhận bài báo/nghiệm thu đã hoàn tất; Phân tích chính bằng JavaScript; Excel không tự nạp toàn dataset; không tuyên bố đã chạy R/SPSS |
| 3.6;3.9;6 | Khóa dữ liệu/phân tích, nguồn, đối chiếu độc lập, tác giả duyệt | Dấu phiên bản và kiểm tra đầu ra | Checklist có người/ngày | Nhãn dự thảo đến khi chủ nhiệm hoàn tất phê duyệt |

## 10. Danh mục tài liệu và mức xác minh

Danh mục có 46 nguồn: 42 tài liệu dự kiến của đề cương và 4 nguồn bổ sung (erratum Goti, Biagi, nghiên cứu hồi sức thần kinh Việt Đức, nhãn thuốc chính thức). Trạng thái phản ánh phần đã đọc phục vụ triển khai; “đã xác minh tóm tắt” không có nghĩa toàn bộ kết quả hoặc mọi quy ước mô hình đã được kiểm tra.

1. **aljefri2019.** Aljefri DM, Avedissian SN, Rhodes NJ, et al. Vancomycin Area Under the Curve and Acute Kidney Injury: A Meta-analysis. Clin Infect Dis. 2019;69(11):1881–1887. [Nguồn](https://doi.org/10.1093/cid/ciz051). **Đã xác minh metadata và tóm tắt.** Phạm vi: Tổng hợp quan sát về AUC và AKI; tài liệu trong đề cương. Giới hạn: Không phải thử nghiệm ngẫu nhiên; không dùng để suy ra quan hệ nhân quả.

2. **baptista2011.** Baptista JP, Udy AA, Sousa E, et al. A comparison of estimates of glomerular filtration in critically ill patients with augmented renal clearance. Crit Care. 2011;15(3):R139. [Nguồn](https://doi.org/10.1186/cc10262). **Đã xác minh metadata và tóm tắt.** Phạm vi: So sánh CrCl ước tính với đo qua nước tiểu ở ICU có ARC.

3. **baptista2012.** Baptista JP, Sousa E, Martins PJ, Pimentel JM. Augmented renal clearance in septic patients and implications for vancomycin optimisation. Int J Antimicrob Agents. 2012;39(5):420–423. [Nguồn](https://doi.org/10.1016/j.ijantimicag.2011.12.011). **Đã xác minh metadata và tóm tắt.** Phạm vi: Nghiên cứu 93 bệnh nhân nhiễm khuẩn huyết ICU, vancomycin truyền liên tục và ARC. Giới hạn: Không đồng nhất với truyền ngắt quãng trong nghiên cứu Đồng Nai.

4. **record2015.** Benchimol EI, Smeeth L, Guttmann A, et al. The REporting of studies Conducted using Observational Routinely-collected health Data (RECORD) Statement. PLoS Med. 2015;12(10):e1001885. [Nguồn](https://doi.org/10.1371/journal.pmed.1001885). **Đã xác minh metadata và tóm tắt.** Phạm vi: Báo cáo nguồn, chọn mẫu, liên kết và xử lý dữ liệu thường quy.

5. **bilbao2018.** Bilbao-Meseguer I, Rodríguez-Gascón A, Barrasa H, Isla A, Solinís MÁ. Augmented Renal Clearance in Critically Ill Patients: A Systematic Review. Clin Pharmacokinet. 2018;57(9):1107–1121. [Nguồn](https://doi.org/10.1007/s40262-018-0636-7). **Đã xác minh thư mục; chưa dùng như bằng chứng toàn văn.** Phạm vi: Tổng quan ARC; giữ trong thư mục đề cương. Giới hạn: Không dùng thay một quần thể ngoại kiểm cụ thể.

6. **bland1999.** Bland JM, Altman DG. Measuring agreement in method comparison studies. Stat Methods Med Res. 1999;8(2):135–160. [Nguồn](https://doi.org/10.1177/096228029900800204). **Đã xác minh thư mục; chưa dùng như bằng chứng toàn văn.** Phạm vi: Cơ sở phân tích tương đồng và biến đổi log.

7. **blot2014.** Blot S, Koulenti D, Akova M, et al. Does contemporary vancomycin dosing achieve therapeutic targets in a heterogeneous clinical cohort of critically ill patients? Data from the multinational DALI study. Crit Care. 2014;18:R99. [Nguồn](https://doi.org/10.1186/cc13874). **Đã đọc toàn văn/phần phương pháp sử dụng.** Phạm vi: 42 người bệnh tại 26 ICU; Bảng 2 xác nhận 30/42 có AUC0–24/MIC >400. Giới hạn: Đích chỉ có giới hạn dưới; gồm 24 truyền liên tục và 18 truyền ngắt quãng; không phải đích 400–600. [Nơi xác minh](https://link.springer.com/article/10.1186/cc13874).

8. **broeker2019.** Broeker A, Nardecchia M, Klinker KP, et al. Towards precision dosing of vancomycin: a systematic evaluation of pharmacometric models for Bayesian forecasting. Clin Microbiol Infect. 2019;25(10):1286.e1–1286.e7. [Nguồn](https://doi.org/10.1016/j.cmi.2019.02.029). **Đã xác minh metadata và tóm tắt.** Phạm vi: Ngoại kiểm mô hình và dự báo Bayesian trên người bệnh nội trú. Giới hạn: Không dùng thứ hạng ngoại viện làm thứ hạng của ba phương trình thích nghi tại Đồng Nai.

9. **carkeet2015.** Carkeet A. Exact parametric confidence intervals for Bland–Altman limits of agreement. Optom Vis Sci. 2015;92(3):e71–e80. [Nguồn](https://doi.org/10.1097/OPX.0000000000000513). **Đã đọc toàn văn/phần phương pháp sử dụng.** Phạm vi: KTC tham số chính xác cho cặp LoA và cho từng LoA, dựa trên phân phối chuẩn của hiệu số. Giới hạn: Áp dụng lên hiệu số log; tính chính xác theo mô hình tham số không loại bỏ sai lệch khi giả định chuẩn không phù hợp. [Nơi xác minh](https://eprints.qut.edu.au/79116/3/OVS14261_Carkeet%2CBlandAltman_LOA_CIs.pdf).

10. **chang2022.** Chang J, Patel D, Vega A, et al. Does calculation method matter for targeting vancomycin area under the curve? J Antimicrob Chemother. 2022;77(8):2245–2250. [Nguồn](https://doi.org/10.1093/jac/dkac151). **Đã xác minh metadata và tóm tắt.** Phạm vi: So sánh các phương pháp ước tính AUC; thời điểm lấy mẫu ảnh hưởng khả năng đối chiếu.

11. **cucci2023.** Cucci MD, Gerlach AT, Mangira C, et al. Performance of different body weights in the Cockcroft–Gault equation in critically ill patients with and without augmented renal clearance: A multicenter cohort. Pharmacotherapy. 2023;43(11):1131–1138. [Nguồn](https://doi.org/10.1002/phar.2743). **Đã xác minh metadata và tóm tắt.** Phạm vi: Ngoại kiểm CG với các loại cân nặng ở ICU có/không ARC. Giới hạn: Công bố điện tử năm 2022, số tạp chí năm 2023; không đổi năm thư mục thành 2022.

12. **cunio2021.** Cunio CB, Uster DW, Carland JE, et al. Towards precision dosing of vancomycin in critically ill patients: an evaluation of the predictive performance of pharmacometric models in ICU patients. Clin Microbiol Infect. 2021;27(5):783.e7–783.e14. [Nguồn](https://doi.org/10.1016/j.cmi.2020.07.005). **Đã xác minh metadata và tóm tắt.** Phạm vi: Ngoại kiểm mô hình dược động học ở ICU. Giới hạn: Không xem kết quả mô hình hai ngăn là thẩm định trực tiếp công thức liều/CL thích nghi trong ứng dụng.

13. **dejong2019.** de Jong VMT, Eijkemans MJC, van Calster B, et al. Sample size considerations and predictive performance of multinomial logistic prediction models. Stat Med. 2019;38(9):1601–1619. [Nguồn](https://doi.org/10.1002/sim.8063). **Đã xác minh metadata và tóm tắt.** Phạm vi: Cỡ mẫu và quá khớp của hồi quy logistic đa danh mục.

14. **elhassani2023.** El Hassani M, Marsot A. External Evaluation of Population Pharmacokinetic Models for Precision Dosing: Current State and Knowledge Gaps. Clin Pharmacokinet. 2023;62(4):533–540. [Nguồn](https://doi.org/10.1007/s40262-023-01233-7). **Đã xác minh metadata và tóm tắt.** Phạm vi: Bối cảnh thẩm định ngoại và giới hạn các tiêu chí dự báo. Giới hạn: Các ngưỡng chấp nhận trong ứng dụng là ngưỡng đặt trước của đề cương, không phải chuẩn an toàn kê đơn.

15. **fagerland2013.** Fagerland MW, Lydersen S, Laake P. The McNemar test for binary matched-pairs data: mid-p and asymptotic are better than exact conditional. BMC Med Res Methodol. 2013;13:91. [Nguồn](https://doi.org/10.1186/1471-2288-13-91). **Đã xác minh metadata và tóm tắt.** Phạm vi: Kiểm định McNemar mid-p cho kết quả nhị phân ghép cặp.

16. **goti2018.** Goti V, Chaturvedula A, Fossler MJ, Mok S, Jacob JT. Hospitalized Patients With and Without Hemodialysis Have Markedly Different Vancomycin Pharmacokinetics: A Population Pharmacokinetic Model-Based Analysis. Ther Drug Monit. 2018;40(2):212–221. [Nguồn](https://doi.org/10.1097/FTD.0000000000000490). **Đã xác minh metadata và tóm tắt.** Phạm vi: Metadata và tóm tắt xác nhận mô hình hai ngăn, hiệp biến CrCl và tình trạng thẩm tách. Giới hạn: Chưa đọc được toàn bộ quy tắc hiệp biến của bài gốc và nội dung erratum 2019; công thức CG thống nhất chỉ là phiên bản theo đề cương. [Nơi xác minh](https://pubmed.ncbi.nlm.nih.gov/29470227/).

17. **guo2019.** Guo T, van Hest RM, Roggeveen LF, et al. External Evaluation of Population Pharmacokinetic Models of Vancomycin in Large Cohorts of Intensive Care Unit Patients. Antimicrob Agents Chemother. 2019;63(5):e02543-18. [Nguồn](https://doi.org/10.1128/AAC.02543-18). **Đã đọc toàn văn/phần phương pháp sử dụng.** Phạm vi: 839 người bệnh tại hai trung tâm; Bảng 2 xác nhận công thức CL Llopis-Salvia và CG. Giới hạn: Đánh giá dự báo nồng độ, khác với PE của AUC liều/CL trong nghiên cứu này. [Nơi xác minh](https://journals.asm.org/doi/full/10.1128/aac.02543-18).

18. **hefny2022.** Hefny F, Stuart A, Kung JY, Mahmoud SH. Prevalence and Risk Factors of Augmented Renal Clearance: A Systematic Review and Meta-Analysis. Pharmaceutics. 2022;14(2):445. [Nguồn](https://doi.org/10.3390/pharmaceutics14020445). **Đã xác minh metadata và tóm tắt.** Phạm vi: Tổng hợp 70 nghiên cứu ARC; giữ trong thư mục nền. Giới hạn: Không dùng tỷ lệ gộp làm tỷ lệ dự kiến hoặc kết quả đo được tại Đồng Nai.

19. **hoang2024.** Hoàng Hải Linh, Nguyễn Thị Hồng Hảo, Nguyễn Thị Cúc, và cs. Ứng dụng dược động học quần thể trong tối ưu chế độ liều vancomycin trên bệnh nhân hồi sức tích cực tại Bệnh viện Hữu nghị Việt Đức. Tạp chí Y Dược lâm sàng 108. 2024;19(Số đặc biệt 10/2024):87–95. [Nguồn](https://doi.org/10.52389/ydls.v0i0.2290). **Đã xác minh metadata và tóm tắt.** Phạm vi: 45 người bệnh, 58 nồng độ; ngoại kiểm 9 mô hình và mô phỏng chế độ liều. Giới hạn: Tên, tập/số và DOI xác nhận từ tạp chí; trang 87–95 xác nhận thêm từ danh mục công bố của Trường Đại học Dược Hà Nội. Không sử dụng liều mô phỏng làm khuyến cáo điều trị. [Nơi xác minh](https://tcydls108.benhvien108.vn/index.php/YDLS/article/view/2290). [Đối chiếu thư mục](https://www.hup.edu.vn/khoa-hoc-cong-nghe/cong-bo-trong-nuoc/cac-bai-bao-dang-tren-tap-chi-trong-nuoc-nam-2024-6232).

20. **hodiamont2021.** Hodiamont CJ, Juffermans NP, Berends SE, et al. Impact of a vancomycin loading dose on the achievement of target vancomycin exposure in the first 24 h and on the accompanying risk of nephrotoxicity in critically ill patients. J Antimicrob Chemother. 2021;76(11):2941–2949. [Nguồn](https://doi.org/10.1093/jac/dkab278). **Đã xác minh metadata và tóm tắt.** Phạm vi: 82 bệnh nhân, 104 đợt điều trị, nghiên cứu tiến cứu trước–sau; AUC0–24 ≥400. Giới hạn: Không có giới hạn trên 600; đơn vị 104 đợt không phải 104 bệnh nhân độc lập. [Nơi xác minh](https://pure.amsterdamumc.nl/en/publications/impact-of-a-vancomycin-loading-dose-on-the-achievement-of-target-/).

21. **ishigo2023.** Ishigo T, Ibe Y, Fujii S, et al. Effect of renal clearance on vancomycin area under the concentration-time curve deviations in critically ill patients. J Infect Chemother. 2023;29(8):769–777. [Nguồn](https://doi.org/10.1016/j.jiac.2023.04.018). **Đã xác minh metadata và tóm tắt.** Phạm vi: Ảnh hưởng của thanh thải thận đến sai lệch AUC ở ICU.

22. **ishigo2024.** Ishigo T, Matsumoto K, Yoshida H, et al. Relationship between nephrotoxicity and area under the concentration-time curve of vancomycin in critically ill patients: a multicenter retrospective study. Microbiol Spectr. 2024;12(7):e0373923. [Nguồn](https://doi.org/10.1128/spectrum.03739-23). **Đã xác minh metadata và tóm tắt.** Phạm vi: 146 bệnh nhân; AUC24–48 và AKI theo các mức <500, 500–600, ≥600. Giới hạn: Quan sát hồi cứu, không phải hiệu quả nhân quả của AUC; ngưỡng nhóm khác với <400/400–600/>600. [Nơi xác minh](https://keio.elsevierpure.com/en/publications/relationship-between-nephrotoxicity-and-area-under-the-concentrat/).

23. **lew2020.** Lew AK, Crass RL, Eschenauer G. Evolution of Equations for Estimating Renal Function and Their Application to the Dosing of New Antimicrobials. Ann Pharmacother. 2020;54(5):496–503. [Nguồn](https://doi.org/10.1177/1060028019890346). **Đã xác minh metadata và tóm tắt.** Phạm vi: Quy ước ước tính chức năng thận; giữ trong thư mục đề cương.

24. **liu2022.** Liu Q, Huang H, Xu B, et al. Two Innovative Approaches to Optimize Vancomycin Dosing Using Estimated AUC after First Dose: Validation Using Data Generated from Population PK Model Coupled with Monte-Carlo Simulation and Comparison with the First-Order PK Equation Approach. Pharmaceutics. 2022;14(5):1004. [Nguồn](https://doi.org/10.3390/pharmaceutics14051004). **Đã xác minh metadata và tóm tắt.** Phạm vi: Nghiên cứu mô phỏng phương pháp ước tính AUC sau liều đầu. Giới hạn: Dữ liệu mô phỏng; không coi là một đoàn hệ bệnh nhân hay chứng cứ ngoại kiểm lâm sàng.

25. **llopis2006.** Llopis-Salvia P, Jiménez-Torres NV. Population pharmacokinetic parameters of vancomycin in critically ill patients. J Clin Pharm Ther. 2006;31(5):447–454. [Nguồn](https://doi.org/10.1111/j.1365-2710.2006.00762.x). **Đã xác minh metadata và tóm tắt.** Phạm vi: 50 bệnh nhân nặng: 30 xây dựng, 20 thẩm định; mô hình hai ngăn. Giới hạn: Chưa truy cập đủ toàn văn để xác nhận loại cân nặng trong CrCl gốc. Công thức CL được kiểm tra chéo ở Bảng 2 Guo 2019. [Nơi xác minh](https://pubmed.ncbi.nlm.nih.gov/16958822/).

26. **lodise2020.** Lodise TP Jr, Rosenkranz SL, Finnemeyer M, et al. The Emperor’s New Clothes: PRospective Observational Evaluation of the Association Between Initial VancomycIn Exposure and Failure Rates Among ADult HospitalizEd Patients With Methicillin-Resistant Staphylococcus aureus Bloodstream Infections (PROVIDE). Clin Infect Dis. 2020;70(8):1536–1545. [Nguồn](https://doi.org/10.1093/cid/ciz460). **Đã xác minh metadata và tóm tắt.** Phạm vi: Tiến cứu quan sát phơi nhiễm, thất bại điều trị và độc thận trong nhiễm khuẩn huyết MRSA. Giới hạn: Không đồng nhất quần thể ICU; không dùng để thiết lập lại đích đã khóa của nghiên cứu.

27. **lu2016.** Lu MJ, Zhong WH, Liu YX, Miao HZ, Li YC, Ji MH. Sample Size for Assessing Agreement between Two Methods of Measurement by Bland–Altman Method. Int J Biostat. 2016;12(2). [Nguồn](https://doi.org/10.1515/ijb-2015-0039). **Đã đọc toàn văn/phần phương pháp sử dụng.** Phạm vi: Phương trình 5 để lập cỡ mẫu theo KTC Bland–Altman xấp xỉ, với độ chệch/SD từ thí điểm. Giới hạn: Không phải phép tính lực thống kê cho KTC Carkeet; cần thông số và tập thí điểm xác định trước. [Nơi xác minh](https://www.degruyterbrill.com/document/doi/10.1515/ijb-2015-0039/html).

28. **mei2019.** Mei H, Wang J, Che H, Wang R, Cai Y. The clinical efficacy and safety of vancomycin loading dose: A systematic review and meta-analysis. Medicine (Baltimore). 2019;98(43):e17639. [Nguồn](https://doi.org/10.1097/MD.0000000000017639). **Đã xác minh metadata và tóm tắt.** Phạm vi: Tổng hợp bằng chứng liều nạp; giữ trong danh mục đề cương.

29. **olney2022.** Olney KB, Wallace KL, Mynatt RP, et al. Comparison of Bayesian-derived and first-order analytic equations for calculation of vancomycin area under the curve. Pharmacotherapy. 2022;42(4):284–291. [Nguồn](https://doi.org/10.1002/phar.2670). **Đã xác minh metadata và tóm tắt.** Phạm vi: Đối chiếu phương trình hai nồng độ với các phương án Bayesian. Giới hạn: Tương quan cao không chứng minh các phương pháp thay thế được cho từng bệnh nhân.

30. **pai2014.** Pai MP, Neely M, Rodvold KA, Lodise TP. Innovative approaches to optimizing the delivery of vancomycin in individual patients. Adv Drug Deliv Rev. 2014;77:50–57. [Nguồn](https://doi.org/10.1016/j.addr.2014.05.016). **Đã xác minh metadata và tóm tắt.** Phạm vi: Cơ sở cá thể hóa phơi nhiễm và các phương pháp AUC.

31. **palevsky2013.** Palevsky PM, Liu KD, Brophy PD, et al. KDOQI US commentary on the 2012 KDIGO clinical practice guideline for acute kidney injury. Am J Kidney Dis. 2013;61(5):649–672. [Nguồn](https://doi.org/10.1053/j.ajkd.2013.02.349). **Đã xác minh metadata và tóm tắt.** Phạm vi: Tiêu chí KDIGO và bối cảnh AKI; tài liệu đề cương. Giới hạn: Ứng dụng chỉ dùng tiêu chí creatinin, không có nước tiểu; không tự quy kết AKI do vancomycin.

32. **peduzzi1996.** Peduzzi P, Concato J, Kemper E, Holford TR, Feinstein AR. A simulation study of the number of events per variable in logistic regression analysis. J Clin Epidemiol. 1996;49(12):1373–1379. [Nguồn](https://doi.org/10.1016/S0895-4356(96)00236-3). **Đã xác minh metadata và tóm tắt.** Phạm vi: Cơ sở thận trọng về số biến so với số biến cố. Giới hạn: Ngưỡng EPV là quy tắc thực hành, không bảo đảm một mô hình ổn định trong mọi bộ dữ liệu.

33. **roberts2011.** Roberts JA, Taccone FS, Udy AA, Vincent JL, Jacobs F, Lipman J. Vancomycin dosing in critically ill patients: robust methods for improved continuous-infusion regimens. Antimicrob Agents Chemother. 2011;55(6):2704–2709. [Nguồn](https://doi.org/10.1128/AAC.01708-10). **Đã xác minh metadata và tóm tắt.** Phạm vi: Mô hình trên 206 bệnh nhân ICU nhiễm khuẩn huyết, truyền liên tục. Giới hạn: Nguồn tổng quan; không thêm vào ba phương trình nghiên cứu sau khi xem kết quả.

34. **rodvold1988.** Rodvold KA, Blum RA, Fischer JH, et al. Vancomycin pharmacokinetics in patients with various degrees of renal function. Antimicrob Agents Chemother. 1988;32(6):848–852. [Nguồn](https://doi.org/10.1128/AAC.32.6.848). **Đã đọc toàn văn/phần phương pháp sử dụng.** Phạm vi: Hình 1 trang 850: CL = 0,79 × CrCl +15,7; cả hai theo mL/phút/1,73 m²; CrCl đo 24 giờ. Giới hạn: CG thống nhất không chuẩn hóa BSA là áp dụng thích nghi; biến thể BSA vẫn thay CrCl đo bằng CG. [Nơi xác minh](https://journals.asm.org/doi/pdf/10.1128/aac.32.6.848?download=true).

35. **royston2006.** Royston P, Altman DG, Sauerbrei W. Dichotomizing continuous predictors in multiple regression: a bad idea. Stat Med. 2006;25(1):127–141. [Nguồn](https://doi.org/10.1002/sim.2331). **Đã xác minh metadata và tóm tắt.** Phạm vi: Giữ biến giải thích liên tục trong hồi quy. Giới hạn: Bài này bàn về biến dự báo liên tục, không phải nguồn duy nhất cho cách định nghĩa kết cục AUC.

36. **rybak2020.** Rybak MJ, Le J, Lodise TP, et al. Therapeutic monitoring of vancomycin for serious methicillin-resistant Staphylococcus aureus infections: a revised consensus guideline and review by ASHP, IDSA, PIDS, and SIDP. Am J Health Syst Pharm. 2020;77(11):835–864. [Nguồn](https://doi.org/10.1093/ajhp/zxaa036). **Đã đọc toàn văn/phần phương pháp sử dụng.** Phạm vi: Đích AUC/MIC 400–600 ở MRSA nghiêm trọng, MIC BMD 1 mg/L; phương pháp AUC và liều nạp. Giới hạn: Không chuyển đích PK thành chứng cứ hiệu quả lâm sàng cho mọi nhiễm khuẩn. [Nơi xác minh](https://www.idsociety.org/practice-guideline/vancomycin/).

37. **sheiner1981.** Sheiner LB, Beal SL. Some suggestions for measuring predictive performance. J Pharmacokinet Biopharm. 1981;9(4):503–512. [Nguồn](https://doi.org/10.1007/BF01060893). **Đã xác minh metadata và tóm tắt.** Phạm vi: Đo độ chệch/độ chính xác và tác động của sai số tham chiếu.

38. **turner2018.** Turner RB, Kojiro K, Shephard EA, et al. Review and Validation of Bayesian Dose-Optimizing Software and Equations for Calculation of the Vancomycin Area Under the Curve in Critically Ill Patients. Pharmacotherapy. 2018;38(12):1174–1183. [Nguồn](https://doi.org/10.1002/phar.2191). **Đã xác minh metadata và tóm tắt.** Phạm vi: Đánh giá nhiều phương pháp AUC ở bệnh nhân nặng. Giới hạn: Không suy diễn thành kiểm định của một ứng dụng khác hoặc dữ liệu chưa được đánh giá.

39. **vanbelle2024.** Vanbelle S, Hernandez Engelhart C, Blix E. A comprehensive guide to study the agreement and reliability of multi-observer ordinal data. BMC Med Res Methodol. 2024;24:310. [Nguồn](https://doi.org/10.1186/s12874-024-02431-y). **Đã xác minh metadata và tóm tắt.** Phạm vi: Tương đồng phân loại thứ bậc và trọng số kappa.

40. **strobe2007.** von Elm E, Altman DG, Egger M, et al. The Strengthening the Reporting of Observational Studies in Epidemiology (STROBE) statement: guidelines for reporting observational studies. Ann Intern Med. 2007;147(8):573–577. [Nguồn](https://doi.org/10.7326/0003-4819-147-8-200710160-00010). **Đã xác minh metadata và tóm tắt.** Phạm vi: Báo cáo thiết kế, đối tượng, sai lệch, ước lượng và giới hạn của nghiên cứu quan sát.

41. **vu2019.** Vu DH, Nguyen DA, Delattre IK, et al. Determination of optimal loading and maintenance doses for continuous infusion of vancomycin in critically ill patients: Population pharmacokinetic modelling and simulations for improved dosing schemes. Int J Antimicrob Agents. 2019;54(6):702–708. [Nguồn](https://doi.org/10.1016/j.ijantimicag.2019.09.018). **Đã xác minh metadata và tóm tắt.** Phạm vi: Mô hình vancomycin truyền liên tục trên quần thể ICU Việt Nam. Giới hạn: Khác đường triển khai truyền ngắt quãng; không chuyển liều mô phỏng thành khuyến cáo tại Đồng Nai.

42. **zasowski2018.** Zasowski EJ, Murray KP, Trinh TD, et al. Identification of Vancomycin Exposure-Toxicity Thresholds in Hospitalized Patients Receiving Intravenous Vancomycin. Antimicrob Agents Chemother. 2018;62(1):e01684-17. [Nguồn](https://doi.org/10.1128/AAC.01684-17). **Đã xác minh metadata và tóm tắt.** Phạm vi: 323 bệnh nhân hồi cứu đa trung tâm; phơi nhiễm sớm và độc thận. Giới hạn: Ngưỡng quan sát không thay thế đích 400–600 đã khóa.

43. **goti2019erratum.** Hospitalized Patients With and Without Hemodialysis Have Markedly Different Vancomycin Pharmacokinetics: A Population Pharmacokinetic Model-Based Analysis: Erratum. Ther Drug Monit. 2019;41(4):549. [Nguồn](https://doi.org/10.1097/FTD.0000000000000666). **Đã xác minh thư mục; chưa dùng như bằng chứng toàn văn.** Phạm vi: Xác nhận có đính chính chính thức cho bài Goti 2018. Giới hạn: Chưa tiếp cận được nội dung đính chính; không đánh dấu phương trình gốc đã được xác minh đầy đủ. [Nơi xác minh](https://pubmed.ncbi.nlm.nih.gov/31306395/).

44. **biagi2019.** Biagi MJ, Butler DA, Wenzler E. AUC-Based Monitoring of Vancomycin: Closing the Therapeutic Window. J Appl Lab Med. 2019;3(4):743–746. [Nguồn](https://doi.org/10.1373/jalm.2018.027391). **Đã xác minh thư mục; chưa dùng như bằng chứng toàn văn.** Phạm vi: Đã tìm được bài mà đề cương ghi chưa xác minh. Giới hạn: Bình luận trước hướng dẫn 2020; không dùng cửa sổ cũ 400–700 để thay đích nghiên cứu. [Nơi xác minh](https://academic.oup.com/jalm/article/3/4/743/5603151).

45. **tran2023.** Trần Thị Minh Đức, Đồng Ngọc Minh, Lê Thị Minh Hằng, và cs. Hiệu chỉnh liều vancomycin thông qua giám sát nồng độ thuốc với đích AUC dựa trên ước đoán Bayesian ở bệnh nhân hồi sức thần kinh: Kết quả bước đầu tại Bệnh viện Hữu nghị Việt Đức. Tạp chí Y học Quân sự. 2023;48(4):83–94. [Nguồn](https://doi.org/10.56535/jmpm.v48i4.319). **Đã xác minh metadata và tóm tắt.** Phạm vi: 62 bệnh nhân, tiến cứu tại hồi sức thần kinh; đích 400–600 bằng SmartDose AI. Giới hạn: Nhóm chuyên biệt và thiết kế hiệu chỉnh liều; không phải ngoại kiểm công thức CL của ứng dụng. [Nơi xác minh](https://jmpm.vn/index.php/jmpm/article/view/319).

46. **dailymedVanco.** DailyMed. Vancomycin hydrochloride for injection: prescribing information, sections 12.1–12.4. U.S. National Library of Medicine. Truy cập 07/12/2026. [Nguồn](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0543b2b5-b1c7-4ad6-b38c-3be0086f0e06). **Đã đọc toàn văn/phần phương pháp sử dụng.** Phạm vi: Cơ chế tác dụng và dược động học cơ bản của vancomycin. Giới hạn: Nhãn sản phẩm không thay thế hướng dẫn TDM hoặc quy trình bệnh viện.

