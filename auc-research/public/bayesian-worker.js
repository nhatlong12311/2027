import {analyzeBayesian} from './bayesian-validation.js';
self.onmessage=e=>{try{self.postMessage({analysis:analyzeBayesian(e.data.records,{includeDemo:e.data.includeDemo,bootstrap:2000,lockedPlan:e.data.lockedPlan})});}catch(err){self.postMessage({error:String(err.message||err)});}};
