"use strict";
const assert = require("node:assert/strict");
const {spawnSync} = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {exportCohort} = require("../../xuat-bang.cjs");
const entry = path.resolve(__dirname, "../04_kiemtra_xuat.R");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "vanco-r-"));
const cases = path.join(temp, "ca");
const csv = path.join(temp, "csv");
const result = path.join(temp, "ket-qua");

function r(args, shouldFail = false) {
  const p = spawnSync("Rscript", ["--vanilla", ...args], {encoding:"utf8"});
  if (p.error) throw p.error;
  if (!shouldFail) assert.equal(p.status, 0, p.stderr);
  else assert.notEqual(p.status, 0);
  return p.stderr;
}

function caseFile(n, values) {
  const id = "NC-" + String(n).padStart(12,"0");
  fs.writeFileSync(path.join(cases,id+".json"), JSON.stringify({case:id,version:3,values}));
}

function cohort(n) {
  const start = "2026-12-01T08:00";
  const profile = {E02:"95", E03:"21", E05:"0", E06:"210", E07:"15",
    E08:"75", E09:"0", E14:"9", E15:"95"};
  return {
    S01:String(n), S02:start, B01:start, S11:"1", S13:"1", S14:"VAN-00"+n,
    A02:String(60+n), A11:n===1?"9":"1", G07:n===1?"1":"2", K11:"2", H11confirm:n===1?"1":"UNK",
    D:[{D01:"2026-12-03T14:00",D02a:"1",D02b:"1",D02c:"1",D02d:"1",D03:"1",D04:"1",D05:"1"}],
    E:Array.from({length:10},()=>({...profile})),
    H01:"95", H01unit:"umol", H02:"1", H04:"0", H05:"0", H16:"0", H17:"1", H17at:"2026-12-18T14:00",
    H08:n===1?[
      {at:"2026-12-06T10:00",value:"110",unit:"umol"},
      {at:"2026-12-06T15:00",value:"150",unit:"umol"}
    ]:[],
    Mdays:Array.from({length:14},(_,i)=>({v:n===2&&i===3?"UNK":i<5?"1":"0",l:"0",t:"0",other:"0",status:"1"}))
  };
}

try {
  fs.mkdirSync(cases);
  caseFile(1,cohort(1));caseFile(2,cohort(2));caseFile(3,{S01:"3",S13:"3",S11:"0"});
  exportCohort(cases,csv);

  // Đảo thứ tự ở một phiếu, giữ nguyên thứ tự ở các bảng còn lại.
  const baseline=path.join(csv,"nen.csv");
  const [head,first,second]=fs.readFileSync(baseline,"utf8").trimEnd().split("\r\n");
  fs.writeFileSync(baseline,[head,second,first,""].join("\r\n"));
  r([entry,csv,result]);
  r(["-e",`
    setwd(commandArgs(TRUE)[1])
    a <- readRDS("adsl.rds")
    l <- read.csv("lech.csv")
    x <- subset(l, bien_nhap == "h10_cr_n2")
    stopifnot(identical(a$study_id, c("VAN-001", "VAN-002")), all(a$tuoi == c(61, 62)),
              all(a$ophoi == c(0, 1)), all(a$sofa_t0 == 3), sum(readRDS("sodo_sangloc.rds")$so_dot) == 3,
              a$aki14_r[1] == 1, is.na(a$aki14_r[2]), is.na(a$aki14[2]),
              a$ngay_vanco14[1] == 5, is.na(a$ngay_vanco14[2]),
              nrow(x) == 1, x$khoa == "VAN-001", x$gia_tri_r == 110, x$gia_tri_nhap == 150,
              all(paste0("cr_ngay", c(2,3,7,14)) %in% names(a)), all(is.na(a$cr_ngay7)),
              any(l$bien_nhap == "h10_cr_n7" & is.na(l$gia_tri_r) & l$gia_tri_nhap == 150))
  `,result]);

  // Bản xuất có thể không có tệp creat.csv nếu chưa ghi nhận lần đo nào.
  fs.unlinkSync(path.join(csv,"creat.csv"));
  r([entry,csv,result]);
  r(["-e",'a <- readRDS(commandArgs(TRUE)[1]); stopifnot(all(is.na(a$cr_ngay2)), all(is.na(a$aki14_r)))',path.join(result,"adsl.rds")]);

  fs.writeFileSync(baseline,[head,first,first,""].join("\r\n"));
  assert.match(r([entry,csv,result],true),/trùng khóa/);
  console.log("Đã kiểm tra xuất CSV, ghép đúng mã, H10, dữ liệu thiếu và mã trùng.");
} finally {
  fs.rmSync(temp,{recursive:true,force:true});
}
