# Run only on the approved institution's machine. Input is a versioned analysis packet.
args <- commandArgs(trailingOnly=TRUE)
if(length(args)!=3)stop("Usage: Rscript run.R packet.json sap-config.json result.json")
here<-dirname(normalizePath(sub("^--file=","",grep("^--file=",commandArgs(),value=TRUE)[1])))
source(file.path(here,"core.R"))
source(file.path(here,"nested.R"))
if(!requireNamespace("jsonlite",quietly=TRUE))stop("Install the reviewed jsonlite package")
packet<-jsonlite::fromJSON(args[1],simplifyVector=TRUE)
cfg<-jsonlite::fromJSON(args[2],simplifyVector=TRUE)
stage<-packet$stage
if(!stage%in%c("diagnostics","final"))stop("Invalid stage")
if(!identical(packet$settings$sap_ref,cfg$sap_ref)||!identical(packet$settings$registration_ref,cfg$registration_ref))stop("SAP/registration mismatch")
if(stage=="final"&&(!isTRUE(packet$settings$locked)||!identical(packet$settings$diagnostic_ref,cfg$diagnostic_ref)||!cfg$diagnostic_grade%in%c("pass","moderate","fail")))stop("Final gate/diagnostic grade missing")
if(sum(unlist(packet$blocked))>0)stop("Unresolved selected cohort: observation, covariate review or ambiguous visit")
d<-packet$rows
if(!is.data.frame(d)||nrow(d)==0||anyDuplicated(d$patient_id))stop("No eligible unique patient rows")
covars<-as.character(cfg$covariates)
if(!setequal(covars,unlist(packet$covariates))||anyDuplicated(covars))stop("All protocol covariates must be specified; changes need an approved amendment")
if(!is.numeric(cfg$m)||cfg$m<2||cfg$m!=as.integer(cfg$m)||!is.numeric(cfg$maxit)||cfg$maxit<1||!is.numeric(cfg$seed))stop("Lock MI parameters in SAP")
if(stage=="final"&&(!is.numeric(cfg$bootstrap)||cfg$bootstrap<1000||cfg$bootstrap!=as.integer(cfg$bootstrap)))stop("At least 1000 full-pipeline bootstrap replicates required")
if(!is.numeric(cfg$bootstrap_min_success)||cfg$bootstrap_min_success<=0||cfg$bootstrap_min_success>1)stop("Prespecify acceptable bootstrap completion fraction")
outcomes<-c("aki","tested","aki_stage2","hospital_aki","primary_admission","acute_dialysis","hyperkalemia","aki14","aki_after_day2","nc_lab","nc_prior","nc_care","pc_gi")
if(!all(c(covars,outcomes)%in%names(d)))stop("Incomplete data dictionary")
if(anyNA(d[,c("age","egfr","scr365","aki","tested")]))stop("Baseline inclusion variables or main outcomes unresolved")
catvars<-c("sex","insurance","clinic","specialty","proteinuria","ace_arb","diuretic_class","indication")
for(k in intersect(catvars,covars))d[[k]]<-factor(d[[k]])
for(k in setdiff(covars,catvars)){v<-d[[k]];if(!is.numeric(v)&&!all(is.na(v)))stop(paste("Non-numeric covariate",k));d[[k]]<-as.numeric(v)}
if(any(vapply(d[covars],function(x)all(is.na(x)),logical(1))))stop("A prespecified covariate is entirely missing; cannot impute")
# Data with missing covariates: within-imputation PS and outcomes; exposure and main outcome stay observed.
impute <- function(x,seed){
  v<-x[,c("A",covars,"aki"),drop=FALSE]
  if(!anyNA(v))return(list(v))
  if(!requireNamespace("mice",quietly=TRUE))stop("Install the reviewed mice package for MI")
  constants<-names(v)[vapply(v,function(x)length(unique(x[!is.na(x)]))<2L,logical(1))]
  if(any(vapply(v[constants],anyNA,logical(1))))stop('Constant covariate with missing values: resolve under SAP')
  constant_data<-v[constants];v<-v[setdiff(names(v),constants)];if(!all(c('A','aki')%in%names(v)))stop('Exposure/outcome constant: MI not estimable')
  ini<-mice::mice(v,maxit=0,printFlag=FALSE)
  method<-ini$method; pred<-ini$predictorMatrix
  method[c("A","aki")]<-"";pred[c("A","aki"),]<-0
  if(!all(method[colSums(is.na(v))>0]!=""))stop("Missing covariate cannot be imputed with specified model")
  mi<-mice::mice(v,m=cfg$m,maxit=cfg$maxit,method=method,predictorMatrix=pred,seed=seed,printFlag=FALSE)
  if(!is.null(mi$loggedEvents)&&nrow(mi$loggedEvents)>0)stop("MICE logged events require review before release")
  lapply(seq_len(cfg$m),function(j){z<-mice::complete(mi,j);for(k in constants)z[[k]]<-constant_data[[k]];z})
}
comparison <- function(control,boot=FALSE) {
  x<-droplevels(d[d$arm%in%c("systemic",control),,drop=FALSE]);x$A<-as.integer(x$arm=="systemic")
  if(length(unique(x$A))!=2)return(list(status="not_estimable",reason="Both arms required"))
  missing<-lapply(covars,function(k)list(variable=k,systemic=mean(is.na(x[[k]][x$A==1])),control=mean(is.na(x[[k]][x$A==0]))))
  completed<-impute(x,as.integer(cfg$seed));fits<-lapply(completed,fit_ps,covars=covars)
  calc<-function(k,mask=rep(TRUE,nrow(x))){
    # No implicit imputation of secondary/control outcomes; explicit estimand subset for missing stage.
    if(anyNA(x[[k]][mask]))return(list(status="not_estimable",reason="Unresolved secondary/control outcome"))
    z<-lapply(fits,effect_ow,y=x[[k]],mask=mask)
    pool_effect(z)
  }
  tests<-calc("tested")
  t0<-mean(x$tested[x$A==0]);t1<-mean(x$tested[x$A==1])
  control_checks<-setNames(lapply(c("nc_lab","nc_care","nc_prior","hyperkalemia","pc_gi"),calc),c("nc_lab","nc_care","nc_prior","hyperkalemia","pc_gi"))
  diag<-list(missingness=missing,imputations=length(completed),balance=lapply(seq_along(fits),function(i)diagnose_ps(fits[[i]],completed[[i]],as.character(cfg$diagnostic_interactions))),testing=list(unweighted_control=t0,unweighted_systemic=t1,weighted=tests,flag=abs(tests$rd$estimate)>.05||!is.finite(tests$rr$estimate)||tests$rr$estimate<.8||tests$rr$estimate>1.25),controls=control_checks)
  if(stage=="diagnostics")return(list(status="diagnostics_only",diagnostics=diag))
  main<-calc("aki");main$evalue<-evalue(main$rr$estimate,main$rr$lower,main$rr$upper);secondary<-setNames(lapply(c("aki_stage2","hospital_aki","primary_admission","acute_dialysis","hyperkalemia","aki14"),calc),c("aki_stage2","hospital_aki","primary_admission","acute_dialysis","hyperkalemia","aki14"))
  sensitivity<-list(tested_only=tryCatch(calc("aki",x$tested==1),error=function(e)list(status="not_estimable")),exclude_day1_2=tryCatch(calc("aki_after_day2",!is.na(x$aki_after_day2)),error=function(e)list(status="not_estimable")))
  # Entire PS/MI pipeline resampled by unique patient; repeat even when complete-case.
  testing_terms<-c('age','egfr','scr365','specialty','diuretic_class')
  tw<-function(ff,zz,yy,tt)tryCatch(testing_weighted(zz,ff,yy,tt,testing_terms),error=function(e)c(logrr=NA_real_,rd=NA_real_))
  twpoint<-colMeans(do.call(rbind,lapply(seq_along(fits),function(j)tw(fits[[j]],completed[[j]],x$aki,x$tested))))
  bootstrap<-list(status="not_run")
  if(boot){
    set.seed(cfg$seed); seeds<-sample.int(.Machine$integer.max,cfg$bootstrap)
    draws<-matrix(NA_real_,cfg$bootstrap,4)
    for(b in seq_len(cfg$bootstrap)){
      set.seed(seeds[b]);ii<-sample.int(nrow(x),replace=TRUE)
      z<-x[ii,,drop=FALSE]
      draws[b,]<-tryCatch({
        zz<-impute(z,seeds[b]);ff<-lapply(zz,fit_ps,covars=covars);ee<-lapply(ff,effect_ow,y=z$aki)
        c(mean(vapply(ee,\(q)q$logrr,0.0)),mean(vapply(ee,\(q)q$rd,0.0)),colMeans(do.call(rbind,lapply(seq_along(ff),function(j)tw(ff[[j]],zz[[j]],z$aki,z$tested)))))
      },error=function(e)rep(NA_real_,4))
    }
    ok<-complete.cases(draws[,1:2,drop=FALSE]);frac<-mean(ok)
    bootstrap<-list(requested=cfg$bootstrap,successful=sum(ok),fraction=frac,status=if(frac>=cfg$bootstrap_min_success)"available" else "insufficient_success",
      rr_ci=if(frac>=cfg$bootstrap_min_success)exp(quantile(draws[ok,1],c(.025,.975),names=FALSE)) else NULL,
      rd_ci=if(frac>=cfg$bootstrap_min_success)quantile(draws[ok,2],c(.025,.975),names=FALSE) else NULL)
    tok<-complete.cases(draws[,3:4,drop=FALSE]);tf<-mean(tok)
    sensitivity$testing_weighted<-list(status=if(tf>=cfg$bootstrap_min_success)'available' else 'not_estimable',rr=exp(twpoint[1]),rd=twpoint[2],requested=cfg$bootstrap,successful=sum(tok),rr_ci=if(tf>=cfg$bootstrap_min_success)exp(quantile(draws[tok,3],c(.025,.975),names=FALSE))else NULL,rd_ci=if(tf>=cfg$bootstrap_min_success)quantile(draws[tok,4],c(.025,.975),names=FALSE)else NULL)
  }
  list(status="computed_review_required",diagnostics=diag,main=main,secondary=secondary,sensitivity=sensitivity,bootstrap=bootstrap)
}
result<-list(schema="TW-analysis-1",stage=stage,source_version=packet$source_version,source_hash=packet$source_hash,sap_ref=cfg$sap_ref,registration_ref=cfg$registration_ref,diagnostic_grade=if(stage=="final")cfg$diagnostic_grade else NULL,generated_at=format(Sys.time(),tz="UTC",usetz=TRUE),method="Logistic PS; overlap weighted saturated risk models; stacked estimating-equation sandwich; within-imputation analysis and Rubin pooling",primary=comparison("paracetamol",stage=="final"),topical=comparison("topical",stage=="final"),limitations=c("Needs independent numerical/SAP verification; no automatic causal conclusion","Secondary outcomes with unresolved status are not estimated","IPCW, Cox, full subgroup interactions, independent B candidate construction and probabilistic joint misclassification model require separate reviewed modules; testing weights and deterministic QBA scenarios are available"))
if(stage=='final'){
 result$validation<-packet$validation
 result$nested<-if(is.null(cfg$b_candidates_csv)||!nzchar(cfg$b_candidates_csv))list(status='pending_independent_risk_set_input')else fit_nested(read.csv(cfg$b_candidates_csv,na.strings=c('','NA')),as.character(cfg$b_covariates),cfg$b_followup_tolerance_days,cfg$seed)
 result$bias_scenarios<-if(is.null(cfg$bias_scenarios_csv)||!nzchar(cfg$bias_scenarios_csv)||is.null(result$primary$main))NULL else misclassification_scenarios(result$primary$main$risk1,result$primary$main$risk0,read.csv(cfg$bias_scenarios_csv))
}
jsonlite::write_json(result,args[3],auto_unbox=TRUE,na="null",null="null",pretty=TRUE,digits=15)
