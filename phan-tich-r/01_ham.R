# ---------- Đọc và chuẩn hóa ----------
MA_THIEU  <- c("", "NA", "N/A", "na", "UNK", "unk")
BIEN_CHU  <- c("study_id", "scr_id")
BIEN_NGAY <- c("f02_pip_bd_d", "f02_pip_kt_d", "f04_ngay", "h01_ngay", "n01_caithien_d",
               "n03_ngay", "n05_ngay", "n09_ngay", "k12_ngay", "q01_ngay", "q02_ngay")

doc_bang <- function(tep, ten) {
  if (!dir.exists(tep) && grepl("\\.xlsx?$", tep, ignore.case = TRUE)) {
    if (!ten %in% excel_sheets(tep)) stop("Thiếu trang tính: ", ten, call. = FALSE)
    read_excel(tep, sheet = ten, col_types = "text")
  } else {
    f <- file.path(tep, paste0(ten, ".csv"))
    if (!file.exists(f)) stop("Thiếu tệp: ", f, call. = FALSE)
    as_tibble(utils::read.csv(f, colClasses = "character", check.names = FALSE,
                              na.strings = character(), fileEncoding = "UTF-8-BOM"))
  }
}

# Bản xuất của biểu mẫu tách các phiếu một dòng mỗi ca thành nhiều CSV.
doc_du_lieu <- function(tep, ten_bang) {
  tu_phieu <- dir.exists(tep) && file.exists(file.path(tep, "nen.csv"))
  if (!file.exists(tep)) stop("Không tìm thấy đầu vào: ", tep, call. = FALSE)
  if (dir.exists(tep) && file.exists(file.path(tep, "sangloc.csv")) &&
      !file.exists(file.path(tep, "chinh.csv"))) {
    sl <- doc_bang(tep, "sangloc")
    if (!any(sl$s13_ketqua %in% "1")) stop("Sổ sàng lọc chưa có ca vào đoàn hệ.", call. = FALSE)
  }
  lap_trong <- list(creat = c("study_id", "cr_stt", "cr_dt", "cr_kq", "cr_donvi"),
                    nhatky = c("study_id", "nk_ngay", "nk_vanco", "nk_line", "nk_teico", "nk_khac", "nk_tinhtrang"))
  doc <- function(b) {
    if (tu_phieu && b %in% names(lap_trong) && !file.exists(file.path(tep, paste0(b, ".csv")))) {
      # xuat-bang.cjs bỏ qua tệp khi cả bảng có 0 dòng.
      message("Bản xuất chưa có bảng ", b, "; dùng bảng 0 dòng.")
      return(as_tibble(setNames(rep(list(character()), length(lap_trong[[b]])), lap_trong[[b]])))
    }
    d <- doc_bang(tep, b)
    names(d) <- tolower(trimws(names(d)))
    if (anyDuplicated(names(d))) stop("Trùng tên cột trong bảng ", b, call. = FALSE)
    can_cot(d, "study_id", b)
    d$study_id <- lam_sach(d$study_id)
    d
  }
  dl <- setNames(lapply(ten_bang, doc), ten_bang)
  khoa_duy_nhat(dl$chinh, "study_id", "chinh")
  ids <- dl$chinh$study_id
  if (!length(ids)) stop("Chưa có ca trong bảng chinh.", call. = FALSE)
  if (tu_phieu) {
    bang_don <- c("nen", "vanco", "mui", "t0", "thuoc", "quyetdinh", "cuaso", "mrsa_sd",
                  "than", "bienchung", "ketluan", "visinh_sau", "ketcuc", "hoantat")
    for (b in bang_don) {
      d <- doc(b)
      khoa_duy_nhat(d, "study_id", b)
      if (!setequal(ids, d$study_id)) stop("Mã ca của ", b, " khác bảng chinh.", call. = FALSE)
      trung <- setdiff(intersect(names(dl$chinh), names(d)), "study_id")
      if (length(trung)) stop("Cột trùng khi ghép ", b, ": ", paste(trung, collapse = ", "), call. = FALSE)
      dl$chinh <- left_join(dl$chinh, d, by = "study_id")
    }
  }
  for (b in c("creat", "nhatky", "lamsang")) {
    if (any(!dl[[b]]$study_id %in% ids)) stop("Có mã ca ở ", b, " không thuộc bảng chinh.", call. = FALSE)
  }
  if ("s13_ketqua" %in% names(dl$sangloc)) {
    vao <- dl$sangloc$study_id[dl$sangloc$s13_ketqua %in% "1"]
    if (anyNA(vao) || anyDuplicated(vao) || !setequal(ids, vao)) {
      stop("Đối chiếu mã ca giữa các đợt S13 = 1 và bảng chinh.", call. = FALSE)
    }
  }
  dl
}

