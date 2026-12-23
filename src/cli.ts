import {parseArgs} from 'node:util';
import {lens} from './lens.js';
const {values}=parseArgs({options:{root:{type:'string'},url:{type:'string'},mask:{type:'string'}}});
if(!values.root||!values.url){
  console.log('npm run lens -- --root "项目目录" --url http://localhost:5173/ [--mask ".private"]');
  process.exitCode=1;
}else{
  const app=await lens({root:values.root,url:values.url,mask:values.mask||''});
  console.log('VibeLens · 用浏览器打开以下私有链接，确认后才会开始采集。关闭标签页不会停止。Ctrl+C 退出。\n'+app.link);
  process.once('SIGINT',()=>void app.close());
}
