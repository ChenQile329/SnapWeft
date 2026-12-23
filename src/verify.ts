import { strict as assert } from 'node:assert';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, writeFile, rename, copyFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { states } from '../examples/board/index.js';
import { start } from './server.js';

const run = promisify(execFile);
const size = {width:1280,height:720};

async function capture(dir: string) {
  const app = await start();
  try {
    const browser = await chromium.launch({
      channel: process.env.SNAPWEFT_BROWSER || process.env.VIBELENS_BROWSER || 'chrome', headless:true
    });
    try {
      const page = await browser.newPage({viewport:size, deviceScaleFactor:1, locale:'zh-CN'});
      page.setDefaultTimeout(5000);
      await page.route('**/*', route =>
        new URL(route.request().url()).origin === app.url ? route.continue() : route.abort());
      const checks = [];
      await page.goto(app.url);
      for (const state of states) {
        await page.locator('nav a[href="/' + state + '"]').click();
        await page.waitForSelector('body[data-state="' + state + '"]');
        await page.evaluate(() => document.fonts.ready.then(() => true));
        assert.equal(await page.locator('.course').count(), state === 'empty' ? 0 : 3);
        assert.equal(await page.locator('aside').count(), ['empty','list'].includes(state) ? 0 : 1);
        const button = page.locator('#create');
        const hit = await button.evaluate(el => {
          const r = el.getBoundingClientRect();
          const target = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return target === el ? 'button' : target?.closest('aside') ? 'aside' : 'other';
        });
        assert.equal(hit, state === 'blocked' ? 'aside' : 'button', state);
        const image = await page.screenshot({path:join(dir,state+'.png'), animations:'disabled'});
        assert.equal(image.readUInt32BE(16),size.width);
        assert.equal(image.readUInt32BE(20),size.height);
        if (state === 'fixed') {
          await button.click();
          assert(await page.locator('#hint').isVisible());
          await page.keyboard.press('Escape');
        }
        checks.push({state,hit,bytes:image.length});
        console.log(state,hit,image.length);
      }
      return {browser:browser.version(),checks};
    } finally { await browser.close(); }
  } finally { await app.close(); }
}

async function movie(cwd: string) {
  // Hold A for 2s, wipe to B for 2s, then hold B for 2s.
  const input = (name:string) => ['-loop','1','-framerate','30','-i',name];
  const tmp = 'comparison.partial.mp4';
  await run('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-n',
    ...input('blocked.png'),...input('fixed.png'),
    '-filter_complex','[0:v][1:v]xfade=transition=wipeleft:duration=2:offset=2,format=yuv420p[out]',
    '-map','[out]','-frames:v','180','-c:v','libx264','-threads','4',
    '-preset','veryfast','-crf','16','-movflags','+faststart',tmp],{cwd,timeout:90000});
  const probe = await run('ffprobe',['-v','error','-select_streams','v:0','-count_frames',
    '-show_entries','stream=width,height,codec_name,pix_fmt,r_frame_rate,nb_read_frames,duration',
    '-of','json',tmp],{cwd,timeout:30000});
  const video = JSON.parse(probe.stdout).streams[0];
  assert.equal(video.width,size.width);
  assert.equal(video.height,size.height);
  assert.equal(video.codec_name,'h264');
  assert.equal(video.pix_fmt,'yuv420p');
  assert.equal(video.r_frame_rate,'30/1');
  assert.equal(Number(video.nb_read_frames),180);
  assert(Math.abs(Number(video.duration)-6)<1/30);
  // Check decoded frames against the source images, catching swapped or frozen clips.
  const ssim:number[] = [];
  for (const [second,file] of [['1','blocked.png'],['5','fixed.png']]) {
    const {stderr} = await run('ffmpeg',['-hide_banner','-ss',second,'-i',tmp,'-i',file,
      '-filter_complex','[1:v]format=yuv420p[b];[0:v][b]ssim=shortest=1',
      '-frames:v','1','-f','null','-'],{cwd,timeout:15000});
    const score = Number(stderr.match(/All:([\d.]+)/)?.[1]);
    assert(score > 0.97, 'Frame mismatch: '+file+' SSIM='+score);
    ssim.push(score);
  }
  await rename(join(cwd,tmp),join(cwd,'comparison.mp4'));
  return {video,ssim};
}

async function main() {
  const root = resolve('artifacts','技术验证 样例');
  await mkdir(root,{recursive:true});
  const dir = await mkdtemp(join(root,'run-'));
  console.log(dir);
  const shots = await capture(dir);
  const media = await movie(dir);
  await copyFile(new URL('../../examples/compare.html',import.meta.url),join(dir,'index.html'));
  await writeFile(join(dir,'report.json'),JSON.stringify({...shots,...media},null,2));
  console.log('PASS',media);
}

main().catch(error => {
  console.error('验证失败，保留本次目录以便排查。请查阅 README。', error);
  process.exitCode = 1;
});
