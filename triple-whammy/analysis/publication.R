# Aggregate-only reporting for the locked comparisons. No patient or visit IDs.
weighted_quartiles <- function(x,w) {
 if(!length(x)||length(w)!=length(x)||any(!is.finite(x))||any(!is.finite(w)|w<=0))stop("Invalid weighted sample")
 o<-order(x);cw<-cumsum(w[o])/sum(w)
 vapply(c(.25,.5,.75),function(p)x[o[which(cw>=p)[1]]],numeric(1))
}
baseline_report <- function(completed,fits){
 stopifnot(length(completed)>0,length(completed)==length(fits))
 fields<-c(SAP_CONT,SAP_CAT,SAP_BIN,SAP_AUX,"age75","egfr60")
 rows<-list()
 for(key in fields){
  catvar<-key%in%SAP_CAT
  variation<-if(catvar)sort(unique(as.character(completed[[1]][[key]])))else ""
  for(lev in variation){
   byMI<-Map(function(x,f){
    stopifnot(all(x$A==f$A))
    z<-if(key=="age75")as.numeric(x$age>=75)else if(key=="egfr60")as.numeric(x$egfr<60)else x[[key]]
    if(catvar)z<-as.numeric(as.character(z)==lev)
    one<-function(arm,weighted){
     i<-x$A==arm;v<-z[i];w<-if(weighted)f$w[i]else rep(1,sum(i))
     if(key%in%c(SAP_CONT,SAP_AUX)){
      if(weighted)weighted_quartiles(v,w)else as.numeric(quantile(v,c(.25,.5,.75)))
     }else weighted.mean(v,w)
    }
    list(raw1=one(1,FALSE),raw0=one(0,FALSE),ow1=one(1,TRUE),ow0=one(0,TRUE),
         smd=unname(balance_one(z,x$A,rep(1,nrow(x)))["smd"]))
   },completed,fits)
   pooled<-lapply(names(byMI[[1]]),function(k)Reduce("+",lapply(byMI,"[[",k))/length(byMI))
   names(pooled)<-names(byMI[[1]])
   rows[[length(rows)+1]]<-c(list(variable=key,level=lev),pooled)
  }
 }
 rows
}
testing_report<-function(x){
 one<-function(a)tabulate(as.integer(x$first_test_day[x$A==a]),nbins=30)
 data.frame(day=1:30,systemic=one(1),control=one(0))
}
followup_counts<-function(x){
 get<-function(a){
  z<-x[x$A==a,,drop=FALSE]
  c(nrow(z),sum(!is.na(z$cens_day)),sum(z$aki==1),sum(z$death_inhosp30==1),sum(z$tested==0))
 }
 data.frame(label=c("Đầu kỳ","Chứng được kê NSAID toàn thân sau chỉ số","AKI trong 30 ngày","Tử vong ghi nhận","Không xét nghiệm creatinine"),systemic=get(1),control=get(0))
}
# Same fixed basis as the full comparison. The log-likelihood with level-specific
# intercepts and ALL level-by-design interactions is block-separable by stratum.
# Solve blocks separately, including for small strata, dropping only constant terms.
stratum_effect<-function(ix,x,completed,spec,cfg,added,label){
 stat<-list(label=label,n1=sum(x$A[ix]==1),n0=sum(x$A[ix]==0),
            e1=sum(x$aki[ix]==1&x$A[ix]==1),e0=sum(x$aki[ix]==1&x$A[ix]==0))
 if(min(stat$e1,stat$e0)<10)return(c(stat,list(status="descriptive_only")))
 fits<-tryCatch(lapply(completed,function(z){
  f<-sap_fit(z[ix,,drop=FALSE],spec,added=added,drop_interactions=isTRUE(cfg$drop_interactions))
  effect_ow(f,x$aki[ix])
 }),error=function(e)NULL)
 if(is.null(fits))return(c(stat,list(status="review_fit")))
 c(stat,list(status="review_required",effect=pool_effect(fits),parts=fits))
}
subgroup_report<-function(x,completed,spec,cfg,added){
 by<-list(age=cut(x$age,c(-Inf,65,75,Inf),right=FALSE,labels=c("<65","65–74","≥75")),
          egfr=cut(x$egfr,c(15,30,45,60,Inf),right=FALSE,labels=c("15–29","30–44","45–59","≥60")),
          diuretic_class=x$diuretic_class,ace_arb=x$ace_arb,diabetes=x$diabetes,heart_failure=x$heart_failure,sglt2=x$sglt2)
 desc<-c(age="Tuổi",egfr="eGFR",diuretic_class="Lợi tiểu",ace_arb="ACEi/ARB",diabetes="Đái tháo đường",heart_failure="Suy tim",sglt2="SGLT2")
 rows<-list()
 for(k in names(by)){
  group<-as.character(by[[k]])
  # No silent deletion or reclassification if membership differs between imputations.
  if(anyNA(group))next
  strata<-sort(unique(group));if(length(strata)<2)next
  out<-lapply(strata,function(h)stratum_effect(which(group==h),x,completed,spec,cfg,added,paste(desc[[k]],h)))
  ref<-cfg$subgroup_reference[[k]]
  if(is.character(ref)&&length(ref)==1&&ref%in%strata){
   z<-out[[match(ref,strata)]]
   if(!is.null(z$parts))for(j in which(strata!=ref)){
    v<-out[[j]]
    if(is.null(v$parts))next
    # Independent, non-overlapping groups within each imputation. Pool the contrasts.
    contrast<-function(key,var,trans){
     q<-vapply(seq_along(v$parts),function(i)v$parts[[i]][[key]]-z$parts[[i]][[key]],numeric(1))
     u<-vapply(seq_along(v$parts),function(i)v$parts[[i]][[var]]+z$parts[[i]][[var]],numeric(1))
     rubin(q,u,trans)
    }
    out[[j]]$interaction<-list(reference=z$label,ratio=contrast("logrr","var_logrr",exp),difference=contrast("rd","var_rd",identity))
   }
  }
  for(v in out){v$parts<-NULL;rows[[length(rows)+1]]<-v}
 }
 # Drug-defined strata have a common paracetamol comparator. Do not use
 # the disjoint-stratum variance above for shared controls or mixed index drugs.
 days<-suppressWarnings(as.numeric(x$nsaid_days))
 for(pair in list(list("COX-2",x$cox2,c("yes","no")),list("Đường dùng",x$nsaid_route,c("oral","injection")),
                 list("Số ngày kê",as.character(cut(days,c(0,7,14,Inf),labels=c("≤7","8–14",">14"))),c("≤7","8–14",">14")))){
  for(h in pair[[3]]){
   ix<-which(x$A==0|(x$A==1&pair[[2]]==h))
   if(!any(x$A[ix]==1))next
   v<-stratum_effect(ix,x,completed,spec,cfg,added,paste(pair[[1]],h))
   v$parts<-NULL;rows[[length(rows)+1]]<-v
  }
 }
 rows
}

# A control may be sampled more than once. Preserve appearance and person denominators.
riskset_description<-function(z){
 out<-list()
 for(def in c("B1","B2","B3")){
  x<-z[z$definition==def,,drop=FALSE]
  if(!nrow(x))next
  ca<-x[x$case==1,,drop=FALSE];co<-x[x$case==0,,drop=FALSE]
  quart<-function(v)if(all(is.na(v)))NULL else as.numeric(quantile(v,c(.25,.5,.75),na.rm=TRUE))
  arm<-function(y)list(n=nrow(y),people=length(unique(y$patient_id)),age=quart(y$age),egfr=quart(y$egfr),
     egfr_missing=sum(is.na(y$egfr)),current_both=sum(y$background=="both"&y$exposure=="current"),
     visits=quart(y$visits365),tests=quart(y$scr365))
  out[[length(out)+1]]<-list(definition=def,cases=arm(ca),controls=arm(co),
   repeated=sum(table(co$patient_id)>1),future_cases=length(unique(co$patient_id[!is.na(co$first_event)&co$first_event>co$index_date])))
 }
 out
}
