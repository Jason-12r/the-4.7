const { spawn } = require('child_process');
const fs = require('fs');

const lt = spawn('npx', ['localtunnel', '--port', '8085'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  shell: true,
  detached: true
});

lt.stdout.on('data', (data) => {
  fs.appendFileSync('tunnel_url.txt', data);
});
lt.stderr.on('data', (data) => {
  fs.appendFileSync('tunnel_url.txt', data);
});

lt.unref();
