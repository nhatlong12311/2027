source("triple-whammy/analysis/core.R")
set.seed(17)
n<-2500
d<-data.frame(x=rnorm(n),z=rbinom(n,1,.4))
d$A<-rbinom(n,1,plogis(-.4+.7*d$x+.35*d$z))
y<-rbinom(n,1,plogis(-2.4+.45*d$A+.5*d$x+.4*d$z))
ps<-fit_ps(d,c("x","z")); e<-effect_ow(ps,y)
stopifnot(abs(sum(ps$w[ps$A==1]*d$x[ps$A==1])/sum(ps$w[ps$A==1])-sum(ps$w[ps$A==0]*d$x[ps$A==0])/sum(ps$w[ps$A==0]))<1e-8)
m<-suppressWarnings(glm(y~A,data=d,family=poisson(link="log"),weights=ps$w))
id<-lm(y~A,data=d,weights=ps$w)
stopifnot(abs(unname(coef(m)[2])-e$logrr)<1e-8,abs(unname(coef(id)[2])-e$rd)<1e-10,e$var_rd>0,e$var_logrr>0)
# Independent numerical derivative of joint estimating equations, compare sandwich covariance.
theta<-c(glm.fit(ps$X,ps$A,family=binomial())$coefficients,e$risk1,e$risk0);pdim<-ncol(ps$X)
scores<-function(q){p<-plogis(ps$X%*%q[seq_len(pdim)]);a<-ps$A;cbind(ps$X*as.vector(a-p),a*(1-p)*(y-q[pdim+1]),(1-a)*p*(y-q[pdim+2]))}
J<-sapply(seq_along(theta),function(j){v<-rep(0,length(theta));v[j]<-1e-5;colSums(scores(theta+v)-scores(theta-v))/2e-5})
S<-scores(theta);V<-solve(J)%*%crossprod(S)%*%t(solve(J));grd<-c(rep(0,pdim),1,-1);grr<-c(rep(0,pdim),1/e$risk1,-1/e$risk0)
stopifnot(abs(drop(t(grd)%*%V%*%grd)-e$var_rd)<1e-9,abs(drop(t(grr)%*%V%*%grr)-e$var_logrr)<1e-8)
pool<-rubin(c(.1,.2,.3),c(.01,.01,.01));stopifnot(abs(pool$estimate-.2)<1e-12,abs(pool$variance-(.01+4/3*.01))<1e-12)
stopifnot(is.na(effect_ow(ps,rep(0,n))$logrr))
diag<-diagnose_ps(ps,d,c("x:z"));stopifnot("x^2"%in%names(diag$balance),"x:z"%in%names(diag$balance),diag$ess1>0)
cat("PASS: OW exact balance, risk model equivalence, numerical stacked sandwich, Rubin, zero events, diagnostics\n")

source("triple-whammy/analysis/publication.R")
source("triple-whammy/analysis/nested.R")
ev<-evalue(2,1.3,3);stopifnot(abs(ev$point-(2+sqrt(2)))<1e-10,ev$bound>1)
q<-misclassification_scenarios(.1,.05,data.frame(se1=1,se0=1,sp1=1,sp0=1,control_contamination=0));stopifnot(abs(q[[1]]$rr-2)<1e-12)
b<-data.frame(definition="B1",set_id="S1",patient_id=c("C","FUTURE","PREVIOUS","OLD"),case=c(1,0,0,0),index_date="2026-07-01",entry_date="2026-01-01",followup_end="2026-12-31",first_event=c("2026-07-01","2026-08-01","2026-06-01",NA),age=c(60,61,59,70),sex="male",background="both",exposure=c("current","none","current","none"),egfr=70)
m<-prepare_risksets(b,0,2027)
stopifnot(setequal(m$rows$patient_id,c("C","FUTURE")))
cat("PASS: incidence-density matching, future case control, E-value, deterministic misclassification scenario\n")

