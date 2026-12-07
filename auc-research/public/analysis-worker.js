import {analyzeStudy} from './engine.js';
self.onmessage=event=>{
 try{const {records,settings,options}=event.data;self.postMessage({analysis:analyzeStudy(records,settings,options)});}
 catch(error){self.postMessage({error:error.message||'Không hoàn tất tính toán.'});}
};
