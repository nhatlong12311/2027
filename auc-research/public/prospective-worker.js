import {prospectiveAnalysis} from './prospective.js';
self.onmessage=({data})=>{
 try{self.postMessage({analysis:prospectiveAnalysis(data.records,data.settings,data.demo)});}
 catch(error){self.postMessage({error:error.message});}
};