source("triple-whammy/analysis/protocol.R")
set.seed(20261213);n<-1800
p<-data.frame(A=rep(0:1,each=n/2),aki=rbinom(n,1,.08),admissions365=rpois(n,1))
for(k in SAP_CONT)p[[k]]<-rnorm(n,30,5)
for(k in SAP_BIN)p[[k]]<-rbinom(n,1,.4)
for(k in SAP_CAT)p[[k]]<-sample(c("x","y"),n,replace=TRUE)
p$diuretic_class<-sample(c("thiazide","loop","aldosterone","combination"),n,TRUE)
p$ace_arb<-sample(c("ACEI","ARB"),n,TRUE);p$proteinuria<-sample(c("positive","negative","not_measured"),n,TRUE)
cfg<-list(level_maps=list(),linear_fallback=character(),drop_interactions=FALSE)
spec<-sap_spec(p,cfg);stopifnot(spec$m==20,length(spec$knots$age$knots)==4)
ds<-sap_design(spec$data,spec);stopifnot(all(c("age_s1","age_s2","age_s3","age_x_egfr","loop_x_heart_failure")%in%ds$terms),!"admissions365"%in%ds$terms,"admissions365"%in%names(ds$candidate))
fit<-sap_fit(spec$data,spec);stopifnot(max(abs(colSums(fit$X*(fit$A-fit$p))))<1e-6)
diag<-sap_diagnostics(fit,spec$data);stopifnot("age_sq"%in%names(diag$balance))
f2<-sap_fit(spec$data,spec,exclude="prior_aki");stopifnot(!"prior_aki"%in%colnames(f2$X))
stopifnot(is.na(pool_effect(list(list(logrr=0,var_logrr=.1,rd=.01,var_rd=.01,risk1=.1,risk0=.09,n1=10,n0=10,events1=1,events0=1)))$nnh))
v<-p;v$sbp[1:630]<-NA;stopifnot(mi_count(v)==35)
v<-p;v$age<-rep(c(60,61),length.out=n);stopifnot(inherits(try(sap_spec(v,cfg),silent=TRUE),"try-error"))
cat("PASS SAP 1.2: four fixed knots, term selection, unweighted SMD denominator, MI count, NNH gate, prior-AKI exclusion\n")

source("triple-whammy/analysis/qba.R")
q<-list(systemic=list(N=1000,a=80,n2=250,tp=70,fp=10,fn2=c(8,3,0),tn2=c(92,97,50),w2=c(.4,.4,.2)),control=list(N=1000,a=40,n2=200,tp=35,fp=5,fn2=c(4,2,0),tn2=c(96,98,50),w2=c(.4,.4,.2)),kappa_ratio_par=c(.8,.95,1.05,1.2))
v1_prior<-q
z<-qba_pv(q,.1,100000L,7L);stopifnot(z$valid==100000,length(z$interval)==3,z$interval[1]<z$interval[2],z$interval[2]<z$interval[3])
o<-qba_otc(2,0,0,1000000,1,1,100000L,7L);stopifnot(abs(o$interval[2]-2)<1e-4)
cat("PASS 100000-draw SAP predictive value / OTC scenarios\n")

source("triple-whammy/analysis/followup.R")
stopifnot(!ref_ok(NULL),!ref_ok(NA_character_),!ref_ok("   "),ref_ok("synthetic"))
u<-data.frame(A=c(0,0,1,1),aki=c(1,0,1,0),event_day=c(4,NA,9,NA),
              cens_day=c(4,6,NA,NA),visit_days=c("1,3","","8",""),pain_days=c("3","","",""))
