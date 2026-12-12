# ---------- 7.1. Đọc ----------
ten_bang <- c("sangloc", "chinh", "lamsang", "creat", "nhatky")
tho      <- doc_du_lieu(CH$tep_du_lieu, ten_bang)
thieu_ma <- bind_rows(Map(dem_thieu, tho, ten_bang))
dl       <- lapply(tho, chuan_hoa)

cot_so <- c("a02_tuoi", "a03_gioi", "a08_ckd", "a11_onhiem", "b07_xacminh", "b08_lydo_kt", "f01_betalactam",
            "g01_ds_rasoat", "g07_tt_t24", "g12_chuyen", "h01_cr_nen", "h01_donvi", "h02_nguon",
            "h04_aki_t24", "h05_rrt_t24", "h11_aki_xn", "h14_gd_max", "h16_rrt_moi", "h17_kt_qs",
            "j12_nang7", "j13_mrsa", "k01_icu_t24", "k03_ht_roi_icu", "k05_tainhap", "k07_ht_ravien",
            "k11_tt_n28", "k13_tv_noivien", "m04_khoilai", "n02_dotmoi", "n05_cdiff_xn",
            "n06_cdiff_kq", "n07_cdiff_truoc", "n08_khangthuoc", "n10_truoc")
cot_dt <- c("a05_vv_dt", "a06_icu_dt", "b01_lieudau_dt", "b05_ylngung_dt", "b06_lieucuoi_dt",
            "d07_t0_dt", "g13_ngungsau_dt", "g15_khoilai_dt", "h12_aki_dt", "h16_dt", "h17_dt",
            "j12_dt", "j13_dt", "k02_roi_icu_dt", "k06_ravien_dt", "k08_tv_dt")

c0 <- dl$chinh
# Giữ dấu xác nhận "Không áp dụng" của G13/G15 trước khi chuẩn hóa mã thiếu.
c0$g13_khong <- tho$chinh$g13_ngungsau_dt %in% c("NA", "N/A", "na")
c0$g15_khong <- tho$chinh$g15_khoilai_dt %in% c("NA", "N/A", "na")
can_cot(c0, "study_id", "chinh")
la_so(c0, cot_so, "chinh")
la_ngaygio(c0, cot_dt, "chinh")
khoa_duy_nhat(c0, "study_id", "chinh")
if (any(is.na(c0$b01_lieudau_dt) | is.na(c0$d07_t0_dt))) {
  stop("Có ca thiếu giờ liều đầu hoặc T0: ",
       paste(c0$study_id[is.na(c0$b01_lieudau_dt) | is.na(c0$d07_t0_dt)], collapse = ", "), call. = FALSE)
}

la_so(dl$lamsang, c("ls_moc", "ls_tinhtrang", "e17_lactat"), "lamsang")
khoa_duy_nhat(dl$lamsang, c("study_id", "ls_moc"), "lamsang")
la_so(dl$creat, c("cr_kq", "cr_donvi"), "creat")
la_ngaygio(dl$creat, "cr_dt", "creat")
khoa_duy_nhat(dl$nhatky, c("study_id", "nk_ngay"), "nhatky")

ma_rasong <- if (CH$xinve_ma5_la_rasong) c(1, 5) else 1
ma_chuyen <- if (CH$xinve_ma5_la_rasong) 4 else c(4, 5)

# Bản ghép ba nghiên cứu cung cấp cờ đối chiếu T24 riêng. Giữ G07 làm dữ liệu nguồn.
# Tệp cũ thiếu cờ này chỉ cho phép tái lập danh sách sơ bộ để rà soát.
tep_moc <- file.path(CH$tep_du_lieu, "moc_t24.csv")
co_moc <- file.exists(tep_moc)
if (co_moc) {
  moc <- doc_bang(CH$tep_du_lieu, "moc_t24")
  can_cot(moc, c("study_id", "du_moc_t24", "nhom_t24", "con_nam_vien_t24"), "moc_t24")
  khoa_duy_nhat(moc, "study_id", "moc_t24")
  if (!setequal(moc$study_id, c0$study_id)) stop("Mã ca ở moc_t24 và chinh khác nhau.")
  moc <- moc[match(c0$study_id, moc$study_id), ]
  c0$du_moc <- moc$du_moc_t24 %in% "1" & moc$con_nam_vien_t24 %in% "yes"
  if (any(c0$du_moc & !((moc$nhom_t24 %in% "1" & c0$g07_tt_t24 %in% 1) |
                         (moc$nhom_t24 %in% "0" & c0$g07_tt_t24 %in% 2))))
    stop("Nhóm T24 khác G07. Kiểm tra phiên bản các tệp.")
} else {
  if (file.exists(file.path(CH$tep_du_lieu, "doi_chieu.csv")) ||
      file.exists(file.path(CH$tep_du_lieu, "manifest.json"))) stop("Thiếu moc_t24.csv của bộ ghép.")
  warning("Tệp cũ thiếu xác nhận còn nằm viện tại T24. Chỉ dùng để đối chiếu.")
  c0$du_moc <- TRUE
}

