import {mkdir,copyFile,lstat} from 'node:fs/promises';import {resolve,join} from 'node:path';import {fileURLToPath} from 'node:url';const src=fileURLToPath(new URL('./public/',import.meta.url)),out=resolve(process.argv[2]||'../auc-research/dist/pages/ngoai-tru');await mkdir(out,{recursive:true});for(const name of ['index.html','app.mjs','forms.html','forms.mjs','review.mjs','schema.mjs','engine.mjs','form-a.mjs','output-catalog.mjs','report.mjs','style.css']){const p=join(src,name);if(!(await lstat(p)).isFile())throw Error('Not a regular asset');await copyFile(p,join(out,name));}console.log('Triple Whammy synthetic preview: '+out);
import {buildLocal,buildKit} from './local/build.mjs';
await buildLocal(join(out,'nhap-lieu'));
await buildKit(join(out,'nhap-lieu'));
