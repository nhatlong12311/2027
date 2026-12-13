# Protocol 1.4: overlap weighting in the overlap population.
# No patient data; code intended for independent verification against a second implementation.
fit_ps <- function(d, covars) {
  if (!all(c("A", covars) %in% names(d))) stop("Missing PS terms")
  if (anyNA(d[, c("A",covars), drop=FALSE])) stop("Unresolved PS missingness")
  if (!all(d$A %in% c(0,1)) || length(unique(d$A)) != 2) stop("Both arms required")
  constant <- covars[vapply(d[covars], function(x) length(unique(x)) < 2L, logical(1))]
  terms <- setdiff(covars, constant)
  x <- model.matrix(reformulate(if(length(terms)) terms else "1"), data=d)
  if(qr(x)$rank < ncol(x)) stop("Rank-deficient PS; resolve prespecified terms")
  a <- d$A
  g <- glm.fit(x,a,family=binomial(),control=glm.control(maxit=100,epsilon=1e-10))
  if(!g$converged || g$boundary || any(!is.finite(g$coefficients)) || anyNA(g$fitted.values)) stop("PS nonconvergence/separation")
  p <- g$fitted.values
  if(any(p <= 1e-8 | p >= 1-1e-8)) stop("PS near boundary; investigate overlap/separation")
  h <- p*(1-p)
  info <- crossprod(x, x*h)
  if(rcond(info)<1e-12) stop("Ill-conditioned propensity information")
  w <- ifelse(a==1,1-p,p)
  list(A=a,X=x,p=p,w=w,constant=constant,score=x*(a-p),info=info)
}
effect_ow <- function(ps,y,mask=rep(TRUE,length(y)),cluster=NULL,iptw=FALSE) {
  a <- ps$A; p <- ps$p; n <- length(a)
  if(length(y)!=n || length(mask)!=n || anyNA(mask)) stop("Invalid outcome mask")
  if(anyNA(y[mask]) || any(!y[mask] %in% c(0,1))) stop("Unresolved or nonbinary outcome")
  # Outcome-specific complete observed subset; PS remains defined on the full target cohort.
  y[!mask] <- 0; m <- as.numeric(mask)
  if(iptw){w1<-m*a/p;w0<-m*(1-a)/(1-p)}
  else {w1<-m*a*(1-p);w0<-m*(1-a)*p}
  s1 <- sum(w1); s0 <- sum(w0)
  if(s1<=0||s0<=0)stop("No weighted observations in an arm")
  r1 <- sum(w1*y)/s1; r0 <- sum(w0*y)/s0
  # Estimating equations: score for beta, A(1-p)(Y-r1), (1-A)p(Y-r0).
  # Full sandwich uses the derivative of both outcome scores with respect to estimated beta.
  ib <- ps$score %*% solve(ps$info)
  # For IPTW the derivative is -w1*(1-p) or w0*p, respectively.
  if(iptw){
   c1<-colSums(ps$X*(w1*(1-p)*(y-r1)))
   c0<--colSums(ps$X*(w0*p*(y-r0)))
  }else{
  c1 <- colSums(ps$X * (m*a*p*(1-p)*(y-r1)))
  c0 <- -colSums(ps$X * (m*(1-a)*p*(1-p)*(y-r0)))
  }
  ir1 <- (w1*(y-r1) - as.vector(ib%*%c1))/s1
  ir0 <- (w0*(y-r0) - as.vector(ib%*%c0))/s0
  if(!is.null(cluster)){
   if(length(cluster)!=n||anyNA(cluster)||length(unique(cluster))<2)stop("Invalid patient clusters")
   sums<-rowsum(cbind(ir1,ir0),cluster,reorder=FALSE);ir1<-sums[,1];ir0<-sums[,2]
  }
  rd <- r1-r0; vr <- sum((ir1-ir0)^2)
  logrr <- if(r0>0&&r1>0)log(r1/r0) else NA_real_
  vl <- if(is.finite(logrr))sum((ir1/r1-ir0/r0)^2) else NA_real_
  list(risk1=r1,risk0=r0,rd=rd,var_rd=vr,logrr=logrr,var_logrr=vl,
       n1=sum(mask&a==1),n0=sum(mask&a==0),events1=sum(y[mask&a==1]),events0=sum(y[mask&a==0]))
}
rubin <- function(q,u,transform=identity) {
  if(length(q)==0||any(!is.finite(q))||any(!is.finite(u))||any(u<0))return(list(estimate=NA_real_,lower=NA_real_,upper=NA_real_,reason="not estimable in all imputations"))
  m<-length(q); b<-if(m>1)var(q) else 0; ub<-mean(u); total<-ub+(1+1/m)*b
  df<-if(b>0)(m-1)*(1+ub/((1+1/m)*b))^2 else Inf
  critical<-qt(.975,df); est<-mean(q)
  list(estimate=transform(est),lower=transform(est-critical*sqrt(total)),upper=transform(est+critical*sqrt(total)),variance=total,df=if(is.finite(df))df else NA_real_,m=m)
}
pool_effect <- function(x) {
  rr<-rubin(vapply(x,\(z)z$logrr,0.0),vapply(x,\(z)z$var_logrr,0.0),exp)
  rd<-rubin(vapply(x,\(z)z$rd,0.0),vapply(x,\(z)z$var_rd,0.0))
  list(rr=rr,rd=rd,risk1=mean(vapply(x,\(z)z$risk1,0.0)),risk0=mean(vapply(x,\(z)z$risk0,0.0)),
    n1=x[[1]]$n1,n0=x[[1]]$n0,events1=x[[1]]$events1,events0=x[[1]]$events0,
    nnh=if(is.finite(rd$estimate)&&rd$estimate>0&&is.finite(rd$lower)&&rd$lower>0)1/rd$estimate else NA_real_)
}
wmean <- function(x,w)sum(x*w)/sum(w)
wvar <- function(x,w)sum(w*(x-wmean(x,w))^2)/sum(w)
balance_one <- function(x,a,w) {
  g1<-a==1;g0<-a==0
  m1<-wmean(x[g1],w[g1]);m0<-wmean(x[g0],w[g0])
  v1<-wvar(x[g1],w[g1]);v0<-wvar(x[g0],w[g0]);den<-sqrt((var(x[g1])+var(x[g0]))/2)
  c(smd=if(den>0)(m1-m0)/den else if(m1==m0)0 else NA_real_,variance_ratio=if(v0>0)v1/v0 else NA_real_)
}
diagnose_ps <- function(ps,d,interactions=character()) {
  a<-ps$A; w<-ps$w;ess<-function(x)sum(x)^2/sum(x^2)
  X<-ps$X[,colnames(ps$X)!="(Intercept)",drop=FALSE]
  extra<-list()
  continuous<-names(d)[vapply(d,is.numeric,logical(1)) & names(d)%in%colnames(X)]
  for(k in continuous)if(length(unique(d[[k]]))>2)extra[[paste0(k,"^2")]]<-d[[k]]^2
  for(term in interactions){
    pair<-strsplit(term,":",fixed=TRUE)[[1]]
    if(length(pair)!=2||!all(pair%in%colnames(X)))stop("Diagnostic interaction not found in PS matrix")
    extra[[term]]<-X[,pair[1]]*X[,pair[2]]
  }
  rows<-lapply(c(as.list(as.data.frame(X)),extra),function(x)list(before=as.list(balance_one(x,a,rep(1,length(a)))),after=as.list(balance_one(x,a,w))))
  list(ess1=ess(w[a==1]),ess0=ess(w[a==0]),constant_terms=ps$constant,balance=rows,
    ps_hist=list(breaks=seq(0,1,.1),systemic=hist(ps$p[a==1],breaks=seq(0,1,.1),plot=FALSE,include.lowest=TRUE)$counts,control=hist(ps$p[a==0],breaks=seq(0,1,.1),plot=FALSE,include.lowest=TRUE)$counts))
}