# ---------- 7.2. Mốc thời gian, nhóm, tập phân tích, kết cục từ bảng chinh ----------
a <- c0 %>%
  mutate(
    lieudau    = b01_lieudau_dt,
    t0         = d07_t0_dt,
    t24        = d07_t0_dt + 24 * 3600,
    gio_den_t0 = gio(t0, lieudau),
    thu_t0     = wday(t0, week_start = 1),          # 1 = thứ Hai ... 7 = Chủ nhật

    # Phơi nhiễm và tập phân tích (mục 3.4 và 5.1 của Kế hoạch phân tích thống kê)
    nhom_ghi = case_when(g07_tt_t24 == 1 ~ 1, g07_tt_t24 == 2 ~ 0, TRUE ~ NA_real_),
    du_moc = du_moc & between(gio_den_t0, 48, 72) &
      (is.na(k06_ravien_dt) | k06_ravien_dt > t24) &
      (is.na(k08_tv_dt) | k08_tv_dt > t24),
    nhom    = if_else(du_moc, nhom_ghi, NA_real_),
    tap_moc = !is.na(nhom),
    tap_aki = tap_moc & h04_aki_t24 %in% 0 & h05_rrt_t24 %in% 0 & h02_nguon %in% c(1, 2) &
              !is.na(h01_cr_nen) & h01_cr_nen > 0 & h01_donvi %in% c(1, 2),
    tap_icu = tap_moc & k01_icu_t24 %in% 1,

    # Đặc điểm nền và hiệp biến không lấy từ bảng lamsang
    tuoi      = a02_tuoi,
    gioi      = a03_gioi,
    ckd       = if_else(a08_ckd == 9, NA_real_, as.numeric(a08_ckd == 1)),
    ophoi     = as.numeric(a11_onhiem <= 3),
    pip_t0    = as.numeric(f01_betalactam == 1),
    ds_rasoat = g01_ds_rasoat,
    chuyen_mrsa_khac = as.numeric(g12_chuyen >= 1),

    # H1. Thời gian dùng vancomycin
    vanco_gio   = if_else(b07_xacminh %in% 1 & b06_lieucuoi_dt >= lieudau, gio(b06_lieucuoi_dt, lieudau), NA_real_),
    ylngung_gio = gio(b05_ylngung_dt, lieudau),
    tv_khi_dung = as.numeric(b08_lydo_kt == 5),

    # H2. Tử vong 28 ngày (gồm xin về hấp hối)
    gio_ravien = gio(k06_ravien_dt, t24),
    gio_tv     = case_when(k07_ht_ravien == 2 ~ gio(k08_tv_dt, t24),
                           k07_ht_ravien == 3 ~ gio_ravien,
                           TRUE               ~ NA_real_),
    tv28    = case_when(k11_tt_n28 %in% c(3, 4) ~ 1, k11_tt_n28 %in% c(1, 2) ~ 0, TRUE ~ NA_real_),
    tv28_tg = case_when(tv28 == 1 ~ pmin(gio_tv / 24, 28), tv28 == 0 ~ 28, TRUE ~ NA_real_),
    tv28_s3 = coalesce(tv28, nhom),                 # S3: thiếu ở nhóm ngừng sớm = có biến cố
    tv28_s4 = case_when(k07_ht_ravien == 4 & gio_ravien <= 672 ~ 1, TRUE ~ tv28),
    tv28_s5 = case_when(k11_tt_n28 == 3 ~ 1, k11_tt_n28 %in% c(1, 2, 4) ~ 0, TRUE ~ NA_real_),
    tv_noivien = k13_tv_noivien,

    # H3. Biến chứng nhiễm khuẩn
    bienchung = case_when(j12_nang7 == 1 | j13_mrsa == 1 ~ 1,
                          j12_nang7 == 0 & j13_mrsa == 0 ~ 0,
                          TRUE                           ~ NA_real_),
    bc_nang7  = if_else(j12_nang7 == 9, NA_real_, j12_nang7),
    bc_mrsa30 = if_else(j13_mrsa == 9, NA_real_, j13_mrsa),
    gio_nang  = if_else(j12_nang7 == 1, gio(j12_dt, t24), NA_real_),
    gio_mrsa  = if_else(j13_mrsa == 1, gio(j13_dt, t24), NA_real_),
    gio_bc    = pmin(gio_nang, gio_mrsa, na.rm = TRUE),
    bienchung_s3 = coalesce(bienchung, nhom),
    # Loại biến cố: 1 biến chứng; 2 tử vong hoặc xin về hấp hối; 3 ra viện còn sống;
    #               4 chuyển viện; 0 hết ngày 30 không biến cố
    bc_loai = case_when(
      is.na(bienchung)                                  ~ NA_real_,
      bienchung == 1                                    ~ 1,
      !is.na(gio_tv) & gio_tv <= 720                    ~ 2,
      k07_ht_ravien %in% ma_rasong & gio_ravien <= 720  ~ 3,
      k07_ht_ravien %in% ma_chuyen & gio_ravien <= 720  ~ 4,
      TRUE                                              ~ 0),
    bc_tg = case_when(bc_loai == 1          ~ gio_bc / 24,
                      bc_loai == 2          ~ gio_tv / 24,
                      bc_loai %in% c(3, 4)  ~ gio_ravien / 24,
                      bc_loai == 0          ~ 30,
                      TRUE                  ~ NA_real_),

    # Thời gian nằm viện từ T24: 1 ra viện còn sống; 2 tử vong hoặc xin về hấp hối;
    #                            3 chuyển viện; 0 còn nằm viện tại ngày 28
    vien_loai = case_when(k07_ht_ravien %in% ma_rasong ~ 1, k07_ht_ravien %in% c(2, 3) ~ 2,
                          k07_ht_ravien %in% ma_chuyen ~ 3, k07_ht_ravien == 6 ~ 0, TRUE ~ NA_real_),
    vien_tg   = if_else(k07_ht_ravien %in% 6, 28, gio_ravien / 24),
    vien_loai = if_else(!is.na(vien_tg) & vien_tg > 28, 0, vien_loai),
    vien_tg   = pmin(vien_tg, 28),
    vien_tong_ngay = gio(k06_ravien_dt, a05_vv_dt) / 24,

    # Thời gian nằm ICU từ T24 (chỉ tập còn nằm ICU tại T24)
    icu_loai = case_when(!tap_icu ~ NA_real_, k03_ht_roi_icu %in% c(1, 2) ~ 1,
                         k03_ht_roi_icu %in% c(3, 4) ~ 2, k03_ht_roi_icu == 6 ~ 3,
                         k03_ht_roi_icu == 7 ~ 0, TRUE ~ NA_real_),   # K03 = 5: chưa xác định
    icu_tg   = case_when(!tap_icu | k03_ht_roi_icu %in% 5 ~ NA_real_, k03_ht_roi_icu %in% 7 ~ 28,
                         TRUE ~ gio(k02_roi_icu_dt, t24) / 24),
    icu_loai = if_else(!is.na(icu_tg) & icu_tg > 28, 0, icu_loai),
    icu_tg   = pmin(icu_tg, 28),
    icu_tong_ngay = if_else(tap_icu & !(k03_ht_roi_icu %in% 5), gio(k02_roi_icu_dt, a06_icu_dt) / 24, NA_real_),

    # Kết cục phụ khác
    dotmoi    = n02_dotmoi,
    tainhap   = k05_tainhap,
    cdiff     = as.numeric(n06_cdiff_kq %in% 1 & !(n07_cdiff_truoc %in% 1)),
    cdiff_xn  = n05_cdiff_xn,
    khang_moi = as.numeric(n08_khangthuoc %in% c(1, 2) & !(n10_truoc %in% 1)),
    khoilai_vanco = if_else(m04_khoilai == 8, NA_real_, m04_khoilai),

    # Tập theo điều trị thực nhận: thời điểm rời chiến lược ban đầu
    gio_khoilai  = gio(g15_khoilai_dt, t24),
    gio_ngungsau = gio(g13_ngungsau_dt, t24),
    roi_cl = case_when(nhom == 1 & g15_khong ~ 0,
                       nhom == 0 & g13_khong ~ 0,
                       nhom == 1 & gio_khoilai > 0 &
                         (is.na(gio_ravien) | gio_khoilai <= gio_ravien) ~ 1,
                       nhom == 0 & gio_ngungsau > 0 &
                         (is.na(gio_ravien) | gio_ngungsau <= gio_ravien) ~ as.numeric(gio_ngungsau <= 48),
                       TRUE ~ NA_real_),
    roi_cl_gio = case_when(roi_cl == 1 & nhom == 1 ~ gio_khoilai,
                           roi_cl == 1 & nhom == 0 ~ gio_ngungsau,
                           TRUE                    ~ NA_real_)
  )

