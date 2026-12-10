# AUC research application contract v1.1.0

Independent module for the attached ICU AUC protocol. Existing root study is preserved.
ES modules, no browser/CDN dependencies. All display prose Vietnamese. Research only.

## Record

`{id, schemaVersion:1, updatedAt?, revision?, status:'draft'|'reviewed', patient:{age,sex:'male'|'female'|'',weightKg,heightCm,weightSource,icuAdmission, infection,mrsa:'yes'|'no'|'unknown'|'',mic,ventilation,vasopressors,nephrotoxins:[]}, eligibility:{adultIcu,intermittent,priorVancomycin7d,dialysis,crrt,ecmo,plasmaExchange,pregnant,majorBurn,majorAmputation,doseChangedBeforeTdm,missedOrDelayed}, regimen:{maintenanceDoseMg,intervalH,loadingDocumented,historyComplete,historyCompleteThrough}, doses:[{sequence,amountMg,start,end,timeSource:'actual'|'estimated',note}], creatinines:[{time,value,unit:'mg/dL'|'umol/L'}], tdm:{doseSequence,peakTime,peakMgL,troughTime,troughMgL,nextDoseStart,assay,lloq,uloq,hospitalAuc,bayesianAuc,bayesianSoftware,bayesianVersion,bayesianModel}, notes, reviewedBy,reviewedAt}`

Yes/no flags use `'yes'|'no'|'unknown'|''`, including historyComplete, loadingDocumented. Numeric blanks are `''` or null, NEVER coerce to 0. Dates from local inputs are interpreted at Asia/Ho_Chi_Minh (UTC+07:00), not device timezone. id pattern `AUC-[A-Za-z0-9-]{1,32}`. No patient names or hospital record identifiers. Drafts may be incomplete. Exactly one first-TDM pair per record (patient-level analyses). Screening records without complete pair remain in denominator of screening flow.

## Settings

`{title,site:'Bệnh viện Đa khoa Đồng Nai',year:2027,principalInvestigator:'',studyStart:'',studyEnd:'',ethicsNumber:'',ethicsDate:'',targetN:97,bootstrapReplicates:2000,seed:2027,lockedAt:'',protocolVersion:'1.0',analysisVersion:'1.1.0',sourcesVerified:false,models:['rodvold','llopis','goti'],notes:''}`. UI freezes method settings after lock; edits require explicit new protocol version and record reason. Settings metadata may remain incomplete; report checklist shows pending items. Models use standardized CG actual weight main analysis, adapted research equations. Original-rule sensitivity needs verified sources and height; never falsely call Bayesian.

## Engine interface (engine.js)

Export `DEFAULT_SETTINGS`, `createEmptyRecord(id)`, `derivePatient(record,settings)`, `analyzeStudy(records,settings,options)`, `createDemoRecords()`, `parseTime(value)`. Demo records MUST have `isDemo:true` and use id AUC-DEMO-xx. Engine excludes demo records from real analyses unless options.includeDemo=true. Analyze returns serializable object. Engine author to publish detailed result shape to frontend/report author promptly.

Minimum derived fields: `{id,eligibleMain,eligibleSensitivity,exclusionReasons:[],issues:[{severity,field,message}],missingFields:[],pk:{ke,halfLife,vd,cl,aucTdm,aucSs,auc024,auc2448,cmax,cmin,nearSteadyState},renal:{scrBaseline,crcl,crclGroup,stable,bmi,bsa},dosing:{dailyDoseMg,dailyDoseMgKg,firstDoseMgKg,timeToTdmH},predictions:{rodvold:{cl,auc,pe},llopis:{...},goti:{...}},categoryTdm,categorySs}`. Missing derived values null. Category strings `under`,`target`,`over`.

Study analysis: cohort status, flow, descriptive tables, AUC categories Wilson CI, model metrics with patient bootstrap CI and confidence method, comparisons, sensitivity/subgroups, missingness, regression status/reason/coefficients when estimable. Reference for model primary = aucSs; secondary = aucTdm. Hospital approximation must be labeled; concentration-derived estimates not gold standard.

## API (root implements server)