w<-list(A=u$A,w=c(.25,.75,.75,.25))
v<-ow_curve(u,w);stopifnot(nrow(v)==31,v[4,1]==0,v[5,1]==.25,v[9,2]==0,v[10,2]==.75)
l<-pp_days(u);stopifnot(nrow(l)==49,sum(l$cens)==2,sum(l$event)==1,l$new_visit[1]==0,l$new_visit[2]==1,l$new_pain[3]==0,l$new_pain[4]==1)
r<-followup_report(u,list(w),list(bootstrap_min_success=.9),list(cox=FALSE,pp=FALSE),FALSE,matrix(NA_real_,2,7))
stopifnot(is.null(r$per_protocol_sensitivity),r$curve$systemic[31]==.75)
u$event_day[1]<-31;stopifnot(inherits(try(ow_curve(u,w),silent=TRUE),"try-error"))
set.seed(898)
nfu<-2400L
u<-data.frame(A=rep(0:1,each=nfu/2),aki=rep(c(1,0,0),length.out=nfu),visit_days="",pain_days="",cens_day=NA_real_)
u$event_day<-ifelse(u$aki==1,sample.int(30,nfu,replace=TRUE),NA_real_)
w<-list(A=u$A,w=rep(.5,nfu),X=matrix(1,nfu,1))
z<-pp_estimate(u,w);stopifnot(all(is.finite(z[1:2])),all(is.na(z[3:6])),abs(z[2])<.01)
u$visit_days<-as.character(sample.int(28,nfu,replace=TRUE));u$pain_days<-as.character(sample.int(29,nfu,replace=TRUE))
u$cens_day[seq(1,nfu/2,5)]<-sample.int(30,nfu/10,replace=TRUE)
stopifnot(all(is.finite(pp_estimate(u,w,late=TRUE))))
if(requireNamespace("survival",quietly=TRUE)){
 b<-ow_cox(u,w,"breslow");stopifnot(is.finite(b),abs(b)<.2)
 cat("PASS weighted Cox on synthetic follow-up\n")
}
cat("PASS OW curve, censoring at first switch, prior-day history and IPCW models\n")

# Analytic reference for discordant matched pairs: (b+1/2)/(c+1/2).
for(k in c(0,1,4,8)){
 X<-matrix(c(rep(c(1,0),8-k),rep(c(0,1),k)),ncol=1,dimnames=list(NULL,"expo"))
 y<-rep(c(1,0),8);s<-rep(1:8,each=2)
 q<-conditional_penalty(X,y,s,1)[[1]]
 stopifnot(abs(q$or-(8-k+.5)/(k+.5))<1e-4,q$lower<q$or,q$upper>q$or)
}
stopifnot(inherits(try(conditional_penalty(cbind(X,X),y,s,1),silent=TRUE),"try-error"))
cat("PASS conditional penalty, matched pairs and separation with profile limits\n")