# ---------- 7.3. SOFA tại ba mốc và hằng ngày ----------
ls <- tinh_sofa(dl$lamsang, CH)
if (CH$sofa_locf_ngay) ls <- ap_dung_locf(ls)

ls_moc3 <- ls %>%
  filter(ls_moc %in% 1:3) %>%
  transmute(study_id, moc = c("ld", "t0", "t24")[ls_moc],
            sofa = r_sofa, sofa_nmiss = r_nmiss, hotro = e05_hotro,
            vanmach = e09_vanmach, cr = e15_cr, lactat = e17_lactat) %>%
  pivot_wider(names_from = moc, values_from = c(sofa, sofa_nmiss, hotro, vanmach, cr, lactat))
can_cot(ls_moc3, c("sofa_ld", "sofa_t0", "sofa_t24", "hotro_ld", "hotro_t0", "vanmach_ld",
                   "vanmach_t0", "cr_t0", "lactat_t0"), "lamsang (thiếu dòng mốc 1-3)")

adsofa <- ls %>%
  left_join(select(ls_moc3, study_id, sofa_t24), by = "study_id") %>%
  mutate(sofa_tang = if_else(ls_moc >= 4, r_sofa - sofa_t24, NA_real_))

sofa_ngay <- adsofa %>%
  filter(ls_moc >= 4) %>%
  group_by(study_id) %>%
  summarise(
    sofa_songay     = sum(!is.na(sofa_tang)),
    sofa_tang2      = if (any(sofa_tang >= 2, na.rm = TRUE)) 1 else if (all(is.na(sofa_tang))) NA_real_ else 0,
    sofa_tang2_ngay = if (any(sofa_tang >= 2, na.rm = TRUE)) min(ls_moc[which(sofa_tang >= 2)]) - 3 else NA_real_,
    .groups = "drop")

