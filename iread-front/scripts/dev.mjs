// Levanta el servidor de medios y `ng serve` juntos (npm start / npm run dev).
import { spawn } from 'node:child_process';

const media = spawn(process.execPath, ['scripts/media-server.mjs'], { stdio: 'inherit' });
const app = spawn('npx', ['ng', 'serve', ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

const stop = () => {
  media.kill();
  app.kill();
  process.exit();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
app.on('exit', stop);