source("triple-whammy/analysis/publication.R")
bb<-baseline_report(list(spec$data),list(fit))
stopifnot(length(bb)>length(SAP_PS),bb[[1]]$variable=="age",length(bb[[1]]$ow1)==3L)
stopifnot(all(weighted_quartiles(1:4,c(10,1,1,1))==1))
td<-testing_report(data.frame(A=c(1,1,0,0),first_test_day=c(1,NA,30,NA)))
stopifnot(td$systemic[1]==1,td$control[30]==1,sum(td$systemic)==1)
z<-spec$data;z$first_test_day<-NA;z$cens_day<-NA;z$death_inhosp30<-0;z$tested<-0
z$nsaid_days<-"";z$nsaid_route<-"";z$cox2<-""
cfg$subgroup_reference<-list(diabetes="0")
stopifnot(followup_counts(z)$systemic[1]==sum(z$A==1))
stopifnot(stratum_effect(1:8,z,list(z),spec,cfg,character(),"test")$status=="descriptive_only")
g<-subgroup_report(z,list(z),spec,cfg,character())
stopifnot(length(g)>2,any(vapply(g,function(v)!is.null(v$effect),logical(1))))
cat("PASS publication tables, test timing, follow-up, subgroup fits and low event guard\n")
# Use the published comparison function with a computationally cheap synthetic sample.
source("triple-whammy/analysis/core.R")
source("triple-whammy/analysis/protocol.R")
source("triple-whammy/analysis/followup.R")
source("triple-whammy/analysis/publication.R")
expr<-parse("triple-whammy/analysis/run.R")
for(i in expr)if(is.call(i)&&as.character(i[[1]])[1]=="<-"&&identical(i[[2]],as.name("comparison")))eval(i)
set.seed(938)
n<-400L
d<-data.frame(arm=rep(c("systemic","paracetamol"),each=n/2),aki=rbinom(n,1,.25),admissions365=0L)
for(k in SAP_CONT)d[[k]]<-30
d$age<-runif(n,40,62)
d$egfr<-runif(n,65,105)
for(k in SAP_BIN)d[[k]]<-0L
for(k in SAP_CAT)d[[k]]<-factor(rep("x",n))
d$diuretic_class<-factor(rep("thiazide",n));d$ace_arb<-factor(rep("ACEI",n));d$proteinuria<-factor(rep("negative",n))
for(k in c("tested","tested14","any_info","nc_lab","nc_prior","nc_care","hyperkalemia","pc_gi","aki_creat","aki_stage2","hospital_aki","primary_admission","acute_dialysis","aki14","aki90","aki_after_day2")) d[[k]]<-rbinom(n,1,.2)
d$first_test_day<-ifelse(d$tested==1,10,NA_real_);d$event_day<-ifelse(d$aki==1,7,NA_real_)
d$death_inhosp30<-0;d$cens_day<-NA_real_;d$nsaid_days<-d$nsaid_route<-d$cox2<-""
cfg<-list(maxit=5L,seed=223L,level_maps=list(),drop_interactions=FALSE,bootstrap=1000L,bootstrap_min_success=.95,diagnostic_grade="pass")
stage<-"diagnostics";late<-FALSE
z<-comparison("paracetamol",FALSE)
stopifnot(is.null(z$main),is.null(z$groups),length(z$diagnostics$baseline)>30)
stage<-"final";z<-comparison("paracetamol",TRUE)
print(z$bootstrap)
stopifnot(z$bootstrap$status=="available",sum(d$aki)==z$main$events1+z$main$events0)
cat("PASS 1000 full pipeline bootstrap, complete synthetic data\n")
# A second, opt-in full bootstrap with genuine within-arm chained imputation.
if(identical(Sys.getenv("TW_TEST_MICE"),"1")){
 stopifnot(requireNamespace("mice",quietly=TRUE))
 set.seed(311)
 d$potassium<-runif(n,3.4,5.2);d$potassium[seq(1,n,13)]<-NA_real_
 cfg$maxit<-1L
 stage<-"diagnostics";mi<-comparison("paracetamol",FALSE)
 stopifnot(mi$diagnostics$imputations==20,is.null(mi$main))
 stage<-"final";mi<-comparison("paracetamol",TRUE)
 stopifnot(mi$bootstrap$status=="available",mi$main$rr$m==20)
 cat("PASS MICE with missing potassium and",mi$bootstrap$successful,"of 1000 full bootstrap replicates\n")
}

