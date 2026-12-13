# SAP 3.6–3.7. Input order is that of one completed cohort (or one resample).
ref_ok <- function(x) is.character(x) && length(x)==1L && !is.na(x) && nzchar(trimws(x))
check_followup <- function(x){
 if(!all(c("event_day","aki","A")%in%names(x))||!all(x$aki%in%0:1)||
    !all(x$A%in%0:1)||any((x$aki==1)!=(!is.na(x$event_day)))||
    !all(na.omit(x$event_day)%in%1:30))stop("Check event times")
}
ow_curve <- function(x,ps){
 check_followup(x)
 if(!all(x$A==ps$A)||any(!is.finite(ps$w)|ps$w<=0))stop("Check weights")
 # Initial treatment estimand. All subjects have a complete 30-day window.
 risk<-function(a){
  ix<-x$A==a
  if(!any(ix))stop("Empty arm")
  vapply(0:30,function(j)sum(ps$w[ix & !is.na(x$event_day) & x$event_day<=j])/sum(ps$w[ix]),numeric(1))
 }
 cbind(control=risk(0),systemic=risk(1))
}
ow_cox <- function(x,ps,ties){
 check_followup(x)
 if(!ties%in%c("breslow","efron")||!requireNamespace("survival",quietly=TRUE))stop("Confirm Cox settings")
 if(length(unique(x$A[x$aki==1]))!=2L)stop("Events needed in both arms")
 d<-data.frame(t=ifelse(is.na(x$event_day),30,x$event_day),event=x$aki,A=x$A,w=ps$w)
 fit<-withCallingHandlers(survival::coxph(survival::Surv(t,event)~A,data=d,weights=w,ties=ties,robust=FALSE),
   warning=function(w)stop("Cox fit requires review"))
 b<-unname(coef(fit)[1]);if(!is.finite(b))stop("No finite log HR")
 b
}
pp_days <- function(x){
 check_followup(x)
 if(!all(c("cens_day","pain_days","visit_days")%in%names(x))||
    !all(na.omit(x$cens_day)%in%1:30)||any(x$A==1 & !is.na(x$cens_day)))stop("Check crossover days")
 n<-pmin(30,ifelse(is.na(x$cens_day),30,x$cens_day),ifelse(is.na(x$event_day),30,x$event_day))
 i<-rep(seq_len(nrow(x)),n);day<-sequence(n)
 # Keep the censoring row for the censoring model only. Use prior-day history,
 # so same-day visits cannot reveal the switch. Requires local approval.
 history<-function(v){
  if(anyNA(v))stop("Unresolved time-varying history")
  first<-vapply(strsplit(as.character(v),",",fixed=TRUE),function(s){
   if(!length(s))return(Inf)
   if(!all(s%in%as.character(1:30)))stop("Check visit or pain history")
   min(as.numeric(s))
  },numeric(1))
  as.integer(first[i]<day)
 }
 cens<-!is.na(x$cens_day[i])&x$cens_day[i]==day
 event<-!cens & !is.na(x$event_day[i]) & x$event_day[i]==day
 data.frame(i=i,day=day,A=x$A[i],cens=as.integer(cens),event=as.integer(event),
            new_visit=history(x$visit_days),new_pain=history(x$pain_days))
}
pp_estimate <- function(x,ps,detail=FALSE,late=FALSE,summary_only=FALSE){
 l<-pp_days(x);g<-l$A==0
 if(!all(ps$A==x$A)||!any(g)||all(g))stop("Check treatment groups")
 # The baseline model matrix includes the locked PS terms, excluding intercept.
 X<-ps$X[l$i[g],-1,drop=FALSE]
 X<-cbind(1,splines::ns(l$day[g],df=3),X,l$new_visit[g],l$new_pain[g])
 pr<-rep(1,nrow(l))
 if(any(l$cens[g]==1)){
  fit<-glm.fit(X,1-l$cens[g],family=binomial())
  if(!fit$converged||fit$boundary||fit$rank<ncol(X)||any(fit$fitted.values<=0))stop("Censoring model requires review")
  pr[g]<-fit$fitted.values
 }
 inv<-1/ave(pr,l$i,FUN=cumprod)
 if(any(!is.finite(inv)))stop("Unstable weights")
 if(summary_only){
  kept<-l$cens==0
  wt<-ps$w[l$i]*pmin(inv,unname(quantile(inv,.99)))
  counts<-function(a){
   i<-kept&l$A==a
   scale<-sum(ps$A==a)/sum(ps$w[ps$A==a])
   c(sum(ps$A==a),vapply(1:30,function(d)sum(wt[i&l$day==d])*scale,numeric(1)))
  }
  return(c(mean(inv[g]),max(inv[g]),unname(quantile(inv[g],.99)),counts(1),counts(0)))
 }
 run<-function(q){
  w<-ps$w[l$i]*pmin(inv,unname(quantile(inv,q)))
  z<-l[l$cens==0,];z$w<-w[l$cens==0]
  fit<-glm(event~A*splines::ns(day,df=3),data=z,weights=w,family=quasibinomial())
  if(!fit$converged||fit$boundary||anyNA(coef(fit)))stop("Outcome model requires review")
  grid<-expand.grid(day=1:30,A=0:1)
  h<-matrix(predict(fit,newdata=grid,type="response"),ncol=2)
  if(any(!is.finite(h)))stop("Unstable daily hazard")
  y<-1-apply(1-h,2,cumprod)
  if(any(y[30,]<=0))stop("No risk ratio")
  if(detail)return(c(y[,1],y[,2]))
  c(log(y[30,2]/y[30,1]),y[30,2]-y[30,1])
 }
 if(detail)run(.99) else if(!late)c(run(.99),rep(NA_real_,4)) else unlist(lapply(c(.99,1,.95),run),use.names=FALSE)
}
# Inference uses the same resampled people and re-estimated weights as the main estimator.
followup_components <- function(x,fits,cfg,enabled,late){
 hr<-if(enabled$cox)tryCatch(mean(vapply(fits,function(f)ow_cox(x,f,cfg$cox_ties),numeric(1))),error=function(e)NA_real_)else NA_real_
 pp<-rep(NA_real_,6)
 if(enabled$pp)pp<-tryCatch(rowMeans(vapply(fits,function(f)pp_estimate(x,f,late=late),numeric(6))),error=function(e)pp)
 if(!late)pp[3:6]<-NA_real_
 c(hr,pp)
}
followup_report <- function(x,fits,cfg,enabled,late,draws){
 z<-followup_components(x,fits,cfg,enabled,late)
 iv<-function(j,log=FALSE){
  ok<-is.finite(draws[,j]);good<-mean(ok)>=cfg$bootstrap_min_success && is.finite(z[j])
  trans<-if(log)exp else identity
  list(estimate=if(is.finite(z[j]))trans(z[j])else NULL,successful=sum(ok),
       ci=if(good)trans(unname(quantile(draws[ok,j],c(.025,.975))))else NULL,
       status=if(good)"available_review_required"else "not_estimable_or_insufficient_bootstrap")
 }
 effect<-function(j)list(rr=iv(j,TRUE),rd=iv(j+1))
 curve<-Reduce("+",lapply(fits,function(f)ow_curve(x,f)))/length(fits)
 ans<-list(curve=data.frame(day=0:30,curve),cox=if(enabled$cox)c(iv(1,TRUE),list(ties=cfg$cox_ties))else list(status="pending_tie_method"),
           per_protocol=if(enabled$pp)effect(2)else list(status="pending_reviewed_time_history"))
 if(enabled$pp&&is.finite(z[2])){
  y<-rowMeans(vapply(fits,function(f)pp_estimate(x,f,TRUE),numeric(60)))
  ans$per_protocol$curve<-data.frame(day=0:30,control=c(0,y[1:30]),systemic=c(0,y[31:60]))
  info<-rowMeans(vapply(fits,function(f)pp_estimate(x,f,summary_only=TRUE),numeric(65)))
  ans$per_protocol$weights<-info[1:3]
  ans$per_protocol$curve$systemic_risk<-info[4:34]
  ans$per_protocol$curve$control_risk<-info[35:65]
  if(late)ans$per_protocol_sensitivity<-list(uncapped=effect(4),p95=effect(6))
 }
 ans
}
