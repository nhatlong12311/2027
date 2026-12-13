# Part B: independently prepared incidence-density risk-set candidates.
# Match within a case's date and definition, not on future case status.
# Exact follow-up matching tolerance is required from the approved SAP.
prepare_risksets <- function(d,tolerance,seed,max_controls=10L) {
 required<-c("definition","set_id","patient_id","case","index_date","entry_date","followup_end","first_event","age","sex","background","exposure","egfr")
 if(!all(required%in%names(d)))stop("B risk-set columns missing")
 if(!is.numeric(tolerance)||length(tolerance)!=1||!is.finite(tolerance)||tolerance<0||!is.numeric(seed)||max_controls<1||max_controls>10)stop("Lock B matching parameters")
 if(any(!d$definition%in%c("B1","B2","B3"))||any(!d$case%in%c(0,1))||any(!d$background%in%c("both","ace_only","diuretic_only"))||any(!d$exposure%in%c("current","recent","past","none")))stop("Invalid B definitions/exposure")
 for(k in c("index_date","entry_date","followup_end","first_event"))d[[k]]<-as.Date(d[[k]],format="%Y-%m-%d")
 if(anyNA(d[,c("definition","set_id","patient_id","case","index_date","entry_date","followup_end","age","sex")]))stop("B matching dates/fields missing")
 if(anyDuplicated(d[,c("definition","set_id","patient_id")]))stop("Duplicate B risk-set candidate")
 groups<-split(d,interaction(d$definition,d$set_id,drop=TRUE));set.seed(seed);out<-list();dropped<-0L
 for(k in sort(names(groups))){
  z<-groups[[k]];ca<-z[z$case==1,,drop=FALSE];co<-z[z$case==0,,drop=FALSE]
  if(nrow(ca)!=1||length(unique(z$index_date))!=1||is.na(ca$first_event)||ca$first_event!=ca$index_date||ca$entry_date>ca$index_date||ca$followup_end<ca$index_date)stop("B case/index not valid")
  co<-co[co$entry_date<=ca$index_date & co$followup_end>=ca$index_date & (is.na(co$first_event)|co$first_event>ca$index_date) & abs(co$age-ca$age)<=2 & co$sex==ca$sex & format(co$entry_date,"%Y")==format(ca$entry_date,"%Y") & abs(as.numeric(co$entry_date-ca$entry_date))<=tolerance,,drop=FALSE]
  if(!nrow(co)){dropped<-dropped+1L;next}
  co<-co[order(co$patient_id),,drop=FALSE];if(nrow(co)>max_controls)co<-co[sample.int(nrow(co),max_controls),,drop=FALSE]
  out[[length(out)+1L]]<-rbind(ca,co)
 }
 if(!length(out))return(list(rows=d[FALSE,],dropped=dropped))
 list(rows=do.call(rbind,out),dropped=dropped)
}
fit_nested <- function(d,covars,tolerance,seed) {
 if(!requireNamespace("survival",quietly=TRUE))stop("Install survival")
 matched<-prepare_risksets(d,tolerance,seed);z<-matched$rows
 required<-c("egfr","diabetes","heart_failure","coronary","cerebrovascular","liver","copd","sglt2","ccb","beta_blocker","metformin","aspirin_low","anticoagulant","steroid","ppi","allopurinol","nephrotoxic_abx","contrast7","paracetamol","visits365","scr365")
 if(!setequal(covars,required)||!all(covars%in%names(z)))stop("B adjustment terms do not match protocol")
 one<-function(def,bg){
  x<-z[z$definition==def&z$background==bg,,drop=FALSE]
  sets<-split(x,x$set_id);valid<-names(Filter(function(y)sum(y$case==1)==1&&sum(y$case==0)>=1,sets));x<-x[x$set_id%in%valid,,drop=FALSE]
  if(!nrow(x)||anyNA(x[covars])||!all(c("current","none")%in%x$exposure))return(list(status="not_estimable",sets=length(valid),reason="Missing covariates, exposure contrast or matched sets"))
  x$exposure<-relevel(factor(x$exposure),ref="none")
  terms<-covars[vapply(x[covars],function(v)length(unique(v))>1,logical(1))]
  f<-reformulate(c("exposure",terms,"strata(set_id)"),response="case")
  environment(f)<-asNamespace("survival")
  fit<-tryCatch(withCallingHandlers(survival::clogit(f,data=x,method="exact"),warning=function(w)stop(conditionMessage(w))),error=function(e)NULL)
  if(is.null(fit)||anyNA(coef(fit))||any(!is.finite(coef(fit))))return(list(status="not_estimable",sets=length(valid),reason="Conditional logistic failed"))
  b<-coef(fit);se<-sqrt(diag(vcov(fit)));ix<-grep("^exposure",names(b))
  list(status="computed_review_required",sets=length(valid),cases=sum(x$case),controls=sum(x$case==0),constant_terms=setdiff(covars,terms),estimates=lapply(ix,function(j)list(term=names(b)[j],or=exp(b[j]),lower=exp(b[j]-qnorm(.975)*se[j]),upper=exp(b[j]+qnorm(.975)*se[j]))))
 }
 list(status="review_required",matched_sets=length(unique(paste(z$definition,z$set_id))),sets_without_controls=matched$dropped,results=lapply(c("B1","B2","B3"),function(def)list(definition=def,background=lapply(c("both","ace_only","diuretic_only"),function(bg)list(group=bg,fit=one(def,bg))))),note="Prepared source candidates must be independently verified; cases and future cases allowed as earlier controls. Within-background conditional estimates; repeated-control inference requires SAP review.")
}
