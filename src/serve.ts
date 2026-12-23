import { start } from './server.js';

const app = await start(4173);
console.log('课程看板 · ' + app.url + '   Ctrl+C 停止');
process.once('SIGINT', () => void app.close());
