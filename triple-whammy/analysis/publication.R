# Aggregate-only reporting for the locked comparisons. No patient or visit IDs.
weighted_quartiles <- function(x,w) {
 if(!length(x)||length(w)!=length(x)||any(!is.finite(x))||any(!is.finite(w)|w<=0))stop("Invalid weighted sample")
 o<-order(x);cw<-cumsum(w[o])/sum(w)
 vapply(c(.25,.5,.75),function(p)x[o[which(cw>=p)[1]]],numeric(1))
}
baseline_report <- function(completed,fits,source=NULL){
 stopifnot(length(completed)>0,length(completed)==length(fits))
 fields<-c(SAP_CONT,SAP_CAT,SAP_BIN,SAP_AUX,"age75","egfr60")
 if(!is.null(source)&&all(c("scr_base","scr_base_win")%in%names(source))){
  fields<-c(fields,"scr_base","base90","egfr_group")
  completed<-lapply(completed,function(d){
   d$scr_base<-source$scr_base;d$base90<-as.integer(source$scr_base_win=="−90 đến −8")
   d$egfr_group<-cut(d$egfr,c(15,30,45,60,Inf),right=FALSE,labels=c("15–29","30–44","45–59","≥60"));d
  })
 }
 rows<-list()
 for(key in fields){
  catvar<-key%in%c(SAP_CAT,"egfr_group")
  variation<-if(catvar)sort(unique(as.character(completed[[1]][[key]])))else ""
  for(lev in variation){
   byMI<-Map(function(x,f){
    stopifnot(all(x$A==f$A))
    z<-if(key=="age75")as.numeric(x$age>=75)else if(key=="egfr60")as.numeric(x$egfr<60)else x[[key]]
    if(catvar)z<-as.numeric(as.character(z)==lev)
    one<-function(arm,weighted){
     i<-x$A==arm;v<-z[i];w<-if(weighted)f$w[i]else rep(1,sum(i))
     if(key%in%c(SAP_CONT,SAP_AUX,"scr_base")){
      if(weighted)weighted_quartiles(v,w)else as.numeric(quantile(v,c(.25,.5,.75)))
     }else weighted.mean(v,w)
    }
    list(raw1=one(1,FALSE),raw0=one(0,FALSE),ow1=one(1,TRUE),ow0=one(0,TRUE),
         smd=unname(balance_one(z,x$A,rep(1,nrow(x)))["smd"]))
   },completed,fits)
   pooled<-lapply(names(byMI[[1]]),function(k)Reduce("+",lapply(byMI,"[[",k))/length(byMI))
   names(pooled)<-names(byMI[[1]])
   rows[[length(rows)+1]]<-c(list(variable=key,level=lev,n1=sum(fits[[1]]$A),n0=sum(1-fits[[1]]$A)),pooled)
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
  last<-ifelse(is.na(z$event_day),30,z$event_day)
  cens<-!is.na(z$cens_day)&z$cens_day<=last
  # Person-days at risk. For a same-day crossover, pp_days removes the whole day.
  daypp<-ifelse(cens,z$cens_day-1,last)
  reached<-z$no_visit180
  c(nrow(z),sum(last),sum(z$aki==1),sum(z$aki==0),sum(z$death_inhosp30==1),sum(z$tested==0),
    sum(daypp),sum(cens),if(any(cens))median(z$cens_day[cens])else NA_real_,sum(!cens&z$aki==1),sum(!cens&z$aki==0),
    if(any(!is.na(reached)))sum(reached,na.rm=TRUE)else NA_real_,sum(!is.na(reached)))
 }
 data.frame(label=c("Đầu kỳ","Khởi đầu · người-ngày","Khởi đầu · AKI","Khởi đầu · đến hết ngày 30, không AKI","Tử vong ghi nhận","Không xét nghiệm creatinine",
 "Phác đồ · người-ngày","Phác đồ · kiểm duyệt khi đổi thuốc","Phác đồ · ngày kiểm duyệt trung vị","Phác đồ · AKI trước kiểm duyệt","Phác đồ · hết ngày 30 không AKI",
 "Không có lượt khám ngày 31–180","Đủ dữ liệu đối chiếu ngày 31–180"),systemic=get(1),control=get(0))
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
  arm<-function(y){
   desc<-list(n=nrow(y),people=length(unique(y$patient_id)),age=quart(y$age),egfr=quart(y$egfr),
     egfr_missing=sum(is.na(y$egfr)),current_both=sum(y$background=="both"&y$exposure=="current"),
     visits=quart(y$visits365),tests=quart(y$scr365),female=if(all(y$sex%in%c("female","male")))sum(y$sex=="female")else NULL,
     followup=quart(as.numeric(y$index_date-y$entry_date)),entry_year=quart(as.numeric(format(y$entry_date,"%Y"))))
   for(k in intersect(names(y),c(SAP_BIN,"paracetamol","creat30")))if(all(y[[k]]%in%0:1))desc[[k]]<-sum(y[[k]])
   desc
  }
  out[[length(out)+1]]<-list(definition=def,cases=arm(ca),controls=arm(co),
   repeated=sum(table(co$patient_id)>1),future_cases=length(unique(co$patient_id[!is.na(co$first_event)&co$first_event>co$index_date])))
 }
 out
}

