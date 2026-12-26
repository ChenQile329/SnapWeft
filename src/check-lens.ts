import {strict as assert} from 'node:assert';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {resolve,join} from 'node:path';
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {lens} from './lens.js';
import {board} from '../examples/board/index.js';
import {execFileSync} from 'node:child_process';

mkdirSync('artifacts',{recursive:true});
const dir=mkdtempSync(resolve('artifacts','时间线 验证-'));
const root=join(dir,'示例 项目');
mkdirSync(root);
const file=join(root,'index.html');
const css=readFileSync('examples/board/style.css','utf8');
function change(state:Parameters<typeof board>[0],mask=true){
  const page=board(state).replace('<link rel="stylesheet" href="/style.css">','<style>'+css+'</style>');
  writeFileSync(file,mask?page:page.replace('<header>','<header class="missing">'));
}
change('list');
const site=createServer((_,res)=>res.end(readFileSync(file)));
site.listen(0,'127.0.0.1');
await once(site,'listening');
const address=site.address();
assert(address&&typeof address==='object');
const config={root,url:'http://127.0.0.1:'+address.port+'/',mask:'header:not(.missing) b'};
const dbDir=join(dir,'storage');
let app=await lens(config,dbDir);
const browser=await chromium.launch({channel:'chrome'});
try{
  const p=await browser.newPage({viewport:{width:1440,height:900}});
  p.on('pageerror',e=>console.error(e));
  p.setDefaultTimeout(14000);
  const count=(n:number)=>p.waitForFunction(n=>document.querySelectorAll('#items button').length===n,n);
  const status=(s:string)=>p.locator('#status').filter({hasText:s}).waitFor();
  await p.goto(app.link);
  assert.equal((await p.request.post(new URL('/list',app.link).href)).status(),403);
  await p.click('#inspect');
  await p.waitForSelector('#begin');
  await count(0);
  await p.click('#begin');
  await count(1);
  for(let i=0;i<20;i++)change(i===19?'blocked':'empty');
  await count(2);
  change('blocked');
  await status('已跳过');
  await count(2);
  change('fixed');
  await count(3);
  await p.click('#capture');
  await count(4);
  await p.click('#pause');
  await p.waitForSelector('#resume');
  change('dark');
  await p.waitForTimeout(2200);
  await count(4);
  await p.click('#resume');
  await count(5);
  await p.waitForTimeout(400);
  await p.screenshot({path:join(dir,'timeline.png')});
  if(process.env.RENDER_PUBLIC_DEMO==='1'){
    // Publish only the synthetic timeline. Exclude local paths and storage details.
    await p.addStyleTag({content:'#target,footer{display:none!important}h1{margin-bottom:16px}'});
    for(const [frame,index] of [4,3,2,0,2].entries()){
      await p.locator('#items button').nth(index).click();
      await p.waitForSelector('#items button:nth-child('+(index+1)+').selected');
      await p.locator('#picture').evaluate(el=>(el as HTMLImageElement).decode());
      await p.screenshot({path:join(dir,'sample-'+frame+'.png')});
    }
    execFileSync('ffmpeg',['-nostdin','-loglevel','error','-n','-framerate','1/2',
      '-i',join(dir,'sample-%d.png'),'-filter_complex',
      'scale=1008:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer',
      '-loop','0',join(dir,'demo.gif')]);
    await p.locator('#latest').click();
    await p.waitForSelector('#items button:first-child.selected');
    await p.locator('#picture').evaluate(el=>(el as HTMLImageElement).decode());
  }
  const pixel=await p.locator('#picture').evaluate(async el=>{
    const img=el as HTMLImageElement;
    await img.decode();
    const ctx=document.createElement('canvas').getContext('2d')!;
    ctx.drawImage(img,-1198,-32);
    return [...ctx.getImageData(0,0,1,1).data];
  });
  assert.deepEqual(pixel,[23,34,50,255]);
  change('empty',false);
  await status('遮罩');
  await count(5);
  await p.goto('about:blank');
  await app.close();
  app=await lens(config,dbDir);
  await p.goto(app.link);
  await count(5);
  await p.locator('#items button').last().click();
  await p.locator('#title').filter({hasText:'首帧'}).waitFor();
  await p.click('#compare');
  const view=p.locator('#screen');
  await view.waitFor();
  const a=p.locator('#leftShot'), b=p.locator('#rightShot');
  const first=await b.inputValue(), second=await a.inputValue();
  assert.notEqual(first,second);
  await p.locator('#wipe').press('ArrowRight');
  assert.equal(await p.locator('#wipe').inputValue(),'51');
  await p.click('#swap');
  await view.waitFor();
  assert.equal(await a.inputValue(),first);
  assert.equal(await b.inputValue(),second);
  await p.click('[data-view=split]');
  assert.equal(await p.locator('#result').evaluate(el=>(el as HTMLCanvasElement).width),2572);
  await a.selectOption({index:3});
  await p.locator('#metric').filter({hasText:'请选择'}).waitFor();
  await b.selectOption({index:2});
  await view.waitFor();
  await p.click('[data-view=heat]');
  assert.match(await p.innerText('#metric'),/^变化 (?!0\.00%)/);
  await p.screenshot({path:join(dir,'diff.png')});
  await a.selectOption({index:1});
  await view.waitFor();
  assert.match(await p.innerText('#metric'),/^变化 0\.00%/);
  await p.keyboard.press('Escape');
  assert(!await p.locator('#comparison').isVisible());
  assert.match(await p.innerText('#title'),/首帧/);
  console.log('PASS',dir);
}finally{
  await browser.close();
  await app.close();
  site.close();
}
