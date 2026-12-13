# SAP 1.2 sections 4.3--4.4, validation protocol 1.1 sections 6 and 8.
# Required input: independently reviewed arm-specific weighted S1/S2 counts,
# V1 raw confirmed/adjudicated sample counts by stratum and V2 confirmed/possible counts.
rtrap <- function(n,par){
 if(length(par)!=4||any(!is.finite(par))||par[1]<=0||any(diff(par)<0)||par[4]<=par[1])stop("Approved positive trapezoid prior required")
 a<-par[1];b<-par[2];c<-par[3];d<-par[4];u<-runif(n);h<-2/(d+c-b-a);p1<-h*(b-a)/2;p2<-p1+h*(c-b)
 ifelse(u<p1,a+sqrt(2*u*(b-a)/h),ifelse(u<p2,b+(u-p1)/h,d-sqrt(2*(1-u)*(d-c)/h)))
}
qba_summary<-function(rr,n){ok<-is.finite(rr)&rr>0;k<-sum(ok);list(iterations=n,valid=k,discarded=1-k/n,review_prior=1-k/n>.1,interval=if(k)as.numeric(quantile(rr[ok],c(.025,.5,.975),names=FALSE))else rep(NA_real_,3))}
qba_pv<-function(x,se_logrr,n=100000L,seed=20261213L){
 if(!is.finite(se_logrr)||se_logrr<0||n<1)stop("Valid random error required")
 check_arm<-function(a){
  v<-unlist(a[c("N","a","n2","tp","fp")]);if(length(v)!=5||any(!is.finite(v))||any(v<0)||a$N<=0||a$a+a$n2>a$N+1e-8||a$tp+a$fp<=0)stop("Invalid reviewed S1 counts")
  for(k in c("fn2","tn2","w2"))if(length(a[[k]])!=3||any(!is.finite(a[[k]]))||any(a[[k]]<0))stop("S2a/S2b/S2c inputs required")
  if(a$n2>0&&(abs(sum(a$w2)-1)>1e-8||any(a$w2>0&(a$fn2+a$tn2)==0)))stop("Each populated S2 stratum needs adjudicated sample")
 }
 check_arm(x$systemic);check_arm(x$control);set.seed(seed)
 draw<-function(a){ppv<-rbeta(n,a$tp+1,a$fp+1);q2<-rep(0,n);for(j in 1:3)if(a$w2[j]>0)q2<-q2+a$w2[j]*rbeta(n,a$fn2[j]+1,a$tn2[j]+1);(ppv*a$a+q2*a$n2)/a$N}
 r1<-draw(x$systemic);r0<-draw(x$control);lr<-log(r1/r0)+rnorm(n,0,se_logrr);kr<-rtrap(n,unlist(x$kappa_ratio_par))
 out<-qba_summary(exp(lr)/kr,n);out$fixed<-qba_summary(exp(lr),n);out$tipping_kappa<-out$fixed$interval;out$interpretation<-"Posterior predictive-value scenarios; kappa ratio is a prior, not estimated total sensitivity";out
}
qba_otc<-function(rr,se_logrr,x,n,k=1,self_report_se=1,iterations=100000L,seed=20261213L){
 if(!is.finite(rr)||rr<=0||!is.finite(se_logrr)||se_logrr<0||n<=0||x<0||x>n||k<0||k>1||self_report_se<=0||self_report_se>1)stop("Invalid V2 inputs")
 set.seed(seed);p<-pmin(rbeta(iterations,x+1,n-x+1)/self_report_se,1);rro<-exp(log(rr)+rnorm(iterations,0,se_logrr));ok<-p*k*rro<1
 val<-rep(NA_real_,iterations);val[ok]<-rro[ok]*(1-p[ok]*k)/(1-p[ok]*k*rro[ok]);c(list(k=k,self_report_se=self_report_se),qba_summary(val,iterations))
}
run_qba<-function(q,primary,seed,d=NULL,cfg=NULL){
 if(is.null(q$approval_ref)||!nzchar(q$approval_ref)||is.null(primary$main$rr$estimate)||!is.finite(primary$main$rr$estimate)||!is.finite(primary$main$rr$variance))stop("QBA needs approved V1/V2 summaries and valid main RR")
 se<-sqrt(primary$main$rr$variance);rr<-primary$main$rr$estimate
 pv<-if(is.null(q$v1))NULL else qba_pv(q$v1,se,100000L,seed)
 v2<-q$v2;otc<-NULL
 if(!is.null(v2)){otc<-list(main=qba_otc(rr,se,v2$confirmed,v2$n,1,1,100000L,seed),half_effect=qba_otc(rr,se,v2$confirmed,v2$n,.5,1,100000L,seed),possible=qba_otc(rr,se,v2$confirmed+v2$possible,v2$n,1,1,100000L,seed),recall80=qba_otc(rr,se,v2$confirmed,v2$n,1,.8,100000L,seed),recall60=qba_otc(rr,se,v2$confirmed,v2$n,1,.6,100000L,seed))}
 sens<-if(!is.null(q$sensitivity))qba_sensitivity(q$sensitivity,primary$main,se,seed)else NULL
 rec<-if(isTRUE(q$record_level)&&!is.null(q$v1)&&!is.null(d))qba_records(q$v1,d,cfg,se,seed)else NULL
 vi<-NULL
 if(!is.null(v2)){
  z<-qnorm(.975);p<-v2$confirmed/v2$n;h<-z*sqrt(p*(1-p)/v2$n+z*z/(4*v2$n^2));center<-p+z*z/(2*v2$n)
  vi<-c((center-h)/(1+z*z/v2$n),p,(center+h)/(1+z*z/v2$n))
 }
 list(status="scenario_review_required",records=rec,v2_interval=vi,fixed_kappa=pv$fixed,prior=q$v1$kappa_ratio_par,sensitivity=sens$shared,separate_specificity=sens$separate,approval_ref=q$approval_ref,predictive_values=pv,otc=otc,limitations="Requires reviewed arm-specific weighted S1/S2 counts, stratified V1, transferability/standardization of V2 and approved kappa prior. Does not estimate total sensitivity.")
}