# Explicit sensitivity scenarios only; no assumed distributions or reference sensitivity.
evalue <- function(rr,lo,hi){
 if(!is.finite(rr)||rr<=0)return(list(point=NA_real_,bound=NA_real_))
 e<-function(x){x<-max(x,1/x);x+sqrt(x*(x-1))}
 b<-if(!is.finite(lo)||!is.finite(hi)||lo<=0||hi<=0)NA_real_ else if(lo<=1&&hi>=1)1 else e(if(rr>1)lo else hi)
 list(point=e(rr),bound=b)
}
misclassification_scenarios <- function(risk1,risk0,scenarios){
 if(!is.data.frame(scenarios)||!all(c("se1","se0","sp1","sp0","control_contamination")%in%names(scenarios)))stop("Approved scenario parameters required")
 lapply(seq_len(nrow(scenarios)),function(i){
  z<-scenarios[i,];x<-unlist(z[c("se1","se0","sp1","sp0","control_contamination")]);if(any(!is.finite(x))||any(x<0|x>1)||z$se1+z$sp1<=1||z$se0+z$sp0<=1||z$control_contamination>=1)return(list(status="invalid_parameters"))
  a<-(risk1+z$sp1-1)/(z$se1+z$sp1-1);b<-(risk0+z$sp0-1)/(z$se0+z$sp0-1);c<-(b-z$control_contamination*a)/(1-z$control_contamination)
  if(any(c(a,b,c)<0|c(a,b,c)>1))return(list(status="incompatible_with_observed_risks",parameters=as.list(z)))
  list(status="scenario_only",parameters=as.list(z),risk1=a,risk0=c,rr=if(c>0)a/c else NA_real_,rd=a-c)
 })
}
testing_weighted <- function(d,ps,y,tested,terms){
 if(anyNA(tested)||length(unique(tested))!=2)return(c(logrr=NA_real_,rd=NA_real_))
 v<-d;v$A<-tested;q<-fit_ps(v,terms)$p
 # Selection model specified in protocol 5.10, no undocumented clipping.
 w<-ps$w/q
 r1<-wmean(y[tested==1&ps$A==1],w[tested==1&ps$A==1]);r0<-wmean(y[tested==1&ps$A==0],w[tested==1&ps$A==0])
 c(logrr=if(is.finite(r1)&&is.finite(r0)&&r1>0&&r0>0)log(r1/r0)else NA_real_,rd=r1-r0)
}
