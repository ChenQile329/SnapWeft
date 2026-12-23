import {createServer} from 'node:http';
import {once} from 'node:events';
import {randomBytes,createHash} from 'node:crypto';
import {readFileSync,realpathSync,statSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join,relative,isAbsolute} from 'node:path';
import {homedir} from 'node:os';
import {Recorder,message,type Config} from './capture.js';
import {History} from './history.js';

export async function lens(input:Config,dataDir?:string){
  const url=new URL(input.url);
  if(!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)
    ||url.username||url.password||url.search||url.hash)throw Error('仅支持本机无参数的网页地址');
  const root=realpathSync(input.root);
  if(!statSync(root).isDirectory()) throw Error('请选择项目文件夹');
  const config={...input,root,url:url.href};
  const hash=(text:string)=>createHash('sha256').update(text).digest('hex');
  const home=process.env.LOCALAPPDATA||homedir();
  const key=hash(root).slice(0,20);
  const legacy=join(home,'VibeLens','projects');
  const preferred=join(home,'SnapWeft','projects');
  const existing=existsSync(join(legacy,key,'index.sqlite'))&&!existsSync(join(preferred,key,'index.sqlite'));
  const base=resolve(dataDir||(existing?legacy:preferred));
  const rel=relative(root,base);
  if(!isAbsolute(rel)&&!rel.startsWith('..'))throw Error('数据目录必须在项目外');
  const dir=join(base,key);
  mkdirSync(dir,{recursive:true});
  const db=join(dir,'index.sqlite');
  const rec=new Recorder(config,new History(db,hash(JSON.stringify([url.href,input.mask,'1280x720']))));
  const html=readFileSync(new URL('../../web/index.html',import.meta.url));
  const token=randomBytes(24).toString('hex');
  let host='',busy=false;
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src blob:; frame-ancestors 'none'");
    if(req.headers.host!==host)return void res.writeHead(403).end();
    if(req.url==='/'&&req.method==='GET')return void res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);
    if(req.headers.authorization!=='Bearer '+token||req.method!=='POST'||req.headers.origin!=='http://'+host)
      return void res.writeHead(403).end();
    const path=new URL(req.url!,'http://'+host);
    const action=path.pathname.slice(1);
    const id=Number(path.searchParams.get('id'));
    function json(value:unknown,code=200){res.writeHead(code,{'Content-Type':'application/json'}).end(JSON.stringify(value));}
    if(action==='state')return json({...config,db,status:rec.status,active:rec.active,authorized:rec.authorized,
      serial:rec.serial,preview:!!rec.preview,lastChange:rec.lastChange});
    if(action==='list')return json(rec.history.list(id||Number.MAX_SAFE_INTEGER));
    if(['preview','thumb','image'].includes(action)){
      const data=action==='preview'?rec.preview:rec.history.read(id,action==='thumb');
      if(!data)return json('快照不可用',404);
      return void res.writeHead(200,{'Content-Type':'image/png'}).end(data);
    }
    if(busy)return json('操作进行中',409);
    busy=true;
    try{
      switch(action){
        case 'inspect': await rec.inspect();break;
        case 'begin': await rec.begin();break;
        case 'pause':rec.pause();break;
        case 'resume':rec.resume();break;
        case 'capture':rec.queue('手动');break;
        default:return json('未知操作',404);
      }
      json(true);
    }catch(e){json(message(e),400);}
    finally{busy=false;}
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const addr=server.address();
  if(!addr||typeof addr==='string')throw Error('本地服务启动失败');
  host='127.0.0.1:'+addr.port;
  return {link:'http://'+host+'/#'+token,db,async close(){
    server.closeAllConnections();
    await new Promise<void>(done=>server.close(()=>done()));
    await rec.close();
  }};
}
