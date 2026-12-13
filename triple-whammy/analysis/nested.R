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
fit_nested <- function(d,covars,tolerance,seed,penalty_ref=NULL) {
 if(!requireNamespace("survival",quietly=TRUE))stop("Install survival")
 matched<-prepare_risksets(d,tolerance,seed);z<-matched$rows
 required<-c("egfr","diabetes","heart_failure","coronary","cerebrovascular","liver","copd","sglt2","ccb","beta_blocker","metformin","aspirin_low","anticoagulant","steroid","ppi","allopurinol","nephrotoxic_abx","contrast7","paracetamol","visits365","scr365")
 if(!setequal(covars,required)||!all(covars%in%names(z)))stop("B adjustment terms do not match protocol")
 one<-function(def){
  x<-z[z$definition==def,,drop=FALSE]
  if(!nrow(x)||anyNA(x[covars]))return(list(status="not_estimable",reason="No complete matched sets"))
  x$expo<-paste(x$background,x$exposure,sep="_")
  if(!"both_none"%in%x$expo)return(list(status="not_estimable",reason="Reference both_none unavailable"))
  x$expo<-relevel(factor(x$expo),ref="both_none")
  count<-table(factor(x$expo[x$case==1],levels=levels(x$expo)))
  terms<-covars[vapply(x[covars],function(v)length(unique(v))>1,logical(1))]
  if(length(count)<2)return(list(status="not_estimable",reason="Only one exposure level"))
  if(any(count<5)){
   if(!is.character(penalty_ref)||length(penalty_ref)!=1L||is.na(penalty_ref)||!nzchar(trimws(penalty_ref)))
    return(list(status="pending_penalized_conditional_fit",case_counts=as.list(count),reason="Independent review of conditional penalty required"))
   X<-model.matrix(reformulate(c("expo",terms)),x)[,-1,drop=FALSE]
   est<-tryCatch(conditional_penalty(X,x$case,x$set_id,grep("^expo",colnames(X))),error=function(e)NULL)
   if(is.null(est))return(list(status="not_estimable",reason="Check conditional rank, convergence and profile limits"))
   return(list(status="computed_review_required",method="Conditional Jeffreys penalty with penalized profile intervals",
    case_counts=as.list(count),sets=length(unique(x$set_id)),estimates=est))
  }
  f<-reformulate(c("expo",terms,"strata(set_id)"),response="case");environment(f)<-asNamespace("survival")
  fit<-tryCatch(withCallingHandlers(survival::clogit(f,data=x,method="exact"),warning=function(w)stop(conditionMessage(w))),error=function(e)NULL)
  if(is.null(fit)||anyNA(coef(fit))||any(!is.finite(coef(fit))))return(list(status="not_estimable",reason="Conditional logistic failed"))
  b<-coef(fit);se<-sqrt(diag(vcov(fit)));ix<-grep("^expo",names(b))
  list(status="computed_review_required",sets=length(unique(x$set_id)),cases=sum(x$case),controls=sum(x$case==0),constant_terms=setdiff(covars,terms),estimates=lapply(ix,function(j)list(term=names(b)[j],or=exp(b[j]),lower=exp(b[j]-qnorm(.975)*se[j]),upper=exp(b[j]+qnorm(.975)*se[j]))))
 }
 list(status="review_required",baseline=riskset_description(z),matched_sets=length(unique(paste(z$definition,z$set_id))),sets_without_controls=matched$dropped,results=lapply(c("B1","B2","B3"),function(def)list(definition=def,combined=one(def))),note="Prepared source candidates must be independently verified; cases and future cases allowed as earlier controls. Combined exposure vs both_none; repeated-control inference and sparse Firth fits require review.")
}

# For exactly one case per set, the conditional likelihood is a product of
# softmax probabilities. The Jeffreys penalty uses conditional information,
# with no intercept or incidental set parameters. Profile over nuisance terms.
conditional_penalty <- function(X,y,sets,targets){
 X<-as.matrix(X)
 if(anyNA(X)||anyNA(sets)||any(!is.finite(X))||!all(y%in%0:1)||nrow(X)!=length(y)||length(sets)!=length(y)||!length(targets))stop("Invalid design")
 g<-match(sets,unique(sets));p<-ncol(X)
 sums<-function(z)rowsum(z,g,reorder=FALSE)
 if(any(sums(matrix(y,ncol=1))!=1)||any(tabulate(g)<2))stop("Need one case and controls per set")
 X<-X-sums(X)[g,,drop=FALSE]/tabulate(g)[g]
 scale<-sqrt(colMeans(X^2))
 if(any(scale==0)||qr(X)$rank<p)stop("Non-identifiable conditional contrasts")
 X<-sweep(X,2,scale,"/")
 value<-function(b){
  eta<-drop(X%*%b);mx<-ave(eta,g,FUN=max);w<-exp(eta-mx)
  z<-drop(sums(matrix(w,ncol=1)))[g];pr<-w/z
  xc<-X-sums(X*pr)[g,,drop=FALSE]
  info<-crossprod(xc,xc*pr)
  R<-tryCatch(chol(info),error=function(e)NULL)
  if(is.null(R)||any(!is.finite(diag(R))))return(-Inf)
  sum((eta-mx-log(z))[y==1])+sum(log(diag(R)))
 }
 solve_fixed<-function(start,j=integer(),b=numeric()){
  free<-setdiff(seq_len(p),j);start[j]<-b
  if(!length(free))return(list(b=start,ll=value(start)))
  fn<-function(par){v<-start;v[free]<-par;ll<-value(v);if(is.finite(ll))-ll else 1e100}
  fit<-optim(start[free],fn,method="BFGS",control=list(reltol=1e-11,maxit=500,ndeps=rep(1e-5,length(free))))
  if(fit$convergence!=0||!is.finite(fit$value)||fit$value>=1e99)stop("Penalized convergence failure")
  start[free]<-fit$par
  list(b=start,ll=-fit$value)
 }
 fit<-solve_fixed(rep(0,p))
 bound<-function(j,direction){
  profile<-function(b)2*(fit$ll-solve_fixed(fit$b,j,b)$ll)-qchisq(.95,1)
  root<-fit$b[j];edge<-root+direction
  for(step in 0:12){
   if(profile(edge)>0)return(uniroot(profile,sort(c(root,edge)),tol=1e-7)$root)
   edge<-root+direction*2^(step+1)
  }
  stop("Unbounded profile interval")
 }
 lapply(targets,function(j){
  b<-exp(c(fit$b[j],bound(j,-1),bound(j,1))/scale[j])
  if(!all(is.finite(b))||any(b<=0))stop("Unstable interval")
  list(term=colnames(X)[j],or=b[1],lower=b[2],upper=b[3])
 })
}
