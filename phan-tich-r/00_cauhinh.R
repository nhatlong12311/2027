suppressPackageStartupMessages({
  library(readxl)
  library(dplyr)
  library(tidyr)
  library(lubridate)
})

CH <- list(
  tep_du_lieu  = "du_lieu/vanco_icu.xlsx",  # tệp Excel, hoặc thư mục chứa các tệp CSV
  thu_muc_xuat = "xuat",

  sofa_dung_sf            = FALSE,  # 9.1: dùng SpO2/FiO2 khi không có khí máu
  sofa_hfnc_la_hotro      = FALSE,  # 9.2: oxy lưu lượng cao tính là hỗ trợ hô hấp
  sofa_locf_ngay          = FALSE,  # 9.4: mang điểm thành phần gần nhất sang ngày 1-7 sau T24
  dot_tu_ngay             = 1,      # 9.5: 1 = đếm từ ngày kế sau ngày chứa T24; 0 = từ ngày chứa T24
  aki_thamchieu_truoc_t24 = TRUE,   # 9.6: giá trị tham chiếu 48 giờ được nằm trước T24
  xinve_ma5_la_rasong     = TRUE,   # 9.7: K07 = 5 tính là ra viện còn sống
  cr_ngay_codinh          = c(2, 3, 7, 14),  # ngày cố định sau T24 (phân tích độ nhạy AKI)
  gio_quanh_lieudau       = 24      # khoảng giờ quanh liều đầu để lấy creatinin (E24)
)