# Additional checks for the locked table shells and corrected estimates.
set.seed(514)
testcohort<-d
testcohort$potassium<-4
testcohort$patient_id<-sprintf("S%03d",seq_len(nrow(d)))
testcohort$A<-as.integer(testcohort$arm=="systemic")
plan<-sap_spec(testcohort,cfg);f1<-sap_balance_fit(list(plan$data),plan,cfg)$fits[[1]]
y<-testcohort$aki
oo<-effect_ow(f1,y);ip<-effect_ow(f1,y,iptw=TRUE)
stopifnot(abs(ip$risk1-weighted.mean(y[f1$A==1],1/f1$p[f1$A==1]))<1e-9)
stopifnot(abs(ip$risk0-weighted.mean(y[f1$A==0],1/(1-f1$p[f1$A==0])))<1e-9)
# Compare sandwich variance for inverse weighting to the numeric estimating equations.
beta<-glm.fit(f1$X,f1$A,family=binomial())$coefficients
eq<-function(par){
 pp<-plogis(f1$X%*%par[seq_along(beta)]);pp<-drop(pp)
 cbind(f1$X*(f1$A-pp),f1$A*(y-par[length(beta)+1])/pp,(1-f1$A)*(y-par[length(beta)+2])/(1-pp))
}
theta<-c(beta,ip$risk1,ip$risk0);J<-sapply(seq_along(theta),function(j){
 h<-rep(0,length(theta));h[j]<-1e-5;colSums(eq(theta+h)-eq(theta-h))/2e-5
})
v<-solve(J)%*%crossprod(eq(theta))%*%t(solve(J))
stopifnot(abs(ip$var_rd-sum(tail(diag(v),2))+2*v[nrow(v),nrow(v)-1])<1e-7)
cl<-effect_ow(f1,y,cluster=testcohort$patient_id)
stopifnot(abs(cl$var_rd-oo$var_rd)<1e-10)
ca<-testcohort;ca$diuretic_class<-"not_applicable"
s8<-refit_population(list(status="ready",rows=ca),"ace_only",cfg)
intr<-independent_contrast(s8,pool_effect(list(oo)))
stopifnot(is.finite(s8$rr$estimate),abs(intr$ratio$estimate-1)<1e-8,abs(intr$difference$estimate)<1e-8)
tc<-test_curve(testcohort,list(f1))
stopifnot(all(diff(tc$control)>=0),abs(tail(tc$systemic,1)-effect_ow(f1,testcohort$tested)$risk1)<1e-9)
stopifnot(abs(correct_risks(.04,.8,1)/correct_risks(.02,.4,1)-1)<1e-10,is.na(correct_risks(.001,.4,.95)))
qc<-list(approval_ref="test",v1=v1_prior,v2=list(n=200,confirmed=10,possible=5),sensitivity=list(control_beta=c(30,20),ratio_trap=c(.8,.9,1.1,1.2)))
zq<-run_qba(qc,list(main=pool_effect(list(oo))),518)
stopifnot(zq$fixed_kappa$valid==100000,zq$sensitivity$valid>0,zq$separate_specificity$valid>0)
testcohort$v1_stratum<-ifelse(y==1,"S1","S2a")
qr3<-qba_records(v1_prior,testcohort,cfg,.1,11,1000)
stopifnot(qr3$valid==1000)
cat("PASS table 4, S8, weighted S4 curve, Q1–4 and Q6–9\n")

if(requireNamespace("survival",quietly=TRUE)){
 terms_b<-c("egfr","diabetes","heart_failure","coronary","cerebrovascular","liver","copd","sglt2","ccb","beta_blocker","metformin","aspirin_low","anticoagulant","steroid","ppi","allopurinol","nephrotoxic_abx","contrast7","paracetamol","visits365","scr365")
 matched<-data.frame(definition="B1",set_id=rep(1:30,each=2),case=rep(1:0,30),patient_id=1:60,index_date="2026-04-01",entry_date="2026-01-01",followup_end="2026-06-30",first_event=rep(c("2026-04-01",NA),30),age=77,sex="male",background="both",exposure=c(rep(c("none","current"),10),rep(c("current","none"),20)),duration_days=15,cox2=1,injection=1,creat30=1,ingredient="test")
 for(k in terms_b)matched[[k]]<-0
 matched$egfr<-70
 res<-fit_nested(matched,terms_b,0,518)$results[[1]]
 stopifnot(length(res$combined$estimates)==1,abs(res$combined$estimates[[1]]$or-2)<1e-6,nrow(res$counts)==12,length(res$secondary)>=5)
 cat("PASS table 6 and S11, raw and adjusted matched conditional model\n")
}
