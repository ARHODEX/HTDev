import { defineConfig, devices } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const mediaRoot = process.env.E2E_MEDIA_ROOT ?? mkdtempSync(path.join(tmpdir(), 'dxcode-e2e-media-'));
process.env.E2E_MEDIA_ROOT = mediaRoot;
process.env.VOD_CONTENT_KEY_SECRET = 'isolated-e2e-content-key-secret';
process.env.INTERNAL_PROXY_SECRET = 'isolated-browser-correlation-secret-32-plus';
const database = process.env.E2E_DATABASE_URL;
const redis = process.env.E2E_REDIS_URL;
if (!database || !redis) throw new Error('E2E_DATABASE_URL and E2E_REDIS_URL must name isolated local services.');
const url = new URL(database);
if (!['localhost','127.0.0.1'].includes(url.hostname) || !url.pathname.includes('_test')) throw new Error('Refusing a non-local or non-test E2E database');
const redisUrl = new URL(redis);
if (!['localhost','127.0.0.1'].includes(redisUrl.hostname) || ((!redisUrl.port || redisUrl.port === '6379') && !/^\/[1-9]\d*$/.test(redisUrl.pathname))) throw new Error('Use an isolated local Redis port or nonzero test database');
process.env.DATABASE_URL = database;
process.env.REDIS_URL = redis;
export default defineConfig({
  testDir: './e2e', fullyParallel: false, workers: 1, timeout: 45_000,
  expect: { timeout: 10_000 }, forbidOnly: true, retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalTeardown: './e2e/teardown.ts',
  outputDir: 'test-results',
  use: { baseURL:'http://localhost:3012', trace:'retain-on-failure', screenshot:'only-on-failure' },
  projects: [{name:'chromium',use:{...devices['Desktop Chrome']}}, {name:'mobile',use:{...devices['Pixel 7']}}],
  webServer: [
    {command:'node e2e/server.cjs',url:'http://127.0.0.1:4012/health',reuseExistingServer:false,timeout:60_000, env:{NODE_ENV:'test',DATABASE_URL:database,REDIS_URL:redis,E2E_FIXTURE:'1',WEB_ORIGIN:'http://localhost:3012',AUTH_RATE_LIMIT:'1000', VIDEO_PACKAGE_ROOT:mediaRoot+'/packages',VIDEO_KEY_ROOT:mediaRoot+'/keys',VIDEO_MASTER_ROOT:mediaRoot+'/masters',VOD_CONTENT_KEY_SECRET:process.env.VOD_CONTENT_KEY_SECRET}},
    {command:'pnpm --filter @zharfa/admin exec next dev --webpack --port 3112',port:3112,reuseExistingServer:false,env:{API_INTERNAL_URL:'http://127.0.0.1:4012'}},
    {command:'pnpm --filter @zharfa/web exec next dev --port 3012',url:'http://localhost:3012/login',reuseExistingServer:false,timeout:120_000,env:{ADMIN_INTERNAL_URL:'http://localhost:3112',API_INTERNAL_URL:'http://127.0.0.1:4012',WEB_ORIGIN:'http://localhost:3012',NEXT_PUBLIC_SITE_URL:'http://localhost:3012'}},
  ],
});