test_curve<-function(x,fits){
 if(any(!is.na(x$first_test_day)&!x$first_test_day%in%1:30)||any(x$tested!=as.integer(!is.na(x$first_test_day))))stop("Check first test day against tested30")
 z<-x;z$event_day<-x$first_test_day;z$aki<-x$tested
 a<-Reduce("+",lapply(fits,function(f)ow_curve(z,f)))/length(fits)
 data.frame(day=0:30,a)
}
clinic_tests<-function(x,fits){
 clinics<-as.character(x$clinic)
 lapply(unique(clinics),function(k){
  idx<-if(is.na(k))is.na(clinics)else !is.na(clinics)&clinics==k
  one<-function(a){
   i<-idx&x$A==a
   list(n=sum(i),tests=sum(x$tested[i]),ow=if(any(i))mean(vapply(fits,function(f)weighted.mean(x$tested[i],f$w[i]),numeric(1)))else NULL)
  }
  list(clinic=if(is.na(k))"Thiếu"else k,systemic=one(1),control=one(0))
 })
}

# Redo eligibility first, then PS, imputation and both balance rounds independently.
safe_effect<-function(expr)tryCatch(expr,error=function(e)list(status="review_model"))
refit_population<-function(packet,key,cfg){
 if(!identical(packet$status,"ready"))return(list(status=packet$status,unresolved=packet$unresolved))
 x<-packet$rows
 if(!is.data.frame(x)||!nrow(x)||!setequal(unique(x$arm),c("systemic","paracetamol")))return(list(status="missing_arms"))
 if(key!="episodes"&&anyDuplicated(x$patient_id))stop("Repeated patient in single-episode cohort")
 x$A<-as.integer(x$arm=="systemic")
 absent<-switch(key,ace_only="diuretic_class",diuretic_only="ace_arb",ccb_only=c("diuretic_class","ace_arb"),character())
 if(any(vapply(absent,function(k)!all(x[[k]]=="not_applicable"),logical(1))))stop("Invalid structural level")
 if(key=="episodes"&&anyDuplicated(x$patient_id)&&anyNA(x[c(SAP_PS,SAP_AUX)]))return(list(status="needs_cluster_imputation_plan"))
 if(key%in%c("ace_only","diuretic_only","ccb_only")&&min(sum(x$A*x$aki),sum((1-x$A)*x$aki))<10)
  return(list(status="descriptive_only",n1=sum(x$A),n0=sum(1-x$A),events1=sum(x$A*x$aki),events0=sum((1-x$A)*x$aki)))
 safe_effect({
  spec<-sap_spec(x,cfg,absent)
  completed<-sap_impute(spec$data,spec$m,cfg$maxit,as.integer(cfg$seed))
  model<-sap_balance_fit(completed,spec,cfg)
  cluster<-if(key=="episodes")x$patient_id else NULL
  est<-pool_effect(lapply(model$fits,effect_ow,y=x$aki,cluster=cluster))
  c(est,list(status=if(length(model$residual))"residual_imbalance"else "computed_review_required",people=length(unique(x$patient_id)),imputations=length(completed)))
 })
}
independent_contrast<-function(x,reference){
 contrast<-function(k,logscale){
  a<-x[[k]];b<-reference[[k]];v<-unlist(list(a$estimate,b$estimate,a$variance,b$variance))
  if(length(v)!=4||any(!is.finite(v))||any(v[3:4]<0)||(logscale&&min(v[1:2])<=0))return(NULL)
  y<-if(logscale)log(v[1])-log(v[2])else v[1]-v[2]
  rubin(y,sum(v[3:4]),if(logscale)exp else identity)
 }
 list(ratio=contrast("rr",TRUE),difference=contrast("rd",FALSE))
}
screen_summary<-function(s){
 if(!is.data.frame(s$included)||!is.data.frame(s$excluded))return(NULL)
 rows<-list();a<-s$included;b<-s$excluded
 for(k in names(a)){
  categorical<-k%in%c("insurance","specialty","arm","diuretic_class")
  continuous<-k%in%c("age","visits365")
  levs<-if(categorical)sort(unique(na.omit(c(as.character(a[[k]]),as.character(b[[k]])))))else ""
  for(lev in levs){
   num<-function(x){z<-x[[k]][!is.na(x[[k]])];if(categorical)as.numeric(z==lev)else as.numeric(z)}
   u<-num(a);v<-num(b)
   describe<-function(z)list(n=length(z),count=sum(z),mean=if(length(z))mean(z)else NULL,quartiles=if(continuous&&length(z))as.numeric(quantile(z,c(.25,.5,.75)))else NULL)
   den<-if(min(length(u),length(v))>1)sqrt((var(u)+var(v))/2)else NA_real_
   rows[[length(rows)+1]]<-list(variable=k,level=lev,continuous=continuous,kept=describe(u),excluded=describe(v),smd=if(is.finite(den)&&den>0)(mean(u)-mean(v))/den else NULL)
  }
 }
 list(n1=nrow(a),n0=nrow(b),rows=rows)
}

