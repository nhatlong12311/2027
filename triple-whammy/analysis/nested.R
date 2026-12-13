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
 # One conditional fit per target model. Use contrasts from the same common-reference model.
 estimate<-function(x,terms,reference){
  terms<-terms[vapply(x[terms],function(v)length(unique(v))>1,logical(1))]
  if(!nrow(x)||anyNA(x[c("expo",terms)])||!reference%in%x$expo||length(unique(x$expo))<2)
   return(list(status="not_estimable",reason="Thiếu tham chiếu, tập ghép hoặc hiệp biến"))
  x$expo<-relevel(factor(x$expo),ref=reference)
  count<-table(factor(x$expo[x$case==1],levels=levels(x$expo)))
  sets<-length(unique(x$set_id))
  if(any(count<5)){
   if(!is.character(penalty_ref)||length(penalty_ref)!=1L||is.na(penalty_ref)||!nzchar(trimws(penalty_ref)))
    return(list(status="pending_penalized_conditional_fit",reason="Dưới 5 ca ở một mức, chờ duyệt hiệu chỉnh"))
   penalized<-function(y){
    X<-model.matrix(reformulate(c("expo",terms)),y)[,-1,drop=FALSE]
    tryCatch(conditional_penalty(X,y$case,y$set_id,grep("^expo",colnames(X))),error=function(e)NULL)
   }
   est<-penalized(x)
   if(is.null(est))return(list(status="not_estimable",reason="Chưa ước lượng được KTC hợp lý có phạt"))
   # A change of reference is an invertible reparameterization of the same model.
   within<-list()
   for(bg in c("both","ace_only","diuretic_only")){
    ref<-paste0(bg,"_none");if(!ref%in%levels(x$expo))next
    y<-x;y$expo<-relevel(x$expo,ref)
    result<-if(ref==reference)est else penalized(y)
    for(v in result)if(startsWith(v$term,paste0("expo",bg,"_"))){
     v$term<-sub("^expo","",v$term);within[[length(within)+1]]<-v
    }
   }
   return(list(status="computed_review_required",method="Hiệu chỉnh Jeffreys có điều kiện, KTC profile",sets=sets,estimates=est,within=within))
  }
  # clogit evaluates a reconstructed coxph call in the parent frame.
  coxph<-survival::coxph;Surv<-survival::Surv;strata<-survival::strata
  f<-reformulate(c("expo",terms,"strata(set_id)"),response="case");environment(f)<-asNamespace("survival")
  fit<-tryCatch(withCallingHandlers(survival::clogit(f,data=x,method="exact"),warning=function(w)stop(conditionMessage(w))),error=function(e)NULL)
  if(is.null(fit)||anyNA(coef(fit))||any(!is.finite(coef(fit))))return(list(status="not_estimable",reason="Cần kiểm tra hội tụ và hạng của mô hình"))
  b<-coef(fit);V<-vcov(fit);ix<-grep("^expo",names(b))
  contrast<-function(j,k=NA_integer_){
   beta<-b[j];v<-V[j,j]
   if(!is.na(k)){beta<-beta-b[k];v<-v+V[k,k]-2*V[j,k]}
   se<-sqrt(v)
   list(term=names(b)[j],or=unname(exp(beta)),lower=unname(exp(beta-qnorm(.975)*se)),upper=unname(exp(beta+qnorm(.975)*se)))
  }
  within<-list()
  for(j in ix){
   term<-sub("^expo","",names(b)[j]);ref<-sub("_(current|recent|past)$","_none",term)
   if(term==ref||!ref%in%levels(x$expo))next
   k<-if(ref==reference)NA_integer_ else match(paste0("expo",ref),names(b))
   if(ref!=reference&&is.na(k))next
   v<-contrast(j,k);v$term<-term;within[[length(within)+1]]<-v
  }
  list(status="computed_review_required",sets=sets,estimates=lapply(ix,contrast),within=within)
 }
 secondary<-function(x,def){
  # Preserve matching. A restricted model may only use sets retaining a case and a control.
  x<-x[x$background=="both",,drop=FALSE]
  if(!nrow(x))return(list())
  current<-x$exposure=="current";none<-x$exposure=="none"
  out<-list()
  add<-function(label,exposed,keep=rep(TRUE,nrow(x)),terms=covars){
   if(anyNA(exposed)|anyNA(keep)||!all(terms%in%names(x)))return(NULL)
   y<-x[keep&(exposed|none),,drop=FALSE];y$expo<-ifelse(exposed[keep&(exposed|none)],"yes","none")
   if(!nrow(y))return(NULL)
   y<-y[ave(y$case,y$set_id,FUN=sum)==1 & ave(y$case,y$set_id,FUN=length)>1,,drop=FALSE]
   if(!nrow(y)||!any(y$expo=="yes"))return(NULL)
   crude<-estimate(y,character(),"none");adj<-estimate(y,terms,"none")
   pick<-function(z)if(length(z$estimates))z$estimates[[1]]else NULL
   out[[length(out)+1]]<<-list(label=label,cases=sum(y$case==1&y$expo=="yes"),controls=sum(y$case==0&y$expo=="yes"),
    ncases=sum(y$case),ncontrols=sum(1-y$case),crude=pick(crude),adjusted=pick(adj),method=adj$method,status=adj$status)
  }
  if("duration_days"%in%names(x)&&is.numeric(x$duration_days)&&all(x$duration_days[current]>0,na.rm=TRUE)){
   add("≤ 30 ngày",current&x$duration_days<=30)
   add("31–90 ngày",current&x$duration_days>30&x$duration_days<=90)
   add("> 90 ngày",current&x$duration_days>90)
  }
  if("ingredient"%in%names(x)){
   counts<-table(x$ingredient[current&x$case==1])
   for(k in names(counts)[counts>=5])add(paste("Hoạt chất",k),current&x$ingredient==k)
  }
  if("cox2"%in%names(x))add("Chọn lọc COX-2",current&x$cox2==1)
  if("injection"%in%names(x))add("Đường tiêm",current&x$injection==1)
  add("Quá khứ 91–365 ngày",x$exposure=="past")
  add("Tuổi > 75",current,x$age>75)
  if(def=="B2"&&"primary_aki"%in%names(x))add("AKI là chẩn đoán chính",current,x$case==0|x$primary_aki==1)
  if(def!="B2"&&"creat30"%in%names(x))add("Chứng có creatinine trong 30 ngày",current,x$case==1|x$creat30==1)
  if(all(paste0("pre_",covars)%in%names(x))){
   for(k in covars)x[[paste0("pre_",k)]][!current]<-x[[k]][!current]
   add("Hiệp biến trước đợt",current,terms=paste0("pre_",covars))
  }
  out
 }
 one<-function(def){
  x<-z[z$definition==def,,drop=FALSE]
  if(!nrow(x))return(list(definition=def,status="no_sets"))
  x$expo<-paste(x$background,x$exposure,sep="_")
  counts<-expand.grid(exposure=c("none","current","recent","past"),background=c("both","ace_only","diuretic_only"),stringsAsFactors=FALSE)
  counts$cases<-counts$controls<-0
  counts$ncases<-sum(x$case);counts$ncontrols<-sum(1-x$case)
  for(j in seq_len(nrow(counts))){
   i<-x$background==counts$background[j]&x$exposure==counts$exposure[j]
   counts$cases[j]<-sum(i&x$case==1);counts$controls[j]<-sum(i&x$case==0)
  }
  list(definition=def,counts=counts,combined=estimate(x,covars,"both_none"),crude=estimate(x,character(),"both_none"),secondary=secondary(x,def))
 }
 list(status="review_required",baseline=riskset_description(z),matched_sets=length(unique(paste(z$definition,z$set_id))),sets_without_controls=matched$dropped,results=lapply(c("B1","B2","B3"),one),note="Review incidence-density sampling, sparse levels and reuse of controls independently.")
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
