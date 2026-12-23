export const states = ['empty', 'list', 'blocked', 'fixed', 'dark'] as const;
type State = typeof states[number];
const labels = ['空白', '列表', '侧栏遮挡', '修复', '深色'];
const courses = [
  ['01', '交互设计基础', '交互原型与用户测试', '08 / 10', 80, '#ff956c'],
  ['02', '数据可视化', '从数据到叙事', '06 / 12', 50, '#a798ff'],
  ['03', '创意编程', '图形的运动与变化', '03 / 12', 25, '#49bdac']
] as const;

export function board(state: State) {
  const sidebar = state !== 'empty' && state !== 'list';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>拾课 · 课程看板</title><link rel="stylesheet" href="/style.css"></head>
  <body class="${state}" data-state="${state}">
  <header><strong><i></i>拾课</strong><span>我的学习空间</span>
  <div>秋季学期　/　第 12 周</div><b>林</b></header>
  <main><article>
  <section><small>MONDAY　 /　12.21</small><h1>下午好，小林</h1>
  今天还有 3 项学习计划，继续保持节奏。
  <svg viewBox="0 0 380 166" aria-hidden="true">
  <circle cx="282" cy="58" r="40" fill="#ffb076"/>
  <path d="M25 166Q140 -68 270 166" fill="#947fff"/>
  <path d="M123 166Q236 9 392 141V166" fill="#53cebb"/>
  ${Array.from({length:9},(_,i)=>`<path d="M${61+i*13} 174Q${155+i*13} 35 ${248+i*13} 174" stroke="white" fill="none" opacity=".66"/>`).join('')}
  </svg></section>
  <div class="toolbar"><h2>我的课程</h2><em>${state==='empty'?0:3}</em>
  <button id="create" popovertarget="hint">＋ 新建课程</button></div>
  <div popover id="hint">已点击新建课程 · 演示环境不保存数据</div>
  ${state === 'empty' ? '<p>暂无课程，点击「新建课程」开始</p>' :
    courses.map(([n,title,sub,count,percent,color])=>`
    <div class="course" style="--accent:${color}"><b>${n}</b>
    <div><strong>${title}</strong><small>${sub}</small></div>
    <div class="meter">${count} 课时<div><div style="width:${percent}%"></div></div></div>
    <strong>${percent}%</strong></div>`).join('')}
  </article>
  ${sidebar ? `<aside><h2>今日计划</h2><small>12 月 21 日　星期一</small>
    ${['绘制原型草图','整理图表案例','完成动画练习'].map((t,i)=>`
    <div class="task"><small>${14+i*2}:00</small>${t}</div>`).join('')}
    <footer>本周学习 <strong>8.5 h</strong>
    <div class="bars">${[40,70,55,86,60,38,50].map(h=>`<i style="height:${h}%"></i>`).join('')}</div></footer>
  </aside>` : ''}
  </main><nav>VibeLens　 /　合成样例
  ${states.map((id,i)=>`<a href="/${id}" aria-current="${state===id?'page':'false'}">${labels[i]}</a>`).join('')}
  </nav></body></html>`;
}
