// Match the Web Dockerfile's runner layout inside the generated standalone build.
const { cpSync } = require('node:fs');
const { resolve, join } = require('node:path');
const web = resolve('apps/web');
const runner = join(web, '.next/standalone/apps/web');
cpSync(join(web, 'public'), join(runner, 'public'), { recursive: true });
cpSync(join(web, '.next/static'), join(runner, '.next/static'), { recursive: true });
process.env.PORT = '3012';
process.env.HOSTNAME = '127.0.0.1';
require(join(runner, 'server.js'));
