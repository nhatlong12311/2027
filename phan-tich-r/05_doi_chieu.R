# Rscript phan-tich-r/05_doi_chieu.R phan_tich_t24.csv thu_muc_ra [hieu-nguy-co.csv]
# Kiểm tra độc lập các ước lượng điểm bằng R cơ bản. Không tạo kết luận lâm sàng.
args <- commandArgs(trailingOnly = TRUE)
if (!length(args) %in% 2:3) stop("Cần bảng phan_tich_t24.csv, thư mục ra và tùy chọn hieu-nguy-co.csv.")
doc <- function(path) read.csv(path, fileEncoding = "UTF-8-BOM", na.strings = c("", "NA"), check.names = FALSE)
d <- doc(args[1])
vars <- c("delta", "sofa", "pressor", "ventilation", "cr", "pip", "lung")
cols <- c(vars,"a","duration","risk","cause","akiTime","h2","h2time","h3","h3time","severe",
          "mrsa","strict","transfer","deviation")
if (!all(cols %in% names(d)) || !nrow(d) || any(!d$a %in% 0:1)) stop("Kiểm tra cột và nhóm tại T24.")
if (any(!vapply(d[cols], function(x) is.numeric(x) || all(is.na(x)), logical(1)))) stop("Có cột không phải số.")
dir.create(args[2], recursive = TRUE, showWarnings = FALSE)
ghi <- function(x, name) write.csv(x, file.path(args[2], name), row.names = FALSE, na = "", fileEncoding = "UTF-8")
g <- c(1, 0)
arms <- function(x) vapply(g, function(a) sum(x & d$a == a), numeric(1))
x <- na.omit(d$duration[d$a == 1])
y <- na.omit(d$duration[d$a == 0])
pairs <- outer(x, y, "-")
p <- if (min(length(x),length(y)) >= 10 && length(unique(c(x,y))) > 1)
       wilcox.test(x, y, exact = FALSE, correct = TRUE)$p.value else NA_real_
ghi(data.frame(ngung = median(x), tiep_tuc = median(y), hodges_lehmann = median(as.numeric(pairs)), p = p), "h1.csv")
cc <- complete.cases(d[vars])
ow <- rep(NA_real_, nrow(d))
if (min(arms(cc)) >= 30) {
  model <- glm(reformulate(vars, "a"), data = d[cc,], family = binomial(), control = glm.control(epsilon=1e-11, maxit=60))
  e <- fitted(model)
  a <- d$a[cc]
  if (model$converged && model$rank == 8 && !model$boundary &&
      max(tapply(e,a,min)) <= min(tapply(e,a,max)) + 1e-10)
    ow[cc] <- ifelse(a == 1, 1-e, e)
}

# Sản phẩm xác suất còn nguy cơ ngay trước mỗi giờ biến cố.
# Mã 2 và 3 là biến cố cạnh tranh. Mã 4 kiểm duyệt, không trừ vào sống còn.
aj <- function(t, code, weight, end) {
  if (!length(t) || sum(weight) <= 0) return(NA_real_)
  when <- sort(unique(t[code %in% 1:3]))
  if (!length(when)) return(if (max(t) < end) NA_real_ else 0)
  at <- vapply(when, function(t0) sum(weight[t >= t0]), numeric(1))
  any <- vapply(when, function(t0) sum(weight[t == t0 & code %in% 1:3]), numeric(1))
  event <- vapply(when, function(t0) sum(weight[t == t0 & code == 1]), numeric(1))
  survival <- cumprod(c(1, 1 - any/at))
  if (max(t) < end && tail(survival, 1) > 1e-9) return(NA_real_)
  sum(head(survival, -1) * event / at)
}
d$missingDeath <- ifelse(is.na(d$h2), d$a, d$h2)
d$missingInfection <- ifelse(is.na(d$h3), d$a, d$h3)
one <- function(key, method) {
  w <- if (method == "raw") rep(1,nrow(d)) else ow
  t <- end <- NULL
  if (key == "h4") {
    end <- 336
    code <- ifelse(d$risk == 1, d$cause, NA)
    t <- d$akiTime
  } else if (endsWith(key, "Received")) {
    k <- substr(key, 1, 2)
    end <- if (k == "h2") 672 else 720
    t <- d[[paste0(k, "time")]]
    code <- d[[k]]
    code[is.na(d$deviation)] <- NA
    lost <- which(d$deviation > 0 & d$deviation < t & !is.na(code))
    code[lost] <- 4
    t[lost] <- d$deviation[lost]
  } else code <- d[[key]]
  use <- !is.na(code) & is.finite(w)
  if (!is.null(t)) use <- use & is.finite(t) & t > 0 & t <= end
  risk <- vapply(g, function(a) {
    i <- use & d$a == a
    if (!any(i) || (method == "weighted" && min(arms(use)) < 30)) return(NA_real_)
    if (is.null(t)) weighted.mean(code[i],w[i]) else aj(t[i],code[i],w[i],end)
  }, numeric(1))
  data.frame(key,method,early_risk=risk[1],continued_risk=risk[2],rd_pp=100*(risk[1]-risk[2]))
}
keys <- c("h2","h2Received","h3","h3Received","severe","mrsa","h4","missingDeath","transfer","strict","missingInfection")
out <- do.call(rbind,lapply(keys, function(k) rbind(one(k,"raw"),one(k,"weighted"))))
ghi(out,"hieu-nguy-co-R.csv")
if (length(args) == 3) {
  ref <- doc(args[3])
  id <- function(z) paste(z$key, z$method)
  if (anyDuplicated(id(ref)) || !setequal(id(ref), id(out))) stop("Sai danh sách phân tích.")
  ref <- ref[match(id(out),id(ref)), ]
  for (k in c("early_risk","continued_risk","rd_pp")) {
    diff <- abs(ref[[k]]-out[[k]])
    bad <- xor(is.na(ref[[k]]),is.na(out[[k]])) | (!is.na(diff) & diff > 1e-6)
    if (any(bad)) stop("Khác ",k," ở ", paste(id(out)[bad], collapse=", "), ". Kiểm tra phiên bản dữ liệu.")
  }
  message("Khớp các ước lượng điểm và trạng thái thiếu ở ",nrow(out)," dòng.")
}