# ---------- 7.4. Creatinin và AKI ----------
cr_tat_ca <- dl$creat %>% transmute(study_id, cr_dt, cr_umol = doi_umol(cr_kq, cr_donvi))
cr        <- filter(cr_tat_ca, !is.na(cr_dt), !is.na(cr_umol))
n_cr_loai <- nrow(cr_tat_ca) - nrow(cr)        # dòng thiếu giờ, kết quả hoặc đơn vị

moc <- a %>%
  transmute(study_id, lieudau, t0, t24,
            nen_umol  = doi_umol(h01_cr_nen, h01_donvi),
            gio_kt_qs = pmin(gio(h17_dt, t24), 336, na.rm = TRUE),
            rrt_moi   = h16_rrt_moi,
            gio_rrt   = if_else(h16_rrt_moi %in% 1, gio(h16_dt, t24), NA_real_))

adcr   <- tinh_aki_dong(cr, moc, CH)           # mỗi lần đo một dòng
aki_tt <- tom_tat_aki(adcr, moc)

cr_truoc <- cr %>%
  inner_join(select(moc, study_id, t24), by = "study_id") %>%
  filter(cr_dt <= t24) %>%
  select(study_id, cr_dt, cr_umol)

# Độ nhạy (a): sau T24 chỉ xét creatinin tại các ngày cố định; giữ mọi giá trị trước T24
cr_cd  <- chon_ngay_codinh(cr, moc, CH$cr_ngay_codinh)
aki_cd <- tom_tat_aki(
  tinh_aki_dong(bind_rows(cr_truoc, select(cr_cd, study_id, cr_dt, cr_umol)), moc, CH), moc)
