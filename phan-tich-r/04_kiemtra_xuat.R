# Rscript phan-tich-r/04_kiemtra_xuat.R <thư mục CSV hoặc tệp Excel> <thư mục kết quả>
# Trong R, source("04_kiemtra_xuat.R") dùng đường dẫn khai báo ở 00_cauhinh.R.
tu_source <- sys.nframe() > 0L
tep_ma <- if (tu_source) sys.frame(1)$ofile else sub("^--file=", "", grep("^--file=", commandArgs(), value = TRUE)[1])
thu_muc_ma <- dirname(normalizePath(tep_ma, mustWork = TRUE))
source(file.path(thu_muc_ma, "00_cauhinh.R"), encoding = "UTF-8")
if (!tu_source) {
  tham_so <- commandArgs(trailingOnly = TRUE)
  if (!length(tham_so) %in% c(0, 2)) {
    stop("Cách chạy: Rscript phan-tich-r/04_kiemtra_xuat.R <đầu vào> <thư mục kết quả>", call. = FALSE)
  }
  if (length(tham_so) == 2) {
    CH$tep_du_lieu <- tham_so[1]
    CH$thu_muc_xuat <- tham_so[2]
  }
}
source(file.path(thu_muc_ma, "01_ham.R"), encoding = "UTF-8")
source(file.path(thu_muc_ma, "02_ca_thu.R"), encoding = "UTF-8")
chay_ca_thu()
source(file.path(thu_muc_ma, "03_dan_xuat.R"), encoding = "UTF-8")

# ---------- 8.1. Vấn đề cần đối chiếu với hồ sơ ----------
kiemtra <- bind_rows(
  tibble(study_id = character(), ma = character(), mo_ta = character()),
  loi(a, a$gio_den_t0 < 48 | a$gio_den_t0 > 72, "R04", "T0 nằm ngoài giờ 48-72 tính từ liều đầu"),
  loi(a, !a$tap_moc & !is.na(a$nhom_ghi), "T24", "Có G07 nhưng chưa xác nhận đủ điều kiện tại T24"),
  loi(a, a$nhom_ghi %in% 1 & gio(a$b06_lieucuoi_dt, a$t24) > 0, "R10", "Nhóm ngừng sớm nhưng liều cuối sau T24"),
  loi(a, is.na(a$sofa_ld) | is.na(a$sofa_t0), "R14", "Không tính được SOFA tại liều đầu hoặc T0"),
  loi(a, a$tap_moc & a$thieu_hc > 0, "R32", "Thiếu ít nhất một trong bảy biến hiệu chỉnh"),
  loi(a, is.na(a$nk_sodong) | a$nk_sodong != 14 | is.na(a$ngay_vanco14) | is.na(a$ngay_mrsa7), "R26", "Rà soát số dòng nhật ký và thông tin liều còn thiếu"),
  loi(a, a$tap_moc & is.na(a$tv28), "H2", "Chưa xác định tình trạng sống ngày 28"),
  loi(a, a$tv28 %in% 1 & (is.na(a$gio_tv) | a$gio_tv <= 0 | a$gio_tv > 672), "R28",
      "Tử vong 28 ngày nhưng thiếu giờ hoặc giờ nằm ngoài 28 ngày sau T24"),
  loi(a, a$tap_moc & is.na(a$bienchung), "H3", "Chưa có kết luận thẩm định biến chứng nhiễm khuẩn"),
  loi(a, a$bienchung %in% 1 & (is.na(a$gio_bc) | a$gio_bc <= 0), "R24", "Biến chứng thiếu giờ hoặc giờ trước T24"),
  loi(a, a$tap_aki & (is.na(a$aki14) | is.na(a$aki14_r) | a$aki14 != a$aki14_r), "R20",
      "Đối chiếu kết quả AKI xác nhận và kết quả R: thiếu giá trị hoặc hai bên khác nhau"),
  loi(a, a$aki14 %in% 1 & (is.na(a$aki_gio) | is.na(a$h14_gd_max)), "R21", "AKI thiếu giờ hoặc giai đoạn"),
  loi(a, a$tap_aki & a$cr_solan == 0, "H4", "Không có lần đo creatinin nào sau T24 trong cửa sổ"),
  loi(a, a$tap_aki & is.na(a$aki_loai), "H17", "Thiếu lý do kết thúc quan sát thận"),
  loi(a, a$tap_icu & is.na(a$icu_loai), "K03", "Chưa xác định hình thức rời ICU (K03 trống hoặc bằng 5)"),
  loi(a, a$tap_moc & is.na(a$vien_loai), "K07", "Thiếu hình thức ra viện"),
  loi(a, a$tap_moc & is.na(a$vanco_gio) & !(a$b07_xacminh %in% 0), "B06", "Thiếu giờ liều cuối")
)
if (n_cr_loai > 0) {
  kiemtra <- bind_rows(kiemtra, tibble(study_id = NA_character_, ma = "H08",
    mo_ta = paste(n_cr_loai, "dòng creatinin bị loại vì thiếu giờ, kết quả hoặc đơn vị")))
}

