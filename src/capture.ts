import {chromium, type Browser} from 'playwright';
import {watch, type FSWatcher} from 'chokidar';
import {relative,sep} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {History,different} from './history.js';

export type Config={root:string,url:string,mask:string};
type Reason='首帧'|'手动'|'自动'|'恢复';
export class Recorder {
  browser?:Browser;
  watcher?:FSWatcher;
  preview?:Buffer;
  active=false;
  authorized=false;
  status='等待预览';
  revision=0;
  serial=0;
  private timer?:NodeJS.Timeout;
  private task?:Promise<void>;
  private pending?:Reason;
  lastChange=0;
  constructor(readonly config:Config,readonly history:History){}

  private async sample(){
    if(!this.browser?.isConnected())
      this.browser=await chromium.launch({channel:process.env.SNAPWEFT_BROWSER || process.env.VIBELENS_BROWSER||'chrome'});
    const context=await this.browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,
      serviceWorkers:'block',acceptDownloads:false,locale:'zh-CN',timezoneId:'Asia/Shanghai',reducedMotion:'reduce'});
    try{
      const page=await context.newPage();
      const {url,mask}=this.config;
      const origin=new URL(url).origin;
      await context.route('**/*',route=>{
        const req=route.request();
        const ok=new URL(req.url()).origin===origin && (!req.isNavigationRequest() || req.url()===url);
        return ok?route.continue():route.abort();
      });
      await context.routeWebSocket('**/*',socket=>socket.close());
      page.setDefaultTimeout(6000);
      const response=await page.goto(url,{waitUntil:'domcontentloaded'});
      if(!response?.ok()) throw Error('页面不可用，请检查开发服务和地址');
      await page.waitForTimeout(400);
      const masks=mask?[page.locator('css='+mask)]:[];
      async function guard(){
        if(page.url()!==url) throw Error('页面地址已变化，重新检查后再预览');
        for(const locator of masks){
          const box=await locator.first().boundingBox({timeout:1200}).catch(()=>null);
          if(!box || await locator.count()!==1 || box.width<=0 || box.height<=0 ||
             box.x>=1280 || box.y>=720 || box.x+box.width<=0 || box.y+box.height<=0)
            throw Error('必需遮罩未唯一命中可见区域，已停止保存');
        }
      }
      async function shot(){
        await guard();
        const image=await page.screenshot({animations:'disabled',caret:'hide',mask:masks,maskColor:'#172232'});
        await guard();
        if(mask){
          const box=await masks[0].boundingBox();
          if(!box) throw Error('遮罩失效');
          const {PNG}=await import('pngjs');
          const {data}=PNG.sync.read(image);
          for(let y=Math.max(0,Math.ceil(box.y));y<Math.min(720,Math.floor(box.y+box.height));y++)
            for(let x=Math.max(0,Math.ceil(box.x));x<Math.min(1280,Math.floor(box.x+box.width));x++){
              const i=(y*1280+x)*4;
              if(data[i]!==23||data[i+1]!==34||data[i+2]!==50) throw Error('遮罩像素校验失败');
            }
        }
        return image;
      }
      let a=await shot();
      for(let i=0;i<3;i++){
        await delay(350);
        const b=await shot();
        if(!different(a,b,true)) return b;
        a=b;
      }
      throw Error('画面未稳定，请检查动画或加载状态');
    } finally {await context.close();}
  }

  async inspect(){
    if(this.active||this.task) throw Error('请等待采集结束');
    this.preview=undefined;
    this.status='正在预览';
    try{
      this.preview=await this.sample();
      this.status='仅内存预览，等待确认';
    }catch(e){this.status='预览失败';throw e;}
  }
  async begin(){
    if(!this.preview||this.active||this.task) throw Error('请先预览');
    const root=this.config.root;
    const watcher=this.watcher=watch(root,{ignoreInitial:true,followSymlinks:false,
      ignored:path=>relative(root,path).split(sep).some(p=>p.startsWith('.')||
        ['node_modules','dist','build','coverage','artifacts','vendor','target'].includes(p))});
    try{
      await new Promise<void>((ok,fail)=>watcher.once('ready',ok).once('error',fail));
      watcher.on('error',()=>{this.pause();this.status='监听异常，请重启';});
      watcher.on('all',(_,path)=>{
        if(!this.active||! /\.(?:[cm]?[jt]sx?|css|scss|less|html?|vue|svelte|svg|png|jpe?g|webp|mdx?|json)$/i.test(path))return;
        this.revision++;
        this.status='检测到保存，等待页面稳定';
        this.lastChange=Date.now();
        clearTimeout(this.timer);
        this.timer=setTimeout(()=>this.queue('自动'),1200);
      });
      this.history.save(this.preview,'首帧');
      this.preview=undefined;
      this.active=this.authorized=true;
      this.serial++;
      this.status='首帧已保存';
    }catch(e){await watcher.close();throw e;}
  }
  pause(){
    this.active=false;
    this.revision++;
    this.pending=undefined;
    clearTimeout(this.timer);
    this.status='已暂停';
  }
  resume(){
    if(!this.authorized||this.active)throw Error('请先确认连接');
    this.active=true;
    this.queue('恢复');
  }
  queue(reason:Reason){
    if(!this.active)return;
    if(this.task){this.pending=reason;return;}
    const rev=this.revision;
    this.status='采集中';
    this.task=(async()=>{
      try{
        const prev=this.history.latest();
        let image=await this.sample();
        if(this.revision!==rev)return;
        if(reason==='自动'&&prev&&!different(prev,image)){
          await delay(1500);
          if(this.revision!==rev)return;
          image=await this.sample();
          if(this.revision!==rev)return;
          if(!different(prev,image)){this.status='画面相同，已跳过';return;}
        }
        this.history.save(image,reason);
        this.serial++;
        this.status=reason+'快照已保存';
      }catch(e){
        if(this.revision===rev){
          this.pause();
          this.status='已暂停 · '+message(e);
        }
      }
    })().finally(()=>{
      this.task=undefined;
      const next=this.pending;
      this.pending=undefined;
      if(next)this.queue(next);
    });
  }
  async close(){
    this.pause();
    await this.watcher?.close();
    await this.task;
    await this.browser?.close();
    this.history.db.close();
  }
}
export function message(e:unknown){
  const s=e instanceof Error?e.message:'';
  return /^[\u4e00-\u9fff]/.test(s)?s:'请检查 Chrome、开发服务器、遮罩与数据库权限';
}