lam_sach <- function(x) {
  x <- trimws(as.character(x))
  x[x %in% MA_THIEU] <- NA_character_
  x
}

# Đọc ngày giờ: số sê-ri Excel, dd/mm/yyyy hh:mm, hoặc yyyy-mm-dd hh:mm.
# Kết quả là giờ đồng hồ tại chỗ, gắn nhãn UTC.
doc_ngaygio <- function(x) {
  x  <- lam_sach(x)
  so <- suppressWarnings(as.numeric(x))
  kq <- as.POSIXct(rep(NA_real_, length(x)), origin = "1970-01-01", tz = "UTC")
  i  <- !is.na(so)
  kq[i] <- as.POSIXct(round((so[i] - 25569) * 1440) * 60, origin = "1970-01-01", tz = "UTC")
  j  <- !i & !is.na(x)
  if (any(j)) {
    kq[j] <- parse_date_time(x[j],
                             orders = c("dmY HM", "dmY HMS", "Ymd HM", "Ymd HMS", "dmY", "Ymd"),
                             tz = "UTC", quiet = TRUE)
  }
  if (any(!is.na(x) & is.na(kq))) stop("Có ngày giờ sai định dạng.", call. = FALSE)
  kq
}

chuan_hoa <- function(d) {
  names(d) <- tolower(trimws(names(d)))
  for (v in names(d)) {
    x <- lam_sach(d[[v]])
    # Chỉ giải mã 8/9 ở trường phân loại dùng trong phép tính và dành riêng hai mã này.
    # A11 có ổ nhiễm 8/9; K11 giữ 9 cho xếp hạng. Giá trị đo bằng 8/9 luôn là số thật.
    if (v %in% c("a03_gioi","a08_ckd","b07_xacminh","b08_lydo_kt","f01_betalactam","g01_ds_rasoat",
                 "g07_tt_t24","g12_chuyen","h01_donvi","h02_nguon","h04_aki_t24","h05_rrt_t24","h11_aki_xn",
                 "h14_gd_max","h16_rrt_moi","h17_kt_qs","j12_nang7","j13_mrsa","k01_icu_t24","k03_ht_roi_icu",
                 "k05_tainhap","k07_ht_ravien","k13_tv_noivien","m04_khoilai","n02_dotmoi","n05_cdiff_xn",
                 "n06_cdiff_kq","n07_cdiff_truoc","n08_khangthuoc","n10_truoc","e05_hotro","e09_vanmach",
                 "e13_dobu","ls_tinhtrang","nk_vanco","nk_line","nk_teico","nk_khac","nk_tinhtrang")) {
      x[x %in% c("8","9")] <- NA_character_
    }
    if (v == "k11_tt_n28") x[x %in% "8"] <- NA_character_
    if (v %in% BIEN_CHU) {
      d[[v]] <- x
    } else if (grepl("_dt$", v)) {
      d[[v]] <- doc_ngaygio(x)
    } else if (v %in% BIEN_NGAY) {
      d[[v]] <- as.Date(doc_ngaygio(x))
    } else {
      so <- suppressWarnings(as.numeric(gsub(",", ".", x, fixed = TRUE)))
      d[[v]] <- if (all(is.na(so) == is.na(x))) so else x   # giữ văn bản nếu có ô không phải số
    }
  }
  d
}

