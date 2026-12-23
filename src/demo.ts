import {createServer} from 'node:http';
import {createInterface} from 'node:readline';
import {resolve,join} from 'node:path';
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {once} from 'node:events';
import {board,states} from '../examples/board/index.js';
import {lens} from './lens.js';

const root=resolve('artifacts','demo','board');
mkdirSync(root,{recursive:true});
const file=join(root,'index.html');
const style=readFileSync('examples/board/style.css','utf8');
function setStage(index:number){
  const stage=states[index];
  writeFileSync(file,board(stage).replace('<link rel="stylesheet" href="/style.css">','<style>'+style+'</style>'));
  console.log('样例已保存 · '+stage);
}
if(!existsSync(file))setStage(0);
const site=createServer((req,res)=>{
  if(req.url!=='/')return void res.writeHead(404).end();
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(readFileSync(file));
});
site.listen(4174,'127.0.0.1');
await once(site,'listening');
const app=await lens({root,url:'http://127.0.0.1:4174/',mask:'header b'},resolve('artifacts','demo','data'));
console.log('打开完整链接，点击预览并确认记录：\n'+app.link+
  '\n在此输入数字并回车，等快照出现后再切换。\n1 空白   2 列表   3 遮挡   4 修复   5 深色   q 退出');
const rl=createInterface({input:process.stdin,output:process.stdout});
rl.on('line',line=>{
  if(line.trim()==='q')rl.close();
  else if(/^[1-5]$/.test(line.trim()))setStage(Number(line)-1);
});
rl.on('close',async()=>{await app.close();site.close();});