h10 <- cr_cd %>%
  mutate(ngay_sau = factor(ngay_sau, levels = CH$cr_ngay_codinh)) %>%
  select(study_id, ngay_sau, cr_umol) %>%
  pivot_wider(names_from = ngay_sau, values_from = cr_umol, names_prefix = "cr_ngay", names_expand = TRUE)

# Độ nhạy (b): lấy creatinin gần nhất tại hoặc trước T24 làm nền
cr_truoc_t24 <- cr_truoc %>%
  group_by(study_id) %>%
  slice_max(cr_dt, n = 1, with_ties = FALSE) %>%
  ungroup() %>%
  select(study_id, cr_truoc_t24 = cr_umol)
moc_b <- moc %>%
  select(-nen_umol) %>%
  left_join(rename(cr_truoc_t24, nen_umol = cr_truoc_t24), by = "study_id")
aki_b <- tom_tat_aki(tinh_aki_dong(cr, moc_b, CH), moc_b)

# E24: xu hướng creatinin từ quanh liều đầu đến T0
cr_m <- inner_join(cr, select(moc, study_id, lieudau, t0), by = "study_id")
cr_gan_t0 <- cr_m %>%
  filter(cr_dt <= t0) %>%
  group_by(study_id) %>%
  slice_max(cr_dt, n = 1, with_ties = FALSE) %>%
  ungroup() %>%
  select(study_id, cr_gan_t0 = cr_umol)
cr_gan_ld <- cr_m %>%
  mutate(lech = abs(gio(cr_dt, lieudau))) %>%
  filter(lech <= CH$gio_quanh_lieudau) %>%
  group_by(study_id) %>%
  slice_min(lech, n = 1, with_ties = FALSE) %>%
  ungroup() %>%
  select(study_id, cr_gan_ld = cr_umol)

# ---------- 7.5. Số ngày dùng thuốc ----------
dot <- tinh_dot(dl$nhatky, moc, CH)

