// 首页和共用模块一起下载完才启动。浏览器恢复滚动位置时，页面已有完整高度。
import { home } from './home.mjs';
import { start } from './app.mjs?v=5';

start(home);
