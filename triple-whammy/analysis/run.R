# Run only on the approved institution's machine. Input is a versioned analysis packet.
args <- commandArgs(trailingOnly=TRUE)
if(length(args)!=3)stop("Usage: Rscript run.R packet.json sap-config.json result.json")
here<-dirname(normalizePath(sub("^--file=","",grep("^--file=",commandArgs(),value=TRUE)[1])))
source(file.path(here,"core.R"))
source(file.path(here,"nested.R"))
source(file.path(here,"protocol.R"))
source(file.path(here,"qba.R"))
source(file.path(here,"followup.R"))
source(file.path(here,"publication.R"))
if(!requireNamespace("jsonlite",quietly=TRUE))stop("Install the reviewed jsonlite package")
packet<-jsonlite::fromJSON(args[1],simplifyVector=TRUE)
cfg<-jsonlite::fromJSON(args[2],simplifyVector=TRUE)
stage<-packet$stage
late<-identical(stage,"final") && ref_ok(cfg$stage5_ref)
if(!stage%in%c("diagnostics","final"))stop("Invalid stage")
if(!identical(packet$settings$sap_ref,cfg$sap_ref)||!identical(packet$settings$registration_ref,cfg$registration_ref))stop("SAP/registration mismatch")
if(stage=="final"&&(!isTRUE(packet$settings$locked)||!identical(packet$settings$diagnostic_ref,cfg$diagnostic_ref)||!cfg$diagnostic_grade%in%c("pass","moderate","fail")))stop("Final gate/diagnostic grade missing")
if(sum(unlist(packet$blocked))>0)stop("Unresolved selected cohort: observation, covariate review or ambiguous visit")
d<-packet$rows
if(!is.data.frame(d)||nrow(d)==0||anyDuplicated(d$patient_id))stop("No eligible unique patient rows")
covars<-as.character(cfg$covariates)
if(!setequal(covars,unlist(packet$covariates))||anyDuplicated(covars))stop("All protocol covariates must be specified; changes need an approved amendment")
if(!is.numeric(cfg$maxit)||cfg$maxit<1||cfg$maxit!=as.integer(cfg$maxit)||!is.numeric(cfg$seed))stop("Lock MI iteration count and seed in SAP")
if(stage=="final"&&(!is.numeric(cfg$bootstrap)||cfg$bootstrap<1000||cfg$bootstrap!=as.integer(cfg$bootstrap)))stop("At least 1000 full-pipeline bootstrap replicates required")
if(!is.numeric(cfg$bootstrap_min_success)||cfg$bootstrap_min_success<=0||cfg$bootstrap_min_success>1)stop("Prespecify acceptable bootstrap completion fraction")
outcomes<-c("aki","aki_creat","tested","tested14","any_info","aki_stage2","hospital_aki","primary_admission","acute_dialysis","hyperkalemia","aki14","aki_after_day2","nc_lab","nc_prior","nc_care","pc_gi")
if(!all(c(covars,outcomes)%in%names(d)))stop("Incomplete data dictionary")
if(anyNA(d[,c("age","egfr","scr365","aki","tested")]))stop("Baseline inclusion variables or main outcomes unresolved")
catvars<-SAP_CAT
for(k in intersect(catvars,covars))d[[k]]<-factor(d[[k]])
for(k in setdiff(covars,catvars)){v<-d[[k]];if(!is.numeric(v)&&!all(is.na(v)))stop(paste("Non-numeric covariate",k));d[[k]]<-as.numeric(v)}
if(any(vapply(d[c(SAP_PS,SAP_AUX)],function(x)all(is.na(x)),logical(1))))stop("A required SAP covariate is entirely missing; cannot impute")
# Data with missing covariates: within-imputation PS and outcomes; exposure and main outcome stay observed.
comparison <- function(control,boot=FALSE) {
  x<-droplevels(d[d$arm%in%c("systemic",control),,drop=FALSE]);x$A<-as.integer(x$arm=="systemic")
  if(length(unique(x$A))!=2)return(list(status="not_estimable",reason="Both arms required"))
  missing<-lapply(c(SAP_PS,SAP_AUX),function(k)list(variable=k,n1=sum(x$A==1),n0=sum(x$A==0),miss1=sum(is.na(x[[k]][x$A==1])),miss0=sum(is.na(x[[k]][x$A==0])),systemic=mean(is.na(x[[k]][x$A==1])),control=mean(is.na(x[[k]][x$A==0]))))
  spec<-sap_spec(x,cfg);x<-spec$data
  completed<-sap_impute(x,spec$m,cfg$maxit,as.integer(cfg$seed));model<-sap_balance_fit(completed,spec,cfg);fits<-model$fits
  calc<-function(k,mask=rep(TRUE,nrow(x))){
    # No implicit imputation of secondary/control outcomes; explicit estimand subset for missing stage.
    if(anyNA(x[[k]][mask]))return(list(status="not_estimable",reason="Unresolved secondary/control outcome"))
    z<-lapply(fits,effect_ow,y=x[[k]],mask=mask)
    pool_effect(z)
  }
  tests<-calc("tested")
  t0<-mean(x$tested[x$A==0]);t1<-mean(x$tested[x$A==1])
  control_checks<-setNames(lapply(c("nc_lab","nc_care","hyperkalemia","pc_gi"),calc),c("nc_lab","nc_care","hyperkalemia","pc_gi"))
  # Prior AKI control: refit without prior_aki and terms containing it.
  prior_fits<-lapply(completed,sap_fit,spec=spec,added=model$added[!grepl("prior_aki",model$added)],exclude="prior_aki",drop_interactions=isTRUE(cfg$drop_interactions))
  control_checks$nc_prior<-if(anyNA(x$nc_prior))list(status="not_estimable")else pool_effect(lapply(prior_fits,effect_ow,y=x$nc_prior))
  diag<-list(missingness=missing,imputations=length(completed),balance=model$diagnostics,balance_rounds=model$rounds,residual_imbalance=model$residual,knots=spec$knots,clinic_grouping=spec$mapping$clinic$levels,selected_terms=model$added,planned_m=spec$m,testing=list(unweighted_control=t0,unweighted_systemic=t1,weighted=tests,tested14=calc("tested14"),any_info=calc("any_info"),flag=abs(tests$rd$estimate)>.05||!is.finite(tests$rr$estimate)||tests$rr$estimate<.8||tests$rr$estimate>1.25),controls=control_checks)
  diag$baseline<-baseline_report(completed,fits,x)
  diag$index_drugs<-index_drugs(x)
  diag$test_stats<-test_stats(x)
  diag$missingness<-c(missing,list(missing_summary(x,"missing_rx_days",x$missing_rx_days==1),missing_summary(x,"any",!complete.cases(x[c(SAP_PS,SAP_AUX)]))))
  diag$test_days<-testing_report(x)
  diag$test_curve<-test_curve(x,fits)
  diag$clinic_testing<-clinic_tests(x,fits)
  if(stage=="diagnostics")return(list(status="diagnostics_only",diagnostics=diag))
  main<-calc("aki");main$evalue<-evalue(main$rr$estimate,main$rr$lower,main$rr$upper);secondary<-setNames(lapply(c("aki_creat","aki_stage2","hospital_aki","primary_admission","acute_dialysis","hyperkalemia","aki14"),calc),c("aki_creat","aki_stage2","hospital_aki","primary_admission","acute_dialysis","hyperkalemia","aki14"))
  secondary$aki90<-calc("aki90")
  enabled<-list(cox=ref_ok(cfg$cox_ties)&&cfg$cox_ties%in%c("breslow","efron"),
                pp=control=="paracetamol"&&ref_ok(cfg$pp_history_ref))
  sensitivity<-NULL
  if(late)sensitivity<-list(tested_only=tryCatch(calc("aki",x$tested==1),error=function(e)list(status="not_estimable")),exclude_day1_2=tryCatch(calc("aki_after_day2",!is.na(x$aki_after_day2)),error=function(e)list(status="not_estimable")))
  if(late){

   sensitivity$iptw<-safe_effect(pool_effect(lapply(fits,effect_ow,y=x$aki,iptw=TRUE)))
   sensitivity$no_clinic<-safe_effect(pool_effect(lapply(completed,function(u){
     fit<-sap_fit(u,spec,added=model$added,exclude=c("specialty","clinic"),drop_interactions=isTRUE(cfg$drop_interactions))
     effect_ow(fit,x$aki)
   })))
   sensitivity$missing_flags<-safe_effect(pool_effect(lapply(completed,function(u){
     des<-sap_design(u,spec,model$added,drop_interactions=isTRUE(cfg$drop_interactions))
     for(k in SAP_PS)if(anyNA(x[[k]]))des$data[[paste0("missing_",k)]]<-as.numeric(is.na(x[[k]]))
     fit<-fit_ps(des$data,setdiff(names(des$data),"A"))
     effect_ow(fit,x$aki)
   })))
   sensitivity$complete_cases<-tryCatch({
    cc<-droplevels(x[complete.cases(x[,SAP_PS,drop=FALSE]),,drop=FALSE])
    ccfit<-sap_fit(cc,spec,added=model$added,drop_interactions=isTRUE(cfg$drop_interactions))
    pool_effect(list(effect_ow(ccfit,cc$aki)))
   },error=function(e)list(status="not_estimable"))
  }
  # Entire PS/MI pipeline resampled by unique patient; repeat even when complete-case.
  tw<-function(ff,zz,yy,tt)tryCatch(sap_tested(zz,ff,yy,tt,spec),error=function(e)c(logrr=NA_real_,rd=NA_real_))
  if(late)twpoint<-colMeans(do.call(rbind,lapply(seq_along(fits),function(j)tw(fits[[j]],completed[[j]],x$aki,x$tested))))
  bootstrap<-list(status="not_run")
  if(boot){
    set.seed(cfg$seed); seeds<-sample.int(.Machine$integer.max,cfg$bootstrap)
    draws<-matrix(NA_real_,cfg$bootstrap,11);curves<-matrix(NA_real_,cfg$bootstrap,122)
    for(b in seq_len(cfg$bootstrap)){
      set.seed(seeds[b]);ii<-sample.int(nrow(x),replace=TRUE)
      z<-x[ii,,drop=FALSE]
      draws[b,]<-tryCatch({
        zz<-sap_impute(z,spec$m,cfg$maxit,seeds[b]);ff<-sap_balance_fit(zz,spec,cfg,added=model$added)$fits;ee<-lapply(ff,effect_ow,y=z$aki)
        curves[b,1:62]<-as.vector(Reduce("+",lapply(ff,function(f)ow_curve(z,f)))/length(ff))
        if(enabled$pp)curves[b,63:122]<-tryCatch(rowMeans(vapply(ff,function(f)pp_estimate(z,f,TRUE),numeric(60))),error=function(e)rep(NA_real_,60))
        c(mean(vapply(ee,\(q)q$logrr,0.0)),mean(vapply(ee,\(q)q$rd,0.0)),
          if(late)colMeans(do.call(rbind,lapply(seq_along(ff),function(j)tw(ff[[j]],zz[[j]],z$aki,z$tested))))else c(NA_real_,NA_real_),
          followup_components(z,ff,cfg,enabled,late))
      },error=function(e)rep(NA_real_,11))
    }
    ok<-is.finite(draws[,1])&is.finite(draws[,2]);frac<-mean(ok)
    bootstrap<-list(requested=cfg$bootstrap,successful=sum(ok),fraction=frac,status=if(frac>=cfg$bootstrap_min_success)"available" else "insufficient_success",
      rr_ci=if(frac>=cfg$bootstrap_min_success)exp(quantile(draws[ok,1],c(.025,.975),names=FALSE)) else NULL,
      rd_ci=if(frac>=cfg$bootstrap_min_success)quantile(draws[ok,2],c(.025,.975),names=FALSE) else NULL)
    tok<-is.finite(draws[,3])&is.finite(draws[,4]);tf<-mean(tok)
    if(late)sensitivity$testing_weighted<-list(status=if(tf>=cfg$bootstrap_min_success)'available' else 'not_estimable',rr=exp(twpoint[1]),rd=twpoint[2],requested=cfg$bootstrap,successful=sum(tok),rr_ci=if(tf>=cfg$bootstrap_min_success)exp(quantile(draws[tok,3],c(.025,.975),names=FALSE))else NULL,rd_ci=if(tf>=cfg$bootstrap_min_success)quantile(draws[tok,4],c(.025,.975),names=FALSE)else NULL)
  }
  fu<-if(boot)followup_report(x,fits,cfg,enabled,late,draws[,5:11,drop=FALSE])else NULL
  if(boot)fu<-confidence_bands(fu,curves,cfg$bootstrap_min_success,x,fits)
  ans<-list(status="computed_review_required",confirmatory=control=="paracetamol"&&cfg$diagnostic_grade=="pass",diagnostics=diag,main=main,secondary=secondary,followup=fu,bootstrap=bootstrap)
  if(control=="paracetamol"){
    ans$followup_counts<-followup_counts(x)
    if("death_hospital"%in%names(x))ans$deaths<-list(events1=sum(x$death_hospital[x$A==1]),events0=sum(x$death_hospital[x$A==0]),n1=sum(x$A),n0=sum(1-x$A))
    ans$groups<-subgroup_report(x,completed,spec,cfg,model$added)
  }
  if(late)ans$sensitivity<-sensitivity
  ans
}
result<-list(schema="TW-analysis-1",stage=stage,source_version=packet$source_version,source_hash=packet$source_hash,sap_ref=cfg$sap_ref,registration_ref=cfg$registration_ref,diagnostic_grade=if(stage=="final")cfg$diagnostic_grade else NULL,generated_at=format(Sys.time(),tz="UTC",usetz=TRUE),software=list(R=R.version.string,packages=lapply(c("jsonlite","mice","survival"),function(p)if(requireNamespace(p,quietly=TRUE))as.character(packageVersion(p))else "not installed")),method="SAP 1.2 fixed four-knot natural cubic splines; arm-specific chained imputation; prespecified interactions; overlap weighting; two blinded balance rounds; stacked sandwich and Rubin pooling",primary=comparison("paracetamol",stage=="final"),topical=tryCatch(comparison("topical",stage=="final"),error=function(e)list(status="review_model_or_sparse_levels")),limitations=c("Needs independent numerical/SAP verification; no automatic causal conclusion","Secondary outcomes with unresolved status are not estimated","IPCW history and Cox ties require prior specification. Review B candidate construction and sparse strata independently. Bias scenarios are separate and require approved inputs."))
result$screen<-screen_summary(packet$screen)
if(stage=="final"&&length(packet$s8)){
 result$s8<-if(!is.null(packet$s8$status))list(status=packet$s8$status)else lapply(names(packet$s8),function(k){
  z<-refit_population(packet$s8[[k]],k,cfg)
  list(population=k,fit=z,interaction=independent_contrast(z,result$primary$main))
 })
}
result$release_stage<-if(late)5 else if(stage=='final')4 else 3
if(late){
 for(k in names(packet$alternatives))result$primary$sensitivity[[k]]<-refit_population(packet$alternatives[[k]],k,cfg)
 result$validation<-packet$validation
 result$qba<-if(is.null(cfg$qba_input_json)||!nzchar(cfg$qba_input_json))list(status="pending_reviewed_V1_V2_input")else run_qba(jsonlite::fromJSON(cfg$qba_input_json),result$primary,cfg$seed,d,cfg)
 if(!is.null(packet$risksets)){
  z<-packet$risksets
  result$nested<-if(identical(z$status,"ready"))fit_nested(z$rows,as.character(cfg$b_covariates),cfg$b_followup_tolerance_days,cfg$seed,cfg$b_penalty_ref)else list(status=z$status,reason=z$reason)
  result$nested$source_people<-z$people
 }else result$nested<-if(is.null(cfg$b_candidates_csv)||!nzchar(cfg$b_candidates_csv))list(status="pending_independent_risk_set_input")else fit_nested(read.csv(cfg$b_candidates_csv,na.strings=c("","NA"),colClasses=c(patient_id="character",set_id="character")),as.character(cfg$b_covariates),cfg$b_followup_tolerance_days,cfg$seed,cfg$b_penalty_ref)
 result$bias_scenarios<-if(is.null(cfg$bias_scenarios_csv)||!nzchar(cfg$bias_scenarios_csv)||is.null(result$primary$main))NULL else misclassification_scenarios(result$primary$main$risk1,result$primary$main$risk0,read.csv(cfg$bias_scenarios_csv))
}
jsonlite::write_json(result,args[3],auto_unbox=TRUE,na="null",null="null",pretty=TRUE,digits=15)