dem_thieu <- function(d, ten_bang) {
  bind_rows(lapply(names(d), function(v) {
    x <- trimws(as.character(d[[v]]))
    tibble(bang = ten_bang, bien = tolower(v), n = length(x),
           n_trong = sum(is.na(x) | x == ""),
           n_na    = sum(x %in% c("NA", "N/A", "na")),
           n_unk   = sum(x %in% c("UNK", "unk")))
  }))
}

# ---------- Kiểm tra đầu vào ----------
can_cot <- function(d, cot, ten_bang) {
  thieu <- setdiff(cot, names(d))
  if (length(thieu)) stop("Bảng ", ten_bang, " thiếu cột: ", paste(thieu, collapse = ", "), call. = FALSE)
  invisible(TRUE)
}

la_so <- function(d, cot, ten_bang) {
  can_cot(d, cot, ten_bang)
  sai <- cot[!vapply(d[cot], is.numeric, logical(1))]
  if (length(sai)) stop("Bảng ", ten_bang, ": cột có giá trị không phải số (kiểm tra lỗi nhập): ",
                        paste(sai, collapse = ", "), call. = FALSE)
  invisible(TRUE)
}

la_ngaygio <- function(d, cot, ten_bang) {
  can_cot(d, cot, ten_bang)
  sai <- cot[!vapply(d[cot], inherits, logical(1), what = "POSIXct")]
  if (length(sai)) stop("Bảng ", ten_bang, ": cột không đọc được thành ngày giờ: ",
                        paste(sai, collapse = ", "), call. = FALSE)
  invisible(TRUE)
}

khoa_duy_nhat <- function(d, khoa, ten_bang) {
  can_cot(d, khoa, ten_bang)
  if (anyNA(d[khoa])) stop("Thiếu khóa trong bảng ", ten_bang, call. = FALSE)
  if (anyDuplicated(d[khoa]) > 0) {
    stop("Bảng ", ten_bang, " có dòng trùng khóa (", paste(khoa, collapse = " + "), ")", call. = FALSE)
  }
  invisible(TRUE)
}

# ---------- Hàm dùng chung ----------
gio <- function(den, tu) as.numeric(difftime(den, tu, units = "hours"))

doi_umol <- function(gia_tri, don_vi) {
  case_when(don_vi == 2 ~ gia_tri * 88.4, don_vi == 1 ~ gia_tri, TRUE ~ NA_real_)
}

xep_hang <- function(tt_n28, bienchung, aki) {
  case_when(tt_n28 %in% c(3, 4, 9)          ~ 5,
            !(tt_n28 %in% c(1, 2)) | is.na(bienchung) | is.na(aki) ~ NA_real_,
            TRUE                            ~ 1 + 2 * bienchung + aki)
}

# ---------- SOFA (mục 5.2 của Từ điển dữ liệu) ----------
COT_SOFA <- c("e02_pao2", "e03_fio2", "e04_spo2", "e05_hotro", "e06_tieucau", "e07_bili", "e08_map",
              "e09_vanmach", "e10_nora", "e11_adre", "e12_dopa", "e13_dobu", "e14_gcs", "e15_cr",
              "e16_nuoctieu")
TP_SOFA  <- c("r_hh", "r_dm", "r_gan", "r_th", "r_tk", "r_than")