# SAP 4.3. Discard incompatible cells, not just nonfinite risk ratios.
correct_risks<-function(obs,se,sp){
 v<-(obs+sp-1)/(se+sp-1)
 v[!is.finite(v)|!is.finite(se)|se+sp<=1|se>1|se<=0|v<0|v>1]<-NA_real_
 v
}
qba_sensitivity<-function(prior,main,se_logrr,seed,n=100000L){
 pars<-unlist(prior$control_beta)
 if(length(pars)!=2||!is.numeric(pars)||any(!is.finite(pars)|pars<=0))stop("Approve positive sensitivity Beta parameters")
 set.seed(seed)
 se0<-rbeta(n,pars[1],pars[2]);se1<-se0*rtrap(n,unlist(prior$ratio_trap))
 sp0<-runif(n,.999,1);sp1<-runif(n,.999,1);err<-exp(rnorm(n,0,se_logrr))
 r0<-correct_risks(main$risk0,se0,sp0)
 calc<-function(sp)qba_summary(err*correct_risks(main$risk1,se1,sp)/r0,n)
 list(shared=calc(sp0),separate=calc(sp1))
}
# When the design is fully observed, OW is a function of treatment and baseline
# covariates only. Reusing that identical fitted design is exact across relabelings.
qba_records<-function(q,d,cfg,se,seed,n=100000L){
 x<-d[d$arm%in%c("systemic","paracetamol"),,drop=FALSE]
 if(!"v1_stratum"%in%names(x)||anyNA(x[c(SAP_PS,SAP_AUX)]))return(list(status="requires_review_of_imputation"))
 if(any(x$v1_stratum=="overlap")){
  if(!is.character(q$overlap_priority)||length(q$overlap_priority)!=1||!q$overlap_priority%in%c("S2a","S2b"))return(list(status="requires_review_of_overlap"))
  x$v1_stratum[x$v1_stratum=="overlap"]<-q$overlap_priority
 }
 if(!all(x$v1_stratum%in%c("S1","S2a","S2b","S2c","S3"))||any((x$v1_stratum=="S1")!=(x$aki==1)))stop("Record strata do not match cohort")
 x$A<-as.integer(x$arm=="systemic")
 spec<-sap_spec(x,cfg);fit<-sap_balance_fit(list(spec$data),spec,cfg)$fits[[1]]
 set.seed(seed)
 relabel<-function(a,arm){
  idx<-which(x$A==a);w<-fit$w[idx];g<-x$v1_stratum[idx]
  draws<-numeric(n)
  for(j in 1:4){
   h<-which(g==c("S1","S2a","S2b","S2c")[j]);if(!length(h))next
   yes<-if(j==1)arm$tp else arm$fn2[j-1];no<-if(j==1)arm$fp else arm$tn2[j-1]
   if(yes+no<=0)stop("Review missing verification strata")
   p<-rbeta(n,yes+1,no+1)
   for(r in h)draws<-draws+w[r]*(runif(n)<p)
  }
  draws/sum(w)
 }
 r1<-relabel(1,q$systemic);r0<-relabel(0,q$control)
 qba_summary((r1/r0)/rtrap(n,unlist(q$kappa_ratio_par))*exp(rnorm(n,0,se)),n)
}