# ---------- 8.2. So với giá trị đã nhập hoặc do Excel tính ----------
lech <- bind_rows(
  tibble(khoa = character(), bien_nhap = character(), bien_r = character(), gia_tri_r = numeric(), gia_tri_nhap = numeric()),
  lapply(CH$cr_ngay_codinh, function(ngay) {
    so_sanh(a, paste0("cr_ngay", ngay), paste0("h10_cr_n", ngay), sai_so = 0.005001)
  }),
  so_sanh(a, "vanco_gio",        "b09_vanco_gio",   sai_so = 0.06),
  so_sanh(a, "gio_den_t0",       "d08_gio_den_t0",  sai_so = 0.06),
  so_sanh(a, "nhom_ghi",             "g08_nhom"),
  so_sanh(a, "nen_umol",         "h01_nen_umol",    sai_so = 0.05),
  so_sanh(a, "aki14_r",          "h11_aki_td"),
  so_sanh(a, "tv28",             "k11_tv28"),
  so_sanh(a, "bienchung",        "j14_bienchung"),
  so_sanh(a, "xephang",          "k16_xephang"),
  so_sanh(a, "ngay_vanco14",     "m01_ngay_vanco14"),
  so_sanh(a, "ngay_mrsa7",       "m02_ngay_mrsa7"),
  so_sanh(a, "ngay_line7",       "m03_ngay_line7"),
  so_sanh(a, "ngay_teico7",      "m03_ngay_teico7"),
  so_sanh(adsofa, "r_sofa",      "e20_sofa", khoa = c("study_id", "ls_moc"))
)

lech$ghi_chu <- if_else(grepl("^h10_cr_n", lech$bien_nhap),
  "H10 (µmol/L). R lấy lần cuối trong ngày; biểu mẫu GitHub lấy lần gần mốc nhất. Nhóm rà soát.",
  "")
cot_h10_thieu <- setdiff(paste0("h10_cr_n", CH$cr_ngay_codinh), names(a))
if (length(cot_h10_thieu)) {
  kiemtra <- bind_rows(kiemtra, tibble(study_id = NA_character_, ma = "H10",
    mo_ta = paste("Thiếu cột nguồn để đối chiếu:", paste(cot_h10_thieu, collapse = ", "))))
}

# ---------- 8.3. Sơ đồ tuyển mẫu và số liệu thiếu ----------
sodo_sangloc <- if ("s13_ketqua" %in% names(dl$sangloc)) count(dl$sangloc, s13_ketqua, name = "so_dot") else NULL
sodo_doanhe <- adsl %>%
  summarise(du_tieu_chi = n(), phan_nhom_duoc = sum(tap_moc),
            ngung_som = sum(nhom == 1, na.rm = TRUE), tiep_tuc = sum(nhom == 0, na.rm = TRUE),
            tap_nguy_co_aki = sum(tap_aki), tap_con_nam_icu = sum(tap_icu))
thieu_adsl <- adsl %>%
  filter(tap_moc == 1) %>%
  group_by(nhom) %>%
  summarise(across(everything(), ~ sum(is.na(.x))), .groups = "drop")

# ---------- 8.4. Xuất ----------
dir.create(CH$thu_muc_xuat, showWarnings = FALSE, recursive = TRUE)
luu <- function(d, ten) {
  if (is.null(d)) return(invisible(NULL))
  saveRDS(d, file.path(CH$thu_muc_xuat, paste0(ten, ".rds")))
  utils::write.csv(d, file.path(CH$thu_muc_xuat, paste0(ten, ".csv")),
                   row.names = FALSE, na = "", fileEncoding = "UTF-8")
}
luu(adsl, "adsl")                 # mỗi ca một dòng
luu(adcr, "adcr")                 # mỗi lần đo creatinin một dòng
luu(adsofa, "adsofa")             # mỗi mốc lâm sàng một dòng
luu(kiemtra, "kiemtra")
luu(lech, "lech")
luu(thieu_ma, "thieu_ma")
luu(thieu_adsl, "thieu_adsl")
luu(sodo_sangloc, "sodo_sangloc")
luu(sodo_doanhe, "sodo_doanhe")
writeLines(c(paste("Ngày chạy:", format(Sys.time(), "%d/%m/%Y %H:%M")),
             "Cấu hình:", utils::capture.output(utils::str(CH)), "",
             utils::capture.output(utils::sessionInfo())),
           file.path(CH$thu_muc_xuat, "nhat_ky_chay.txt"))

message("Đã xuất ", nrow(adsl), " ca. Vấn đề cần đối chiếu: ", nrow(kiemtra),
        ". Chỗ lệch với giá trị đã nhập: ", nrow(lech), ".")