missing_summary<-function(x,k,flag){
 if(length(flag)!=nrow(x))return(NULL)
 list(variable=k,n1=sum(x$A),n0=sum(1-x$A),miss1=sum(flag&x$A==1),miss0=sum(flag&x$A==0))
}
test_stats<-function(x){
 one<-function(a){
  z<-x[x$A==a&x$tested==1,,drop=FALSE]
  q<-function(v)if(length(v))as.numeric(quantile(v,c(.25,.5,.75)))else NULL
  list(n=sum(x$A==a),tested=nrow(z),day=q(z$first_test_day),count=q(z$n_creat_fu),
       where=if(nrow(z)&&!is.null(z$first_test_setting))vapply(c("outpatient","emergency","inpatient"),function(k)mean(z$first_test_setting==k),numeric(1),USE.NAMES=FALSE)else NULL)
 }
 list(systemic=one(1),control=one(0))
}
index_drugs<-function(x){
 if(!"nsaid_ingredient"%in%names(x))return(list())
 z<-x[x$A==1,,drop=FALSE];n<-nrow(z)
 g<-function(v)lapply(sort(unique(v)),function(k)list(label=k,n=n,count=sum(v==k)))
 days<-suppressWarnings(as.numeric(z$nsaid_days))
 c(g(paste("Hoạt chất",z$nsaid_ingredient)),g(paste("COX-2",z$cox2)),g(paste("Đường",z$nsaid_route)),
 g(ifelse(is.na(days),"Số ngày kê chưa rõ",paste("Số ngày kê",cut(days,c(0,7,14,Inf),labels=c("≤7","8–14",">14"))))))
}
confidence_bands<-function(fu,curves,threshold,x,fits){
 band<-function(idx,pr){
  apply(curves[,idx,drop=FALSE],2,function(y)if(mean(is.finite(y))>=threshold)unname(quantile(y[is.finite(y)],pr))else NA_real_)
 }
 for(a in 0:1){
  name<-if(a==1)"systemic"else "control"
  for(k in c("low","high")){
   p<-if(k=="low").025 else .975
   field<-paste0(name,"_",k)
   fu$curve[[field]]<-band((1:31)+a*31,p)
   if(!is.null(fu$per_protocol$curve))fu$per_protocol$curve[[field]]<-c(0,band((63:92)+a*30,p))
  }
  ix<-x$A==a
  fu$curve[[paste0(name,"_risk")]]<-vapply(0:30,function(day){
   risk<-ix&(is.na(x$event_day)|x$event_day>=day)
   mean(vapply(fits,function(f)sum(f$w[risk])/sum(f$w[ix])*sum(ix),numeric(1)))
  },numeric(1))
 }
 fu
}
