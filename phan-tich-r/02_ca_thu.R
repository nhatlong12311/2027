CH_THU <- list(sofa_dung_sf = FALSE, sofa_hfnc_la_hotro = FALSE, sofa_locf_ngay = FALSE,
               dot_tu_ngay = 1, aki_thamchieu_truoc_t24 = TRUE, xinve_ma5_la_rasong = TRUE,
               cr_ngay_codinh = c(2, 3, 7, 14), gio_quanh_lieudau = 24)

bang <- function(x, y) isTRUE(all.equal(as.numeric(x), as.numeric(y)))

chay_ca_thu <- function() {
  # 1. Thời gian
  ld  <- doc_ngaygio("01/12/2026 08:00")
  t0  <- doc_ngaygio("03/12/2026 14:00")
  t24 <- t0 + 24 * 3600
  stopifnot(
    "Thời gian: liều đầu đến T0 phải là 54 giờ" = bang(gio(t0, ld), 54),
    "Thời gian: T24 phải là 04/12/2026 14:00"   = format(t24, "%d/%m/%Y %H:%M") == "04/12/2026 14:00",
    "Thời gian: số sê-ri Excel 46357 + 8 giờ phải là 01/12/2026 08:00" =
      doc_ngaygio(as.character(46357 + 8 / 24)) == ld,
    "Thời gian: dạng năm-tháng-ngày phải đọc được" = doc_ngaygio("2026-12-01 08:00") == ld,
    "Mã thiếu: UNK phải thành thiếu" = is.na(doc_ngaygio("UNK"))
  )

  # 2. SOFA: ca A, B, C, D
  ca <- tibble(
    e02_pao2 = c(80, 80, 95, 80),       e03_fio2 = c(50, 50, 21, 50),  e04_spo2 = NA_real_,
    e05_hotro = c(3, 0, 0, 3),          e06_tieucau = c(90, 90, 210, 90),
    e07_bili = c(40, 40, 15, NA),       e08_map = c(NA, NA, 65, NA),
    e09_vanmach = c(1, 1, 0, 1),        e10_nora = c(0.08, 0.08, NA, 0.08),
    e11_adre = NA_real_,                e12_dopa = NA_real_,
    e13_dobu = c(0, 0, NA, 0),          e14_gcs = c(13, 13, 15, 13),
    e15_cr = c(180, 180, 95, 180),      e16_nuoctieu = NA_real_)
  s <- tinh_sofa(ca, CH_THU)
  stopifnot(
    "SOFA A: PaO2/FiO2 phải là 160"            = bang(s$r_pf[1], 160),
    "SOFA A: thành phần phải là 3/2/2/3/1/2"   = bang(unlist(s[1, TP_SOFA]), c(3, 2, 2, 3, 1, 2)),
    "SOFA A, B, C: tổng phải là 13, 12, 1"     = bang(s$r_sofa[1:3], c(13, 12, 1)),
    "SOFA B: hô hấp phải là 2"                 = bang(s$r_hh[2], 2),
    "SOFA D: thiếu bilirubin thì tổng trống"   = is.na(s$r_sofa[4]) && s$r_nmiss[4] == 1 && is.na(s$r_gan[4])
  )

  # 3. AKI: ca 1-4 và một ca bắt đầu điều trị thay thế thận
  moc <- tibble(study_id = c("AKI1", "AKI2", "AKI3", "AKI4", "AKI5"), t24 = t24,
                nen_umol = c(80, 80, 100, 200, 90), gio_kt_qs = 336,
                rrt_moi = c(0, 0, 0, 0, 1), gio_rrt = c(NA, NA, NA, NA, 50))
  cr <- tibble(study_id = c("AKI1", "AKI1", "AKI2", "AKI3", "AKI4", "AKI4"),
               cr_dt    = t24 + 3600 * c(-10, 20, 20, 20, -10, 20),
               cr_umol  = c(95, 125, 170, 360, 205, 225))
  dong <- tinh_aki_dong(cr, moc, CH_THU)
  tt   <- tom_tat_aki(dong, moc)
  sau  <- dong[dong$cr_gio > 0, ]
  stopifnot(
    "AKI 1: tăng 30, tỷ lệ 1,5625"            = bang(sau$cr_tang48[sau$study_id == "AKI1"], 30) &&
                                                 bang(sau$cr_tile[sau$study_id == "AKI1"], 1.5625),
    "AKI 4: tăng 20, tỷ lệ 1,125"             = bang(sau$cr_tang48[sau$study_id == "AKI4"], 20) &&
                                                 bang(sau$cr_tile[sau$study_id == "AKI4"], 1.125),
    "AKI: có/không phải là 1, 1, 1, 0, 1"     = bang(tt$aki14, c(1, 1, 1, 0, 1)),
    "AKI: giai đoạn phải là 1, 2, 3, 0, 3"    = bang(tt$aki_gd, c(1, 2, 3, 0, 3)),
    "AKI 5: giờ biến cố phải là 50"           = bang(tt$aki_gio[5], 50),
    "Đơn vị: 2,0 mg/dL phải là 176,8 µmol/L"  = bang(doi_umol(2, 2), 176.8)
  )

  # 4. Nhật ký thuốc: vancomycin ngày 1-6, linezolid ngày 7-8, còn sống đến ngày 14
  nk <- tibble(study_id = "D1", nk_ngay = 1:14,
               nk_vanco = c(rep(1, 6), rep(0, 8)),
               nk_line  = c(rep(0, 6), 1, 1, rep(0, 6)),
               nk_teico = 0, nk_khac = 0, nk_tinhtrang = 1)
  d <- tinh_dot(nk, tibble(study_id = "D1", lieudau = ld, t24 = t24), CH_THU)
  stopifnot(
    "Nhật ký: 6 ngày vancomycin trong 14 ngày"           = d$ngay_vanco14 == 6,
    "Nhật ký: 4 ngày thuốc kháng MRSA trong 7 ngày sau"  = d$ngay_mrsa7 == 4,
    "Nhật ký: 2 ngày linezolid trong 7 ngày sau"         = d$ngay_line7 == 2,
    "Nhật ký: 8 ngày sống không dùng vancomycin"         = d$ngay_song_khong_vanco14 == 8
  )

  # 5. Xếp hạng
  stopifnot(
    "Xếp hạng: còn sống, có biến chứng, không AKI là mức 3" = bang(xep_hang(2, 1, 0), 3),
    "Xếp hạng: tử vong là mức 5"                             = bang(xep_hang(3, NA, NA), 5),
    "Xếp hạng: thiếu tình trạng sống là mức 5"               = bang(xep_hang(9, 0, 0), 5)
  )
  message("Tất cả ca thử đều khớp.")
  invisible(TRUE)
}