tinh_sofa <- function(d, ch) {
  la_so(d, COT_SOFA, "lamsang")
  muc_hotro <- if (ch$sofa_hfnc_la_hotro) 1 else 2
  d %>%
    mutate(
      r_pf = if_else(!is.na(e02_pao2) & !is.na(e03_fio2), e02_pao2 / (e03_fio2 / 100), NA_real_),
      r_sf = if_else(is.na(r_pf) & !is.na(e04_spo2) & !is.na(e03_fio2) & e04_spo2 <= 97,
                     e04_spo2 / (e03_fio2 / 100), NA_real_),
      tmp_hotro = e05_hotro >= muc_hotro,
      tmp_hh_pf = case_when(
        is.na(r_pf) | is.na(e05_hotro) ~ NA_real_,
        r_pf >= 400                    ~ 0,
        r_pf >= 300                    ~ 1,
        r_pf >= 200 | !tmp_hotro       ~ 2,
        r_pf >= 100                    ~ 3,
        TRUE                           ~ 4),
      tmp_hh_sf = case_when(
        is.na(r_sf) | is.na(e05_hotro) ~ NA_real_,
        r_sf >= 292                    ~ 0,
        r_sf >= 264                    ~ 1,
        r_sf >= 221 | !tmp_hotro       ~ 2,
        r_sf >= 148                    ~ 3,
        TRUE                           ~ 4),
      r_hh = if (ch$sofa_dung_sf) coalesce(tmp_hh_pf, tmp_hh_sf) else tmp_hh_pf,
      r_hh_nguon = case_when(!is.na(tmp_hh_pf)                    ~ "PaO2/FiO2",
                             ch$sofa_dung_sf & !is.na(tmp_hh_sf)  ~ "SpO2/FiO2",
                             TRUE                                 ~ NA_character_),
      r_dm = case_when(is.na(e06_tieucau) ~ NA_real_, e06_tieucau >= 150 ~ 0, e06_tieucau >= 100 ~ 1,
                       e06_tieucau >= 50 ~ 2, e06_tieucau >= 20 ~ 3, TRUE ~ 4),
      r_gan = case_when(is.na(e07_bili) ~ NA_real_, e07_bili < 20 ~ 0, e07_bili < 33 ~ 1,
                        e07_bili < 102 ~ 2, e07_bili <= 204 ~ 3, TRUE ~ 4),
      tmp_dopa = coalesce(e12_dopa, 0),
      tmp_adre = coalesce(e11_adre, 0),
      tmp_nora = coalesce(e10_nora, 0),
      r_th = case_when(
        is.na(e09_vanmach)                               ~ NA_real_,
        tmp_dopa > 15 | tmp_adre > 0.1 | tmp_nora > 0.1  ~ 4,
        tmp_dopa > 5  | tmp_adre > 0   | tmp_nora > 0    ~ 3,
        tmp_dopa > 0  | coalesce(e13_dobu, 0) == 1       ~ 2,
        is.na(e08_map)                                   ~ NA_real_,
        e08_map < 70                                     ~ 1,
        TRUE                                             ~ 0),
      r_tk = case_when(is.na(e14_gcs) ~ NA_real_, e14_gcs == 15 ~ 0, e14_gcs >= 13 ~ 1,
                       e14_gcs >= 10 ~ 2, e14_gcs >= 6 ~ 3, TRUE ~ 4),
      tmp_than_cr = case_when(is.na(e15_cr) ~ NA_real_, e15_cr < 110 ~ 0, e15_cr <= 170 ~ 1,
                              e15_cr < 300 ~ 2, e15_cr <= 440 ~ 3, TRUE ~ 4),
      tmp_than_nt = case_when(is.na(e16_nuoctieu) ~ 0, e16_nuoctieu < 200 ~ 4,
                              e16_nuoctieu < 500 ~ 3, TRUE ~ 0),
      r_than  = if_else(is.na(tmp_than_cr), NA_real_, pmax(tmp_than_cr, tmp_than_nt)),
      r_nmiss = rowSums(is.na(cbind(r_hh, r_dm, r_gan, r_th, r_tk, r_than))),
      r_sofa  = if_else(r_nmiss == 0, r_hh + r_dm + r_gan + r_th + r_tk + r_than, NA_real_)
    ) %>%
    select(-starts_with("tmp_"))
}

