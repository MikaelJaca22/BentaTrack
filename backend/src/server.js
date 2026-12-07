import app from './app.js';
import env from './config/env.js';
import { migrate } from './db/migrate.js';

// Run migrations automatically on boot (tables only, no seed rows).
migrate();

const server = app.listen(env.port, () => {
  // eslint-disable-next-line no-console
  console.log(
    `BentaTrack API listening on http://localhost:${env.port} (DB: ${env.dbPath})`
  );
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    // eslint-disable-next-line no-console
    console.error(
      `\nPort ${env.port} is already in use — another backend instance is probably already running.\n` +
        'Stop that instance (Ctrl+C in its terminal), or set a different PORT in backend/.env.\n' +
        (process.platform === 'win32'
          ? `On Windows, find the process with:  netstat -ano | findstr :${env.port}   then stop it with:  taskkill /PID <pid> /F`
          : `On macOS/Linux, find the process with:  lsof -i :${env.port}   then stop it with:  kill <pid>`)
    );
  } else {
    // eslint-disable-next-line no-console
    console.error('Failed to start server:', err);
  }
  process.exit(1);
});