# ---------- 7.6. Ghép và tính các biến còn lại ----------
a <- a %>%
  left_join(ls_moc3, by = "study_id") %>%
  left_join(sofa_ngay, by = "study_id") %>%
  left_join(select(moc, study_id, nen_umol), by = "study_id") %>%
  left_join(select(aki_tt, study_id, gio_kt_qs, cr_solan, aki14_r = aki14,
                   aki_gio_r = aki_gio, aki_gd_r = aki_gd), by = "study_id") %>%
  left_join(select(aki_cd, study_id, aki14_cd = aki14), by = "study_id") %>%
  left_join(select(aki_b, study_id, aki14_nen_t24 = aki14), by = "study_id") %>%
  left_join(h10, by = "study_id") %>%
  left_join(cr_truoc_t24, by = "study_id") %>%
  left_join(cr_gan_t0, by = "study_id") %>%
  left_join(cr_gan_ld, by = "study_id") %>%
  left_join(dot, by = "study_id") %>%
  mutate(
    # Bảy hiệp biến của mô hình điểm xu hướng (mục 5.3 của Kế hoạch phân tích thống kê)
    sofa_thaydoi = sofa_t0 - sofa_ld,
    thomay_t0    = as.numeric(hotro_t0 == 3),
    thieu_hc     = rowSums(is.na(cbind(sofa_thaydoi, sofa_t0, vanmach_t0, thomay_t0,
                                       cr_t0, pip_t0, ophoi))),
    # Diễn biến trước T0 (E22-E24)
    thomay_moi  = as.numeric(hotro_t0 == 3 & hotro_ld < 3),
    vanmach_moi = as.numeric(vanmach_t0 == 1 & vanmach_ld == 0),
    cr_xuhuong  = cr_gan_t0 - cr_gan_ld,

    # H4. AKI mới 14 ngày, chỉ trong tập nguy cơ AKI
    aki14 = if_else(tap_aki, h11_aki_xn, NA_real_),
    across(c(aki14_r, aki14_cd, aki14_nen_t24), ~ if_else(tap_aki, .x, NA_real_)),
    aki_gio = if_else(aki14 == 1, gio(h12_aki_dt, t24), NA_real_),
    # Loại biến cố: 1 AKI; 2 tử vong hoặc xin về hấp hối; 3 ra viện còn sống;
    #               4 chuyển viện; 0 hết ngày 14 không biến cố
    aki_loai = case_when(!tap_aki | is.na(aki14) ~ NA_real_,
                         aki14 == 1 & aki_gio > 0 & aki_gio <= 336 &
                           (is.na(h17_dt) | h12_aki_dt <= h17_dt) ~ 1,
                         aki14 == 1 ~ NA_real_,
                         h17_kt_qs %in% 2:4 & (is.na(h17_dt) | h17_dt <= t24 | gio(h17_dt, t24) > 336) ~ NA_real_,
                         h17_kt_qs == 1 & gio(h17_dt, t24) < 336 ~ NA_real_,
                         h17_kt_qs == 3 ~ 2,
                         h17_kt_qs == 2 ~ 3, h17_kt_qs == 4 ~ 4, h17_kt_qs == 1 ~ 0,
                         TRUE ~ NA_real_),
    aki_tg   = case_when(is.na(aki_loai) ~ NA_real_, aki14 == 1 ~ aki_gio / 24, h17_kt_qs == 1 ~ 14,
                         TRUE ~ pmin(gio_kt_qs / 24, 14)),
    aki_gd2  = case_when(!tap_aki | is.na(aki14) ~ NA_real_,
                         aki14 == 1 & (h14_gd_max >= 2 | h16_rrt_moi %in% 1) ~ 1,
                         TRUE ~ 0),
    cr_solan_ngay = if_else(gio_kt_qs > 0, cr_solan / (gio_kt_qs / 24), NA_real_),

    # Xếp hạng tổng hợp tại ngày 28
    xephang = xep_hang(k11_tt_n28, bienchung, aki14)
  )

bien_adsl <- c(
  "study_id", "lieudau", "t0", "t24", "gio_den_t0", "thu_t0",
  "nhom", "tap_moc", "tap_aki", "tap_icu",
  "tuoi", "gioi", "ckd", "ophoi", "pip_t0", "ds_rasoat", "chuyen_mrsa_khac",
  "sofa_ld", "sofa_t0", "sofa_t24", "sofa_thaydoi", "vanmach_t0", "thomay_t0", "cr_t0",
  "lactat_t0", "thomay_moi", "vanmach_moi", "cr_xuhuong", "thieu_hc",
  "vanco_gio", "ylngung_gio", "tv_khi_dung", "ngay_vanco14", "ngay_song_khong_vanco14",
  "tv28", "tv28_tg", "tv28_s3", "tv28_s4", "tv28_s5", "tv_noivien",
  "bienchung", "bc_nang7", "bc_mrsa30", "bc_loai", "bc_tg", "bienchung_s3",
  "sofa_tang2", "sofa_tang2_ngay", "sofa_songay",
  "aki14", "aki_gio", "aki_loai", "aki_tg", "aki_gd2", "aki14_r", "aki_gd_r", "aki14_cd",
  "aki14_nen_t24", "nen_umol", "cr_truoc_t24", "cr_solan", "cr_solan_ngay",
  paste0("cr_ngay", CH$cr_ngay_codinh),
  "icu_tg", "icu_loai", "icu_tong_ngay", "vien_tg", "vien_loai", "vien_tong_ngay",
  "dotmoi", "tainhap", "cdiff", "cdiff_xn", "khang_moi", "khoilai_vanco",
  "ngay_mrsa7", "ngay_line7", "ngay_teico7",
  "roi_cl", "roi_cl_gio", "xephang")

adsl <- a %>%
  select(all_of(bien_adsl)) %>%
  mutate(across(starts_with("tap_"), as.numeric))