# Mang điểm thành phần gần nhất (từ T24 trở đi) sang ngày 1-7 sau T24 khi người bệnh còn nằm viện
ap_dung_locf <- function(d) {
  d <- d %>%
    arrange(study_id, ls_moc) %>%
    group_by(study_id) %>%
    mutate(across(all_of(TP_SOFA), ~ if_else(ls_moc >= 3, .x, NA_real_), .names = "{.col}_f")) %>%
    fill(all_of(paste0(TP_SOFA, "_f")), .direction = "down") %>%
    ungroup()
  duoc <- d$ls_moc >= 4 & coalesce(d$ls_tinhtrang, 1) == 1
  d$r_n_locf <- 0
  for (v in TP_SOFA) {
    f    <- paste0(v, "_f")
    thay <- duoc & is.na(d[[v]]) & !is.na(d[[f]])
    d[[v]][thay] <- d[[f]][thay]
    d$r_n_locf   <- d$r_n_locf + thay
  }
  d$r_nmiss <- rowSums(is.na(d[TP_SOFA]))
  d$r_sofa  <- ifelse(d$r_nmiss == 0, rowSums(d[TP_SOFA]), NA_real_)
  select(d, -ends_with("_f"))
}

# ---------- AKI theo tiêu chí creatinin của KDIGO (mục 5.3 của Từ điển dữ liệu) ----------
# cr : study_id, cr_dt, cr_umol
# moc: study_id, t24, nen_umol, gio_kt_qs (giờ từ T24 đến khi kết thúc quan sát thận, tối đa 336),
#      rrt_moi (0/1), gio_rrt (giờ từ T24 đến khi bắt đầu điều trị thay thế thận)
tinh_aki_dong <- function(cr, moc, ch) {
  ss <- 1e-9   # dung sai số học cho phép so sánh "lớn hơn hoặc bằng"
  cr <- cr %>%
    filter(!is.na(cr_dt), !is.na(cr_umol)) %>%
    inner_join(select(moc, study_id, t24, nen_umol, gio_kt_qs), by = "study_id") %>%
    arrange(study_id, cr_dt) %>%
    mutate(cr_gio = gio(cr_dt, t24))
  cr$cr_min48 <- NA_real_
  for (id in unique(cr$study_id)) {
    i <- which(cr$study_id == id)
    g <- cr$cr_gio[i]
    v <- cr$cr_umol[i]
    cr$cr_min48[i] <- vapply(seq_along(i), function(k) {
      truoc <- g >= g[k] - 48 & g < g[k]
      if (!ch$aki_thamchieu_truoc_t24) truoc <- truoc & g >= 0
      if (any(truoc)) min(v[truoc]) else NA_real_
    }, numeric(1))
  }
  cr %>%
    mutate(
      cr_tang48      = cr_umol - cr_min48,
      cr_tile        = cr_umol / nen_umol,
      cr_trong_cuaso = cr_gio > 0 & cr_gio <= gio_kt_qs,
      cr_aki = cr_trong_cuaso &
        (coalesce(cr_tang48 >= 26.5 - ss, FALSE) | coalesce(cr_tile >= 1.5 - ss, FALSE)),
      cr_gd = case_when(
        !cr_aki                                                      ~ 0,
        coalesce(cr_tile >= 3 - ss, FALSE) | cr_umol >= 353.6 - ss   ~ 3,
        coalesce(cr_tile >= 2 - ss, FALSE)                           ~ 2,
        TRUE                                                         ~ 1)
    )
}

tom_tat_aki <- function(crd, moc) {
  tt <- crd %>%
    group_by(study_id) %>%
    summarise(
      aki_cr     = any(cr_aki),
      aki_cr_gio = if (any(cr_aki)) min(cr_gio[cr_aki]) else NA_real_,
      gd_cr      = if (length(cr_gd)) max(cr_gd) else NA_real_,
      cr_solan   = sum(cr_trong_cuaso),
      .groups = "drop")
  moc %>%
    select(study_id, gio_kt_qs, rrt_moi, gio_rrt) %>%
    left_join(tt, by = "study_id") %>%
    mutate(
      aki_cr   = coalesce(aki_cr, FALSE),
      gd_cr    = coalesce(gd_cr, 0),
      cr_solan = coalesce(cr_solan, 0L),
      rrt_cs   = rrt_moi == 1 & gio_rrt > 0 & gio_rrt <= gio_kt_qs,
      aki14    = case_when(aki_cr | rrt_cs ~ 1, cr_solan > 0 & !is.na(rrt_cs) ~ 0, TRUE ~ NA_real_),
      aki_gio  = pmin(aki_cr_gio, if_else(rrt_cs, gio_rrt, NA_real_), na.rm = TRUE),
      aki_gd   = if_else(is.na(aki14), NA_real_, pmax(gd_cr, if_else(rrt_cs, 3, 0, missing = 0)))
    )
}

