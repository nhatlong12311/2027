import {analyzeStop} from './stop-analysis.js';
self.onmessage=({data})=>{
 try{self.postMessage({analysis:analyzeStop(data)});}
 catch(error){self.postMessage({error:error.message});}
};
