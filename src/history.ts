import {DatabaseSync} from 'node:sqlite';
import {PNG} from 'pngjs';
import pixelmatch from 'pixelmatch';

export function different(a:Buffer,b:Buffer,stable=false) {
  if(a.equals(b)) return false;
  const x=PNG.sync.read(a), y=PNG.sync.read(b);
  // Small local changes matter even when the whole frame looks identical.
  const count=pixelmatch(x.data,y.data,undefined,x.width,x.height,{threshold:0.1});
  return count > (stable ? 1843 : 8);
}

function thumbnail(image:Buffer) {
  const src=PNG.sync.read(image);
  const dst=new PNG({width:240,height:135});
  for(let y=0;y<135;y++) for(let x=0;x<240;x++){
    const p=(Math.floor(y*720/135)*1280+Math.floor(x*1280/240))*4;
    src.data.copy(dst.data,(y*240+x)*4,p,p+4);
  }
  return PNG.sync.write(dst);
}

export class History {
  db:DatabaseSync;
  constructor(file:string,private profile:string){
    this.db=new DatabaseSync(file);
    this.db.exec(`PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS shots(
        id INTEGER PRIMARY KEY, profile TEXT NOT NULL, time INTEGER NOT NULL,
        reason TEXT NOT NULL, image BLOB NOT NULL, thumb BLOB NOT NULL);
      CREATE INDEX IF NOT EXISTS timeline ON shots(profile,id);`);
  }
  list(before:number){
    return this.db.prepare('SELECT id,time,reason FROM shots WHERE profile=? AND id<? ORDER BY id DESC LIMIT 40').all(this.profile,before);
  }
  read(id:number,small=false){
    const row=this.db.prepare('SELECT '+(small?'thumb':'image')+' AS data FROM shots WHERE profile=? AND id=?').get(this.profile,id);
    return row && Buffer.from(row.data as Uint8Array);
  }
  latest(){
    const row=this.list(Number.MAX_SAFE_INTEGER)[0];
    return row && this.read(Number(row.id));
  }
  save(image:Buffer,reason:string){
    if(Number(this.db.prepare('PRAGMA page_count').get()!.page_count)*Number(this.db.prepare('PRAGMA page_size').get()!.page_size)+image.length+200000>1024**3)
      throw Error('历史库已达到 1 GB，已暂停。请关闭工具并归档数据库。');
    this.db.prepare('INSERT INTO shots(profile,time,reason,image,thumb) VALUES(?,?,?,?,?)').run(this.profile,Date.now(),reason,image,thumbnail(image));
  }
}