# Lần đo cuối cùng trong ngày thứ d sau T24, tức trong khoảng ((d - 1) x 24, d x 24] giờ
chon_ngay_codinh <- function(cr, moc, ngay) {
  cr %>%
    inner_join(select(moc, study_id, t24), by = "study_id") %>%
    mutate(cr_gio = gio(cr_dt, t24), ngay_sau = ceiling(cr_gio / 24)) %>%
    filter(cr_gio > 0, ngay_sau %in% ngay) %>%
    group_by(study_id, ngay_sau) %>%
    slice_max(cr_dt, n = 1, with_ties = FALSE) %>%
    ungroup() %>%
    select(study_id, cr_dt, cr_umol, ngay_sau)
}

# ---------- Số ngày dùng thuốc theo ngày lịch (Phiếu 9) ----------
# nk : study_id, nk_ngay (1-14), nk_vanco, nk_line, nk_teico, nk_khac, nk_tinhtrang
# moc: study_id, lieudau, t24
tinh_dot <- function(nk, moc, ch) {
  la_so(nk, c("nk_ngay", "nk_vanco", "nk_line", "nk_teico", "nk_khac", "nk_tinhtrang"), "nhatky")
  nk %>%
    inner_join(select(moc, study_id, lieudau, t24), by = "study_id") %>%
    mutate(
      nk_ngaylich = as.Date(lieudau) + nk_ngay - 1,
      nk_sau_t24  = as.numeric(nk_ngaylich - as.Date(t24)),
      nk_batky    = case_when(nk_vanco == 1 | nk_line == 1 | nk_teico == 1 | nk_khac == 1 ~ 1,
                              nk_vanco == 0 & nk_line == 0 & nk_teico == 0 & nk_khac == 0 ~ 0,
                              TRUE ~ NA_real_),
      trong7      = nk_sau_t24 >= ch$dot_tu_ngay & nk_sau_t24 <= ch$dot_tu_ngay + 6
    ) %>%
    group_by(study_id) %>%
    summarise(
      nk_sodong        = n(),
      ngay_vanco14     = if (setequal(nk_ngay, 1:14)) sum(nk_vanco == 1) else NA_real_,
      ngay_mrsa7       = if (sum(trong7) == 7) sum(nk_batky[trong7] == 1) else NA_real_,
      ngay_line7       = if (sum(trong7) == 7) sum(nk_line[trong7] == 1) else NA_real_,
      ngay_teico7      = if (sum(trong7) == 7) sum(nk_teico[trong7] == 1) else NA_real_,
      tv_trong14       = any(nk_tinhtrang == 3),
      ngay_song_khong_vanco14 = if_else(tv_trong14, 0, 14 - ngay_vanco14),
      .groups = "drop")
}

# ---------- Ghi nhận vấn đề ----------
loi <- function(d, dieu_kien, ma, mo_ta) {
  dk <- dieu_kien %in% TRUE
  if (!any(dk)) return(NULL)
  tibble(study_id = as.character(d$study_id[dk]), ma = ma, mo_ta = mo_ta)
}

so_sanh <- function(d, cot_r, cot_nhap, sai_so = 1e-6, khoa = "study_id") {
  if (!cot_nhap %in% names(d)) return(NULL)
  r <- as.numeric(d[[cot_r]])
  n <- suppressWarnings(as.numeric(d[[cot_nhap]]))
  lech <- xor(is.na(r), is.na(n)) | (!is.na(r) & !is.na(n) & abs(r - n) > sai_so)
  if (!any(lech)) return(NULL)
  tibble(khoa = do.call(paste, c(d[lech, khoa, drop = FALSE], sep = " / ")),
         bien_nhap = cot_nhap, bien_r = cot_r, gia_tri_r = r[lech], gia_tri_nhap = n[lech])
}
