const os = require('os');
const pty = require('node-pty');

const shell = os.platform() === 'win32' ? 'cmd.exe' : 'bash';
const dirToDeploy = 'D:/Google Download/thesecond/the-3.31-main/frontend/dist';
const domain = 'ai-marketing-assistant-' + Math.floor(Math.random() * 100000) + '.surge.sh';

const ptyProcess = pty.spawn(shell, [], {
  name: 'xterm-color',
  cols: 80,
  rows: 30,
  cwd: process.cwd(),
  env: process.env
});

ptyProcess.on('data', function(data) {
  process.stdout.write(data);
  if (data.includes('email:')) {
    ptyProcess.write('test_matrix_agent_' + Math.floor(Math.random() * 100000) + '@example.com\\r');
  }
  if (data.includes('password:')) {
    ptyProcess.write('MatrixAgent1234!\\r');
  }
});

ptyProcess.write('npx surge \\"' + dirToDeploy + '\\" ' + domain + '\\r');

setTimeout(() => {
  ptyProcess.write('exit\\r');
  process.exit(0);
}, 30000);
