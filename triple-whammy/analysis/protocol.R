# SAP 1.2 (13/12/2026), sections 3.2--3.4, 4.2, 5.
# Fixed, outcome-blinded design. No treatment/outcome coefficients selected by p-value.
SAP_CONT <- c("age","egfr","potassium","sbp","visits365","scr365")
SAP_CAT <- c("sex","insurance","year","clinic","specialty","proteinuria","ace_arb","diuretic_class","indication")
SAP_BIN <- c("prior_aki","diabetes","heart_failure","coronary","cerebrovascular","liver","copd","gout","cancer","sglt2","ccb","beta_blocker","metformin","aspirin_low","anticoagulant","steroid","ppi","allopurinol","nephrotoxic_abx","contrast7")
SAP_PS <- c(SAP_CONT,SAP_CAT,SAP_BIN)
SAP_AUX <- c("admissions365")
mi_count <- function(d)max(20L,ceiling(100*mean(!complete.cases(d[,c(SAP_PS,SAP_AUX),drop=FALSE]))))
# Define the categorical groups and knots on the original, incomplete comparison cohort.
sap_spec <- function(d,cfg,absent=character()){
 if(!all(c("A","aki",SAP_PS,SAP_AUX)%in%names(d)))stop("SAP dictionary incomplete")
 mapping<-list();d$clinic<-as.character(d$clinic)
 tab<-table(d$clinic);rare<-names(tab)[tab<50]
 if(length(rare))d$clinic[d$clinic%in%rare]<-"OTHER_CLINICS"
 for(k in SAP_CAT){
   d[[k]]<-as.character(d[[k]])
   mp<-cfg$level_maps[[k]]
   if(!is.null(mp)){mp<-unlist(mp);if(is.null(names(mp))||any(!nzchar(mp)))stop("Invalid clinical grouping map");i<-d[[k]]%in%names(mp);d[[k]][i]<-unname(mp[d[[k]][i]])}
   mapping[[k]]<-list(levels=sort(unique(d[[k]][!is.na(d[[k]])])),map=mp)
   if(length(mapping[[k]]$levels)>1){
    t<-table(factor(d[[k]],levels=mapping[[k]]$levels),factor(d$A,levels=0:1))
    if(any(t<20))stop(paste("Sparse categorical level; clinically approved grouping required:",k))
   }
   d[[k]]<-factor(d[[k]],levels=mapping[[k]]$levels)
 }
 if(!"diuretic_class"%in%absent&&length(setdiff(na.omit(as.character(d$diuretic_class)),c("thiazide","loop","aldosterone","combination"))))stop("SAP requires four reviewed diuretic categories")
 if(!"ace_arb"%in%absent&&length(setdiff(na.omit(as.character(d$ace_arb)),c("ACEI","ARB"))))stop("ACEi/ARB classification needs review")
 if(length(setdiff(na.omit(as.character(d$proteinuria)),c("positive","negative","not_measured"))))stop("Proteinuria requires positive/negative/not_measured; not_measured is a category")
 if(any(vapply(d[c(SAP_PS,SAP_AUX)],function(x)all(is.na(x)),logical(1))))stop("A required SAP variable is entirely missing")
 knots<-list();linear<-as.character(cfg$linear_fallback)
 if(length(linear)&&(!all(linear%in%SAP_CONT)||is.null(cfg$amendment_ref)||!nzchar(cfg$amendment_ref)))stop("Linear fallback requires documented SAP amendment")
 for(k in SAP_CONT){
  x<-d[[k]][!is.na(d[[k]])]
  q<-as.numeric(quantile(x,c(.05,.35,.65,.95),names=FALSE))
  if(length(unique(x))==1)knots[[k]]<-list(mode="constant",knots=q)
  else if(k%in%linear)knots[[k]]<-list(mode="linear_amendment",knots=q)
  else {if(length(unique(q))<4)stop(paste("Repeated prespecified spline knots; adjudicate without seeing outcome:",k));knots[[k]]<-list(mode="ns",knots=q)}
 }
 list(data=d,knots=knots,mapping=mapping,m=mi_count(d),amendment_ref=cfg$amendment_ref)
}
sap_impute <- function(x,m,maxit,seed){
 v<-x[,unique(c("A","aki",SAP_PS,SAP_AUX)),drop=FALSE]
 if(anyNA(v[,c("A","aki")]))stop("Exposure and outcome must be observed")
 if(!anyNA(v))return(list(v))
 if(!requireNamespace("mice",quietly=TRUE))stop("Install reviewed mice")
 sets<-lapply(0:1,function(a){
  idx<-which(v$A==a);z<-v[idx,,drop=FALSE]
  if(!length(idx))stop("Both arms required")
  missing<-colSums(is.na(z))>0
  if(!any(missing))return(rep(list(z),m))
  if(any(vapply(z,function(x)all(is.na(x)),logical(1))))stop("A variable is unobserved within one arm")
  constants<-names(z)[vapply(z,function(x)length(unique(x[!is.na(x)]))<2L,logical(1))]
  if(any(missing[constants]))stop("Constant observed level with missing values requires review")
  stable<-z[constants];z<-droplevels(z[setdiff(names(z),constants)])
  binary<-intersect(SAP_BIN,names(z))
  for(k in binary)z[[k]]<-factor(z[[k]],levels=0:1)
  ini<-mice::mice(z,maxit=0,printFlag=FALSE)
  method<-ini$method;pred<-ini$predictorMatrix
  if("aki"%in%names(z)){method["aki"]<-"";pred["aki",]<-0}
  if(!all(method[colSums(is.na(z))>0]!=""))stop("Unresolved imputation specification")
  mi<-mice::mice(z,m=m,maxit=maxit,method=method,predictorMatrix=pred,seed=seed+a,printFlag=FALSE)
  if(!is.null(mi$loggedEvents)&&nrow(mi$loggedEvents)>0)stop("MICE logged events require review before release")
  lapply(seq_len(m),function(j){r<-mice::complete(mi,j);for(k in binary)r[[k]]<-as.numeric(as.character(r[[k]]));for(k in constants)r[[k]]<-stable[[k]];r[,names(v),drop=FALSE]})
 })
 lapply(seq_len(m),function(j){
  z<-v;z[v$A==0,]<-sets[[1]][[j]];z[v$A==1,]<-sets[[2]][[j]]
  if(anyNA(z))stop("Imputation incomplete")
  z
 })
}
sap_design <- function(d,spec,added=character(),exclude=character(),drop_interactions=FALSE){
 X<-list();candidate<-list()
 # Scale columns after basis construction for numerical conditioning, not to change the model.
 for(k in setdiff(SAP_CONT,exclude)){
  q<-spec$knots[[k]]
  if(q$mode=="ns"){
    B<-splines::ns(d[[k]],knots=q$knots[2:3],Boundary.knots=q$knots[c(1,4)])
    for(j in seq_len(ncol(B)))X[[paste0(k,"_s",j)]]<-as.numeric(B[,j])
  }else if(q$mode=="linear_amendment")X[[k]]<-d[[k]]
  candidate[[paste0(k,"_sq")]]<-d[[k]]^2
 }
 for(k in setdiff(SAP_CAT,exclude)){
  lev<-spec$mapping[[k]]$levels
  if(length(lev)>1)for(j in 2:length(lev))X[[paste0(k,"_L",j)]]<-as.numeric(as.character(d[[k]])==lev[j])
 }
 for(k in setdiff(SAP_BIN,exclude))X[[k]]<-d[[k]]
 loop<-as.numeric(d$diuretic_class=="loop")
 if(!drop_interactions){
  if(!any(c("age","egfr")%in%exclude))X$age_x_egfr<-d$age*d$egfr
  if(!any(c("diuretic_class","heart_failure")%in%exclude))X$loop_x_heart_failure<-loop*d$heart_failure
 }
 # Every pair among seven prognostic terms; represent diuretic by the three nonreference indicators.
 progn<-list(age=list(age=d$age),egfr=list(egfr=d$egfr),diuretic_class=list(),heart_failure=list(heart_failure=d$heart_failure),diabetes=list(diabetes=d$diabetes),prior_aki=list(prior_aki=d$prior_aki),scr365=list(scr365=d$scr365))
 for(j in seq_along(spec$mapping$diuretic_class$levels)){
   lev<-spec$mapping$diuretic_class$levels[j];if(j>1)progn$diuretic_class[[paste0("diur_L",j)]]<-as.numeric(d$diuretic_class==lev)
 }
 progn<-progn[setdiff(names(progn),exclude)]
 if(length(progn)>1)for(pair in combn(names(progn),2,simplify=FALSE)){
  if(setequal(pair,c("age","egfr"))&&!drop_interactions)next
  for(k in names(progn[[pair[1]]]))for(l in names(progn[[pair[2]]])){
    if(!drop_interactions&&setequal(pair,c("diuretic_class","heart_failure"))&&any(grepl("^diur_L",c(k,l)))){
      jj<-as.integer(sub("diur_L","",if(grepl("^diur_L",k))k else l));if(spec$mapping$diuretic_class$levels[jj]=="loop")next
    }
    candidate[[paste(pair[1],pair[2],k,l,sep="_x_")]]<-progn[[pair[1]]][[k]]*progn[[pair[2]]][[l]]
  }
 }
 candidate$admissions365<-d$admissions365
 if(length(added)){
  if(!all(added%in%names(candidate)))stop("Locked balancing term unavailable")
  X<-c(X,candidate[added])
 }
 # Retain only nonconstant columns, standardized. Rank deficiency is a review event, not arbitrary deletion.
 X<-X[vapply(X,function(v)length(unique(v))>1,logical(1))]
 X<-lapply(X,function(v)as.numeric((v-mean(v))/sd(v)))
 list(data=as.data.frame(c(list(A=d$A),X),check.names=FALSE),terms=names(X),candidate=candidate[setdiff(names(candidate),added)],added=added)
}
sap_fit <- function(d,spec,added=character(),exclude=character(),drop_interactions=FALSE){
 des<-sap_design(d,spec,added,exclude,drop_interactions)
 fit<-fit_ps(des$data,des$terms);fit$candidates<-des$candidate;fit$added<-added;fit
}
sap_diagnostics <- function(fit,d){
 a<-fit$A;w<-fit$w
 base<-diagnose_ps(fit,as.data.frame(list(A=a)))
 # Do not use SMD of fitted terms as a diagnostic of model adequacy.
 base$n1<-sum(a==1);base$n0<-sum(a==0);base$sum1<-sum(w[a==1]);base$sum0<-sum(w[a==0])
 base$extreme<-list(systemic=mean((fit$p<.05|fit$p>.95)[a==1]),control=mean((fit$p<.05|fit$p>.95)[a==0]))
 base$balance<-lapply(fit$candidates,function(x)list(before=as.list(balance_one(x,a,rep(1,length(a)))),after=as.list(balance_one(x,a,w))))
 base$variance_ratios<-lapply(d[SAP_CONT],function(x)unname(balance_one(x,a,w)["variance_ratio"]))
 base
}
sap_balance_fit <- function(completed,spec,cfg,added=NULL){
 if(!is.null(added))return(list(fits=lapply(completed,sap_fit,spec=spec,added=added,drop_interactions=isTRUE(cfg$drop_interactions)),added=added,rounds=NULL))
 if(isTRUE(cfg$drop_interactions)&&(!is.character(cfg$amendment_ref)||!nzchar(cfg$amendment_ref)))stop("Interaction omission must have documented SAP decision")
 added<-character();history<-list()
 for(round in 0:2){
  fits<-lapply(completed,sap_fit,spec=spec,added=added,drop_interactions=isTRUE(cfg$drop_interactions))
  diagnostics<-Map(sap_diagnostics,fits,completed)
  terms<-names(diagnostics[[1]]$balance)
  vals<-setNames(vapply(terms,function(k){v<-vapply(diagnostics,function(x)x$balance[[k]]$after$smd,0.0);if(any(!is.finite(v)))Inf else max(abs(v))},0.0),terms)
  bad<-names(vals)[vals>.1]
  history[[round+1]]<-list(round=round,added=added,maximum_smd=as.list(vals),unbalanced=bad)
  if(!length(bad)||round==2)return(list(fits=fits,added=added,rounds=history,residual=bad,diagnostics=diagnostics))
  added<-unique(c(added,bad))
 }
}
sap_tested <- function(d,ps,y,tested,spec){
 if(anyNA(tested)||length(unique(tested))!=2)return(c(logrr=NA_real_,rd=NA_real_))
 cols<-list(treatment=d$A,heart_failure=d$heart_failure,diabetes=d$diabetes)
 for(k in c("age","egfr","scr365")){
  q<-spec$knots[[k]]
  if(q$mode=="ns"){b<-splines::ns(d[[k]],knots=q$knots[2:3],Boundary.knots=q$knots[c(1,4)]);for(j in seq_len(ncol(b)))cols[[paste0(k,"_s",j)]]<-b[,j]}
  else if(q$mode=="linear_amendment")cols[[k]]<-d[[k]]
 }
 for(k in c("specialty","diuretic_class")){lev<-spec$mapping[[k]]$levels;if(length(lev)>1)for(j in 2:length(lev))cols[[paste0(k,"_L",j)]]<-as.numeric(d[[k]]==lev[j])}
 v<-as.data.frame(c(list(A=tested),cols));q<-fit_ps(v,names(cols))$p
 w<-ps$w/q;g1<-tested==1&d$A==1;g0<-tested==1&d$A==0
 if(!any(g1)||!any(g0))return(c(logrr=NA_real_,rd=NA_real_))
 r1<-wmean(y[g1],w[g1]);r0<-wmean(y[g0],w[g0])
 c(logrr=if(r1>0&&r0>0)log(r1/r0)else NA_real_,rd=r1-r0)
}