GET /api/state → `{records:[],settings:{},settingsRevision:0,storage:'cloud'|'local',audit:[]}`
PUT /api/records/:id body `{record,expectedRevision:0}` → `{record,revision}` (409 on mismatch). Record itself contains returned revision.
PUT /api/settings body `{settings,expectedRevision}` → `{settings,revision}`.
POST /api/import body `{records,mode:'merge'}` → `{imported,skipped}`; duplicates skipped, never overwrite without per-record revision. All-or-nothing validation. Max 1000 records.
GET /api/backup → downloadable `{schemaVersion:1,exportedAt,records,settings,audit}`. Frontend can use state to create export on error.
No automatic delete; use archived status or explicit archive control with revision.
Hosted uses Sites owner-private access + identity per request + D1 durable records. Local server listens loopback, JSON file runtime ignored by Git, exposes same API. Browser fallback explicitly reports local-only draft and never false success.

## Frontend scope

6 views: Overview (progress, quality, workflow); Records (search, filters, new case); Record form (patient, eligibility, regimen, all doses, creatinine times, peak/trough; inline derived summary); Results (real analysis, tables/charts); Comparison (model metrics/thresholds/LoA/scatter); Manuscript (generated report with export); Settings/help can be side view. Explicit demo workspace separate from real state, clear banner, exit restores real. Autosave drafts in browser but server save explicit verified revision, status honest. Import/export JSON and 3 related CSV templates. Report API from reports.js owned root: `renderManuscript(analysis,settings)` returns escaped HTML, `downloadReport(analysis,settings,records)`, `exportDataset(records,settings)`, `downloadTemplates()`. Additional exports may be agreed. Buttons work and no fabricated counts.

## Ownership

engine agent: public/engine.js, tests/engine.test.mjs, statistical docs as needed.
frontend agent: public/index.html, public/app.js, public/styles.css, optional public/icons.svg. Do not edit engine/reports/server.
root: reports.js, server, build/deploy, persistence tests, integration, documentation.


## Version 1.1.0 additions

- Record: `patient.microbiology`, `patient.micMethod`, `creatinines[].assay`, `renalFollowup:{creatinineAssay,treatmentEnd,observedThrough,complete}`, `quality:{collector,independentReviewer,independentReviewedAt,discrepancyDetected,discrepancyFields,discrepancyResolution,resolutionCompleted}`. Old records remain readable; no missing confirmation is inferred.
- Settings: hospital protocol metadata and lab defaults, verified screening denominators/source, reproducible `auditSelection` plus history, and `pilotRecordIds`, `pilotDeclaredAt`, `pilotSelectionReason`, `pilotPower`. Pilot choices are part of the method lock. Audit selection/screening counts are protected by the data lock.
- LoA confidence: `blandAltman.ciLow/ciHigh` are Carkeet exact parametric pair intervals, 95% confidence/95% content, calculated on log ratios and back-transformed once. `blandAltman.individual` provides supplemental individual-LoA intervals. Bootstrap is used for error metrics, not LoA. Subgroup/sensitivity models carry the same complete methods.
- Analysis: adds `earlyExposure`, `akiSummary`, `selectionComparison`, `screening`, `sampleSizePlanning`, `sourceRuleSensitivity`; unknown follow-up is not absence of AKI. Lu planning uses explicitly declared 10–20 pilot IDs and approximate BA confidence intervals; never substitutes for final Carkeet uncertainty.
- `analysis-worker.js` performs analysis in a Web Worker so the page stays responsive; stale snapshots cannot overwrite a newer analysis.
- `reports.js`: `buildDocx(analysis, settings, {rasterizeSvg})`, `exportDataset(records, settings, cachedAnalysis)`. Intentional demo exports require `settings.isDemo=true` and carry synthetic labels. Real exports reject demo caches. Cache reuse also requires identical derived records, normalized settings and actual bootstrap count. Complete report has six protocol chapters, result table families 4.1–4.11, all supporting tables, charts and bibliography with source access status.
- `public/pk-crosscheck.xlsx` is a blank independent formula workbook for one patient, up to 500 actual infusions. It does not auto-populate from the study database. Binary assets are decoded separately by the Worker build.

## Shared research extension (phase 1)

Optional `sharedResearch` extends schemaVersion 1 without changing old records. The AUC screening scope excludes only explicitly Bayesian-only episodes; flagged duplicate first episodes for one coded person are blocked from both main and sensitivity cohorts. `sharedResearch.patientCode` is a stable pseudonymous person key, not an episode identifier. AUC scientific calculations and Carkeet remain unchanged. Bayesian data collection and research exchange exports are not a model-fitting or clinical dosing engine. See docs/TICH-HOP-HAI-NGHIEN-CUU.md.
