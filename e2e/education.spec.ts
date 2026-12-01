import { test as base, expect, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import path from 'node:path';
import { createVodFixture } from './media-fixture';
import type { PrismaClient } from '../packages/database/src';
const req = createRequire(path.resolve('apps/api/package.json'));
const { PrismaClient: Client } = req('@zharfa/database');

type Fixtures = { db: PrismaClient; student: { id: string; phone: string; username: string }; course: { id: string; slug: string; title: string } };
const test = base.extend<Fixtures>({
  db: async ({}, use) => { const db = new Client(); await use(db); await db.$disconnect(); },
  student: async ({ db, request }, use) => {
    const stamp = `${Date.now()}`;
    const user = await db.user.create({ data: { phone:`099${stamp.slice(-8)}`,username:`e2e_${stamp}`,usernameNormalized:`e2e_${stamp}`,email:`e2e_${stamp}@example.test`,displayName:'دانشجوی آزمایشی' } });
    try { await use({ id:user.id,phone:user.phone!,username:user.username }); }
    finally { await request.get('http://127.0.0.1:4012/__e2e__/fault'); await db.user.delete({where:{id:user.id}}); }
  },
  course: async ({ db, student }, use) => {
    const course = await db.course.create({data:{slug:student.username,title:'دوره آزمایشی مرورگر',publicationStatus:'PUBLISHED',offerKind:'FREE',summary:'آزمون کنترل‌شده',priceToman:0}});
    try { await use(course); } finally { await db.course.delete({where:{id:course.id}}); }
  },
});
async function requestCode(page: Page, phone: string, loginUrl = '/login') {
  await page.goto(loginUrl);
  await page.getByLabel('شماره موبایل',{exact:true}).fill(phone);
  await page.getByRole('button',{name:'دریافت کد تأیید',exact:true}).click();
  await expect(page.getByLabel('کد تأیید',{exact:true})).toBeVisible();
}
async function usePersianAdmin(page: Page) {
  await page.context().addCookies([{ name: "NEXT_LOCALE", value: "fa", url: "http://localhost:3012" }]);
}
async function login(page: Page, phone: string) {
  await requestCode(page, phone);
  await page.getByLabel('کد تأیید',{exact:true}).fill('123456');
  await page.getByRole('button',{name:'تأیید و ورود',exact:true}).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test('AUTH-001/003/006/007 Persian digits, server countdown, refresh and duplicate prevention', async ({page,student})=>{
  await requestCode(page,student.phone.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]!));
  await expect(page.getByRole('button',{name:/ارسال مجدد کد تا/})).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel('کد تأیید',{exact:true})).toBeEnabled();
  await expect(page.getByRole('button',{name:/ارسال مجدد کد تا/})).toBeDisabled();
  const response = await page.request.post('/api/auth/otp/request',{data:{phone:student.phone},headers:{Origin:'http://localhost:3012'}});
  expect(response.status()).toBe(429);
  expect((await response.json()).code).toBe('OTP_RESEND_COOLDOWN');
});
test('AUTH-002 invalid phone and AUTH-024 keyboard/layout',async({page,student},testInfo)=>{
  await page.goto('/login');
  await page.getByLabel('شماره موبایل',{exact:true}).fill('۱۲۳');
  await page.getByRole('button',{name:'دریافت کد تأیید'}).click();
  await expect(page.getByText('شماره موبایل معتبر نیست.',{exact:true})).toBeVisible();
  await requestCode(page,student.phone.replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[Number(d)]!));
  const input=page.getByLabel('کد تأیید',{exact:true});
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute('autocomplete','one-time-code');
  await input.press('Tab');
  await expect(page.getByRole('button',{name:'تأیید و ورود'})).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({path:testInfo.outputPath('otp-layout.png'),fullPage:true});
});
test('AUTH-010/016/017 incorrect code, successful session and replay rejection',async({page,student,db})=>{
  await requestCode(page,student.phone);
  await page.getByLabel('کد تأیید',{exact:true}).fill('000000');
  await page.getByRole('button',{name:'تأیید و ورود'}).click();
  await expect(page.getByText('کد تأیید صحیح نیست.',{exact:true})).toBeVisible();
  await page.getByLabel('کد تأیید',{exact:true}).fill('۱۲۳۴۵۶');
  await page.getByRole('button',{name:'تأیید و ورود'}).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const challenge=await db.otpChallenge.findFirstOrThrow({where:{destinationNormalized:student.phone}});
  const replay=await page.request.post('/api/auth/otp/verify',{headers:{Origin:'http://localhost:3012'},data:{phone:student.phone,challengeId:challenge.id,code:'123456'}});
  expect(replay.status()).toBe(401);
  await page.getByRole('button',{name:'خروج از حساب',exact:true}).click();
  await page.getByRole('button',{name:'خروج',exact:true}).click();
  await expect(page).toHaveURL(/\/login/);
});
test('AUTH-011 expired challenge restores accurately',async({page,student,db})=>{
  await requestCode(page,student.phone);
  await db.otpChallenge.updateMany({where:{destinationNormalized:student.phone},data:{expiresAt:new Date(Date.now()-1000)}});
  await page.reload();
  await expect(page.getByText('اعتبار کد به پایان رسیده است.',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'تأیید و ورود'})).toBeDisabled();
});
test('AUTH-018 changing phone clears verification and preserves backend cooldown',async({page,student})=>{
  let releaseStatus!: () => void;
  const delayedStatus = new Promise<void>(resolve => { releaseStatus = resolve; });
  await page.route('**/api/auth/otp/status', async route => {
    const response = await route.fetch();
    await delayedStatus;
    await route.fulfill({ response });
  });
  const pendingStatus = page.waitForRequest('**/api/auth/otp/status');
  await requestCode(page,student.phone);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await pendingStatus;
  await page.getByRole('button',{name:'تغییر شماره موبایل'}).click();
  await expect(page.getByLabel('شماره موبایل',{exact:true})).toBeVisible();
  const restored = page.waitForResponse('**/api/auth/otp/status');
  releaseStatus();
  await restored;
  await page.getByRole('button',{name:'دریافت کد تأیید'}).click();
  await expect(page.getByText('برای دریافت کد جدید کمی صبر کنید.',{exact:true})).toBeVisible();
});
test('AUTH-015 network failure preserves phone and permits recovery',async({page,student})=>{
  await page.route('**/api/auth/otp/request',route=>route.abort());
  await page.goto('/login');
  await page.getByLabel('شماره موبایل',{exact:true}).fill(student.phone);
  await page.getByRole('button',{name:'دریافت کد تأیید'}).click();
  await expect(page.getByRole('region',{name:'ورود به حساب کاربری'}).getByRole('alert')).toContainText('ارتباط برقرار نشد');
  await expect(page.getByLabel('شماره موبایل',{exact:true})).toHaveValue(student.phone);
  await page.unroute('**/api/auth/otp/request');
  await page.getByRole('button',{name:'دریافت کد تأیید'}).click();
  await expect(page.getByLabel('کد تأیید',{exact:true})).toBeVisible();
});
test('AUTH-021 session expiry requires login',async({page,student,db})=>{
  await login(page,student.phone);
  await db.session.updateMany({where:{userId:student.id},data:{expiresAt:new Date(Date.now()-1000)}});
  await page.reload();
  await expect(page).toHaveURL(/\/login/);
});
test('EDU-005/006/008 free course details, enrollment and no SpotPlayer issuance',async({page,student,course,db})=>{
  await login(page,student.phone);
  await page.goto(`/courses/${course.slug}`);
  await expect(page.getByRole('heading',{name:course.title,exact:true})).toBeVisible();
  await page.getByRole('button',{name:'ثبت‌نام در دوره',exact:true}).click();
  await expect.poll(()=>db.enrollment.count({where:{userId:student.id,courseId:course.id}})).toBe(1);
  expect(await db.spotPlayerLicense.count({where:{userId:student.id,courseId:course.id}})).toBe(0);
  await page.reload();
  await expect(page.getByRole('button',{name:'ثبت‌نام در دوره',exact:true})).toHaveCount(0);
});
test('EDU-014/022 paid order with pending activation remains paid',async({page,student,course,db})=>{
  await db.course.update({where:{id:course.id},data:{offerKind:'PAID',priceToman:50000}});
  const order=await db.order.create({data:{userId:student.id,courseId:course.id,status:'PAID',listPriceToman:50000,amountToman:50000}});
  await login(page,student.phone);
  await page.goto(`/payments/success?orderId=${order.id}`);
  await expect(page.getByRole('heading',{name:'پرداخت تأیید شد',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:/خرید دوباره|پرداخت مجدد/})).toHaveCount(0);
  expect((await db.order.findUniqueOrThrow({where:{id:order.id}})).status).toBe('PAID');
});
test('EDU-019 revoked license is absent from dashboard',async({page,student,course,db})=>{
  const order=await db.order.create({data:{userId:student.id,courseId:course.id,status:'REFUNDED',listPriceToman:50000,amountToman:50000}});
  await db.spotPlayerLicense.create({data:{userId:student.id,courseId:course.id,orderId:order.id,accessSource:'PAID_ORDER',status:'SUCCEEDED',licenseKey:'revoked-key-must-not-appear',idempotencyKey:student.id}});
  await login(page,student.phone);
  await expect(page.getByText('revoked-key-must-not-appear')).toHaveCount(0);
});
test('EDU-022 dashboard distinguishes outages from empty data and retries',async({page,student,request})=>{
  await login(page,student.phone);
  await request.get('http://127.0.0.1:4012/__e2e__/fault?path=/spotplayer/access');
  await page.reload();
  await expect(page.getByText('دوره‌ها بارگذاری نشدند',{exact:true})).toBeVisible();
  await request.get('http://127.0.0.1:4012/__e2e__/fault');
  await page.getByRole('link',{name:'تلاش مجدد',exact:true}).click();
  await expect(page.getByText('هنوز دوره‌ای در حساب نیست',{exact:true})).toBeVisible();
});
test('support unavailable state and retry',async({page,student,request})=>{
  await login(page,student.phone);
  await request.get('http://127.0.0.1:4012/__e2e__/fault?path=/tickets');
  await page.goto('/dashboard/tickets');
  await expect(page.getByText('تیکت‌ها بارگذاری نشدند',{exact:true})).toBeVisible();
  await request.get('http://127.0.0.1:4012/__e2e__/fault');
  await page.getByRole('link',{name:'تلاش مجدد',exact:true}).click();
  await expect(page.getByText('تیکتی نیست',{exact:true})).toBeVisible();
});

test('EDU-001/003/004 catalog shows real fixtures and empty search results',async({page,course})=>{
  await page.goto(`/courses?q=${course.slug}`);
  // Search matches title, not an internal identifier.
  await page.goto('/courses?q='+encodeURIComponent(course.title));
  await expect(page.getByRole('link').filter({hasText:course.title}).first()).toBeVisible();
  await page.goto(`/courses?q=absent-${course.slug}`);
  await expect(page.getByText(/دوره‌ای با این فیلترها نیست/)).toBeVisible();
});
test('EDU-002 catalog outage offers retry instead of empty results',async({page,student,request})=>{
  await request.get('http://127.0.0.1:4012/__e2e__/fault?path=/catalog/courses');
  await page.goto(`/courses?q=${student.username}`);
  await expect(page.getByText('دوره‌ها بارگذاری نشدند. دوباره تلاش کنید.',{exact:true})).toBeVisible();
  await expect(page.getByText(/دوره‌ای با این فیلترها نیست/)).toHaveCount(0);
  await request.get('http://127.0.0.1:4012/__e2e__/fault');
  await page.getByRole('link',{name:'تلاش مجدد',exact:true}).click();
  await expect(page.getByText(/دوره‌ای با این فیلترها نیست/)).toBeVisible();
});
test('EDU-010/013 controlled paid checkout reserves one order and prevents repurchase',async({page,student,course,db})=>{
  await db.course.update({where:{id:course.id},data:{offerKind:'PAID',priceToman:50000}});
  await login(page,student.phone);
  await page.route('https://payment.zarinpal.com/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<h1>Controlled gateway fixture</h1>'}));
  await page.goto(`/courses/${course.slug}/purchase`);
  await page.getByRole('button',{name:'ادامه به درگاه',exact:true}).click();
  await expect.poll(()=>db.order.count({where:{userId:student.id,courseId:course.id}})).toBe(1);
  const order=await db.order.findFirstOrThrow({where:{userId:student.id,courseId:course.id}});
  expect(Number(order.amountToman)).toBe(50000);
  await page.waitForURL(/payment.zarinpal.com/);
  await expect(page.getByRole('heading',{name:'Controlled gateway fixture'})).toBeVisible();
  await page.goto(`/payments/failure?orderId=${order.id}`);
  await expect(page).toHaveURL(/payments\/pending/);
  await page.goto(`/courses/${course.slug}/purchase`);
  await page.getByRole('button',{name:'ادامه به درگاه',exact:true}).click();
  await expect(page.getByRole('link',{name:'بررسی وضعیت پرداخت',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'ادامه به درگاه',exact:true})).toBeDisabled();
  expect(await db.order.count({where:{userId:student.id,courseId:course.id}})).toBe(1);
  await page.getByRole('link',{name:'بررسی وضعیت پرداخت',exact:true}).click();
  await page.getByRole('button',{name:'بررسی دوباره نتیجه پرداخت',exact:true}).click();
  await expect(page).toHaveURL(/payments\/success/);
  expect((await db.order.findUniqueOrThrow({where:{id:order.id}})).status).toBe('PAID');
});
test('EDU-013 interrupted checkout disables blind retry',async({page,student,course,db})=>{
  await db.course.update({where:{id:course.id},data:{offerKind:'PAID',priceToman:50000}});
  await login(page,student.phone);
  await page.route('**/api/commerce/checkout/start',route=>route.abort());
  await page.goto(`/courses/${course.slug}/purchase`);
  await page.getByRole('button',{name:'ادامه به درگاه',exact:true}).click();
  await expect(page.getByRole('link',{name:'بررسی وضعیت پرداخت',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'ادامه به درگاه',exact:true})).toBeDisabled();
});
test('AUTH-008 background revalidation and cross-tab consumption',async({page,context,student,db})=>{
  await requestCode(page,student.phone);
  const saved=await page.evaluate(()=>sessionStorage.getItem('dxcode:otp:login'));
  const other=await context.newPage();
  await other.goto('/login');
  await other.evaluate(value=>sessionStorage.setItem('dxcode:otp:login',value!),saved);
  await other.reload();
  await other.getByLabel('کد تأیید',{exact:true}).fill('123456');
  await other.getByRole('button',{name:'تأیید و ورود',exact:true}).click();
  await expect(other).toHaveURL(/dashboard$/);
  await page.bringToFront();
  await expect(page.getByRole('button',{name:'تأیید و ورود',exact:true})).toBeDisabled();
  expect(await db.session.count({where:{userId:student.id}})).toBe(1);
});
test('AUTH-022 safe redirect and incomplete code validation',async({page,student})=>{
  await page.goto('/login?next=https://untrusted.example/');
  await page.getByLabel('شماره موبایل',{exact:true}).fill(student.phone);
  await page.getByRole('button',{name:'دریافت کد تأیید',exact:true}).click();
  await page.getByLabel('کد تأیید',{exact:true}).fill('123');
  await page.getByRole('button',{name:'تأیید و ورود',exact:true}).click();
  await expect(page.getByText('کد تأیید باید ۶ رقم باشد.',{exact:true})).toBeVisible();
  await page.getByLabel('کد تأیید',{exact:true}).fill('123456');
  await page.getByRole('button',{name:'تأیید و ورود',exact:true}).click();
  await expect(page).toHaveURL('http://localhost:3012/dashboard');
});

test('EDU-024 diagnostics reject students and expose no license keys to OWNER audit',async({page,student,db})=>{
  await login(page,student.phone);
  const cookies=await page.context().cookies();
  const token=cookies.find(cookie=>cookie.name==='zharfa_session')!.value;
  const headers={Authorization:`Bearer ${token}`};
  const denied=await page.request.get('http://127.0.0.1:4012/spotplayer/admin/diagnostics',{headers});
  // OWNER routes intentionally conceal their existence from other roles.
  expect(denied.status()).toBe(404);
  await db.user.update({where:{id:student.id},data:{role:'OWNER'}});
  const allowed=await page.request.get('http://127.0.0.1:4012/spotplayer/admin/diagnostics',{headers});
  expect(allowed.status()).toBe(200);
  const data=await allowed.json();
  expect(data.reconciliation.externalRevocation).toBe('UNCONFIRMED');
  expect(JSON.stringify(data.reconciliation)).not.toContain('licenseKey');
});

test('AUTH-004/005 delayed request disables duplicate submission',async({page,student})=>{
  let release!: () => void;
  let requests=0;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/auth/otp/request',async route=>{requests++; await gate; await route.continue();});
  try {
    await page.goto('/login');
    await page.getByLabel('شماره موبایل',{exact:true}).fill(student.phone);
    await page.getByRole('button',{name:'دریافت کد تأیید',exact:true}).click();
    await expect(page.locator('form button[type="submit"]')).toBeDisabled();
    await expect(page.getByLabel('شماره موبایل',{exact:true})).toBeDisabled();
    expect(requests).toBe(1);
  } finally { release(); }
  await expect(page.getByLabel('کد تأیید',{exact:true})).toBeVisible();
  expect(requests).toBe(1);
});
test('EDU-023 payment failure page follows authoritative stored status',async({page,student,course,db})=>{
  const order=await db.order.create({data:{userId:student.id,courseId:course.id,status:'FAILED',listPriceToman:50000,amountToman:50000}});
  await login(page,student.phone);
  await page.goto(`/payments/failure?orderId=${order.id}`);
  await expect(page.getByRole('heading',{name:'پرداخت ناموفق یا لغو شد',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'تلاش دوباره',exact:true})).toBeVisible();
  await db.order.update({where:{id:order.id},data:{status:'PAID'}});
  await page.reload();
  await expect(page).toHaveURL(/payments\/success/);
});

test('EDU-020/021 real encrypted local video plays and revoked access is denied',async({page,student,course,db},info)=>{
  const {lesson}=await createVodFixture(db,course.id);
  expect((await page.request.get(`/api/catalog/courses/${course.slug}/lessons/${lesson.id}/playback`)).ok()).toBe(false);
  const coursePath = `/courses/${course.slug}`;
  await requestCode(page, student.phone, '/login?next=' + encodeURIComponent(coursePath));
  await page.getByLabel('کد تأیید',{exact:true}).fill('123456');
  await page.getByRole('button',{name:'تأیید و ورود',exact:true}).click();
  await expect(page).toHaveURL(new URL(coursePath, 'http://localhost:3012').href);
  await page.getByRole('button',{name:'ثبت‌نام در دوره',exact:true}).click();
  await expect.poll(()=>db.enrollment.count({where:{userId:student.id,courseId:course.id}})).toBe(1);
  await page.reload();
  await page.route('**/api/vod/playback-sessions',route=>route.abort());
  await page.getByRole('button',{name:'مشاهده',exact:true}).click();
  await expect(page.getByRole('button',{name:'تلاش مجدد برای پخش',exact:true})).toBeVisible();
  await page.unroute('**/api/vod/playback-sessions');
  await page.getByRole('button',{name:'تلاش مجدد برای پخش',exact:true}).click();
  const video=page.locator('video');
  await expect(video).toBeVisible();
  await video.evaluate((element:HTMLVideoElement)=>{element.muted=true;return element.play();});
  await expect.poll(()=>video.evaluate((element:HTMLVideoElement)=>element.currentTime)).toBeGreaterThan(0.5);
  expect(await video.evaluate((element:HTMLVideoElement)=>element.videoWidth)).toBe(320);
  await expect(page.getByRole('button',{name:'بستن',exact:true})).toBeInViewport();
  await page.screenshot({path:info.outputPath('real-video.png'),fullPage:true});
  await db.enrollment.deleteMany({where:{userId:student.id,courseId:course.id}});
  const denied=await page.request.get(`/api/catalog/courses/${course.slug}/lessons/${lesson.id}/playback`);
  expect(denied.ok()).toBe(false);
  await page.getByRole('button',{name:'بستن',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('EDU-023 order history distinguishes empty, all financial states and outage',async({page,student,course,db,request},info)=>{
  await login(page,student.phone);
  await page.goto('/dashboard/orders');
  await expect(page.getByText('هنوز سفارشی ثبت نشده است',{exact:true})).toBeVisible();
  for(const status of ['PENDING','AWAITING_GATEWAY','PAID','FAILED','CANCELED','REFUNDED'] as const) {
    await db.order.create({data:{userId:student.id,courseId:course.id,status,listPriceToman:50000,amountToman:40000,discountToman:10000}});
  }
  await page.reload();
  await expect(page.locator('article')).toHaveCount(6);
  await expect(page.getByText('پرداخت ثبت شده است. وضعیت فعال‌سازی دسترسی را در جزئیات سفارش بررسی کنید.')).toBeVisible();
  await expect(page.getByText('نتیجه پرداخت هنوز مشخص نیست. پیش از پرداخت دوباره، وضعیت این سفارش را بررسی کنید.')).toHaveCount(2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('orders.png'),fullPage:true});
  await request.get('http://127.0.0.1:4012/__e2e__/fault?path=/commerce/orders');
  await page.reload();
  await expect(page.getByText('سفارش‌ها بارگذاری نشدند',{exact:true})).toBeVisible();
  await expect(page.getByText('هنوز سفارشی ثبت نشده است',{exact:true})).toHaveCount(0);
  await request.get('http://127.0.0.1:4012/__e2e__/fault');
  await page.getByRole('link',{name:'تلاش مجدد',exact:true}).click();
  await expect(page.locator('article')).toHaveCount(6);
});

test('EDU-003 database catalog filter combinations, sorting, history and partial metadata',async({page,student,course,db,request},info)=>{
  test.setTimeout(90_000);
  const category=await db.category.create({data:{slug:student.username,title:'قلمرو آزمایشی'}});
  const topic=await db.topic.create({data:{slug:student.username,name:'موضوع آزمایشی',status:'PUBLISHED'}});
  try {
    await db.course.update({where:{id:course.id},data:{categoryId:category.id,levelLabel:'مقدماتی',topicLinks:{create:{topicId:topic.id}}}});
    const filters={q:course.title,category:category.slug,topic:topic.slug,offer:'FREE',level:'مقدماتی'};
    for(let mask=0;mask<32;mask++) {
      const params=new URLSearchParams(Object.entries(filters).filter((_,index)=>Boolean(mask & (1<<index))));
      const response=await request.get(`http://127.0.0.1:4012/catalog/courses?${params}`);
      expect(response.ok()).toBe(true);
      expect((await response.json()).items.some((item:{id:string})=>item.id===course.id)).toBe(true);
    }
    for(const sort of ['catalog','newest','price_asc','price_desc','title']) {
      await page.goto(`/courses?q=${encodeURIComponent(course.title)}&category=${category.slug}&topic=${topic.slug}&offer=FREE&level=${encodeURIComponent('مقدماتی')}&sort=${sort}`);
      await expect(page.locator('.z-course-card').filter({hasText:course.title})).toHaveCount(1);
      await expect(page.getByLabel('مرتب‌سازی',{exact:true})).toHaveValue(sort);
    }
    await page.screenshot({path:info.outputPath('catalog-filters.png'),fullPage:true});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.getByRole('link',{name:'پاک کردن همه',exact:true}).click();
    await expect(page).toHaveURL(/\/courses$/);
    await page.goBack();
    await expect(page).toHaveURL(/sort=title/);
    await page.goForward();
    await expect(page).toHaveURL(/\/courses$/);
    await page.goto('/courses?page=-3&sort=invalid');
    await expect(page.getByText('بخشی از نشانی جستجو معتبر نبود و اصلاح شد.',{exact:false})).toBeVisible();
    await page.goto('/courses?q=first&q=second');
    await expect(page.getByText('بخشی از نشانی جستجو معتبر نبود و اصلاح شد.',{exact:false})).toBeVisible();
    await page.goto(`/courses?q=${student.username}&page=999`);
    await expect(page.getByRole('link',{name:'نمایش صفحه اول نتایج'})).toBeVisible();
    await db.course.createMany({data:Array.from({length:13},(_,index)=>({slug:`${student.username}_page_${index}`,title:`${student.username} ${index}`,offerKind:'FREE' as const,publicationStatus:'PUBLISHED' as const}))});
    await page.goto(`/courses?q=${student.username}&sort=title`);
    await expect(page.locator('.z-course-card')).toHaveCount(12);
    await page.getByRole('link',{name:'بعدی',exact:true}).click();
    await expect(page.locator('.z-course-card')).toHaveCount(1);
    await expect(page).toHaveURL(/page=2/);
    await request.get('http://127.0.0.1:4012/__e2e__/fault?path=/catalog/topics');
    await page.goto(`/courses?category=${category.slug}`);
    await expect(page.getByText('بخشی از فیلترها بارگذاری نشد.',{exact:false})).toBeVisible();
    await expect(page.locator('.z-course-card').filter({hasText:course.title})).toHaveCount(1);
  } finally {
    await request.get('http://127.0.0.1:4012/__e2e__/fault');
    await db.topic.delete({where:{id:topic.id}});await db.category.delete({where:{id:category.id}});
    await db.course.deleteMany({where:{slug:{startsWith:`${student.username}_page_`}}});
  }
});

test('AUTH-023 EDU UX real page review captures desktop and mobile journeys',async({page,student,course,db},info)=>{
  test.setTimeout(120_000);
  for(const [name,url] of [['home','/'],['catalog','/courses'],['detail',`/courses/${course.slug}`],['register','/register'],['login','/login']]) {
    await page.goto(url!);await expect(page.locator('h1').first()).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath(`${name}.png`),fullPage:true});
  }
  await login(page,student.phone);
  for(const [name,url] of [['dashboard','/dashboard'],['access','/dashboard/access'],['support','/dashboard/tickets']]) {
    await page.goto(url!);await expect(page.locator('h1').first()).toBeVisible();
    await page.screenshot({path:info.outputPath(`${name}.png`),fullPage:true});
  }
  await db.course.update({where:{id:course.id},data:{offerKind:'PAID',priceToman:50000}});
  await page.goto(`/courses/${course.slug}/purchase`);
  await page.screenshot({path:info.outputPath('checkout.png'),fullPage:true});
  const order=await db.order.create({data:{userId:student.id,courseId:course.id,status:'PAID',amountToman:50000,listPriceToman:50000}});
  await page.goto(`/payments/success?orderId=${order.id}`);
  await page.screenshot({path:info.outputPath('payment-access-pending.png'),fullPage:true});
  await db.user.update({where:{id:student.id},data:{role:'OWNER'}});
  await usePersianAdmin(page);
  await page.goto('/admin/activity');await expect(page.locator('h1')).toContainText('گزارش فعالیت');
  await page.screenshot({path:info.outputPath('admin.png'),fullPage:true});
  await db.user.update({where:{id:student.id},data:{role:'INSTRUCTOR'}});
  await db.instructorProfile.create({data:{userId:student.id,publicName:'مدرس آزمایشی',status:'ACTIVE'}});
  await page.goto('/instructor');
  await expect(page.getByRole('heading',{name:'میز کار محتوا و درآمد'})).toBeVisible();
  await page.screenshot({path:info.outputPath('instructor.png'),fullPage:true});
});

test('EDU-025 BFF failure is searchable by its public correlation ID',async({page,student,db})=>{
  await page.request.get('http://127.0.0.1:4012/__e2e__/fault?path=otp_generate');
  const response=await page.request.post('/api/auth/otp/request',{headers:{Origin:'http://localhost:3012','x-dx-correlation':'spoofed-client-id'},data:{phone:student.phone}});
  expect(response.status()).toBe(500);
  const body=await response.json();
  expect(body.requestId).toMatch(/^[a-f0-9-]{36}$/i);
  await expect.poll(()=>db.activityLog.count({where:{entityId:body.requestId,action:'application.error'}})).toBe(1);
  const incident=await db.activityLog.findFirstOrThrow({where:{entityId:body.requestId}});
  expect(incident.metadata).toMatchObject({service:'api',requestId:body.requestId});
  expect(JSON.stringify(incident.metadata)).not.toContain(student.phone);
  await db.activityLog.deleteMany({where:{entityId:body.requestId}});
});

test('B04-ADM-001 OWNER pages through filtered order history',async({page,student,course,db})=>{
  await db.user.update({where:{id:student.id},data:{role:'OWNER'}});
  await usePersianAdmin(page);
  await db.order.createMany({data:Array.from({length:31},()=>({courseId:course.id,userId:student.id,status:'FAILED' as const,listPriceToman:100,amountToman:100}))});
  await login(page,student.phone);
  await page.goto('/admin/orders?status=FAILED&pageSize=30&q='+student.username);
  const first=await page.locator('tbody tr').first().getByRole('link').first().getAttribute('href');
  expect(first).toBeTruthy();
  await page.getByRole('link',{name:'بعدی',exact:true}).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  const second=await page.locator('tbody tr').first().getByRole('link').first().getAttribute('href');
  expect(second).toBeTruthy();
  expect(second).not.toEqual(first);
  await page.getByRole('link',{name:'قبلی',exact:true}).click();
  await expect(page.locator('tbody tr')).toHaveCount(30);
});

test('B04-A11Y-001 login keyboard and responsive layout',async({page},info)=>{
  const {default:AxeBuilder}=await import('@axe-core/playwright');
  await page.goto('/login');
  for(const width of [320,375,390,768,1024,1440]){
    await page.setViewportSize({width,height:850});
    await expect(page.getByLabel('شماره موبایل',{exact:true})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath('login-'+width+'.png')});
  }
  const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
  expect(audit.violations.map(({id,nodes})=>({id,targets:nodes.map(n=>n.target)}))).toEqual([]);
});

test('B04-INS-001 assigned draft has a Persian status and no public destination',async({page,student,course,db})=>{
  await login(page,student.phone);
  await db.user.update({where:{id:student.id},data:{role:'INSTRUCTOR'}});
  const profile=await db.instructorProfile.create({data:{userId:student.id,publicName:'مدرس آزمایشی',status:'ACTIVE'}});
  await db.courseInstructor.create({data:{instructorProfileId:profile.id,courseId:course.id}});
  await db.course.update({where:{id:course.id},data:{publicationStatus:'DRAFT'}});
  await page.goto('/instructor/courses');
  const row=page.getByRole('row').filter({hasText:course.title});
  await expect(row).toContainText('پیش‌نویس');
  await expect(row.locator('a[href^="/courses/"]')).toHaveCount(0);
  await db.course.update({where:{id:course.id},data:{publicationStatus:'PUBLISHED'}});
  await page.reload();
  await expect(row.getByRole('link', {name:course.title})).toHaveAttribute('href','/courses/'+course.slug);
  await row.getByRole('link', {name:'جلسه‌های دوره'}).click();
  await page.getByLabel('عنوان جلسه').fill('جلسهٔ آزمایشی');
  await page.getByRole('button', {name:'ایجاد پیش‌نویس'}).click();
  const edit = page.locator('li').filter({has: page.getByRole('button', {name:'ذخیرهٔ عنوان'})});
  await edit.getByLabel('عنوان جلسه').fill('عنوان ویرایش‌شده');
  await edit.getByRole('button', {name:'ذخیرهٔ عنوان'}).click();
  await expect(edit.getByRole('status')).toHaveText('عنوان جلسه ذخیره شد.');
  await page.reload();
  await expect(edit.getByLabel('عنوان جلسه')).toHaveValue('عنوان ویرایش‌شده');
  expect(await db.lesson.count({where:{courseId:course.id,title:'عنوان ویرایش‌شده',reviewStatus:'DRAFT'}})).toBe(1);
});

test('B04-AUTH-002 immediate navigation after sign-in stays on the selected course', async ({page, student, course}) => {
  await login(page, student.phone);
  await page.goto('/courses/' + course.slug);
  await expect(page.getByRole('heading', {name: course.title, exact: true}).first()).toBeVisible();
  await expect(page).toHaveURL(new RegExp('/courses/' + course.slug + '$'));
});

test('B04-ADM-002 OWNER recovers a detail read and cancels an isolated order', async ({page, student, course, db}) => {
  const order = await db.order.create({data:{courseId:course.id,userId:student.id,status:'PENDING',listPriceToman:100,amountToman:100}});
  await login(page, student.phone);
  const path = '/admin/orders/' + order.id;
  expect((await page.request.patch('/api' + path, {data:{status:'CANCELED'},headers:{Origin:'http://localhost:3012'}})).status()).toBe(404);
  expect((await db.order.findUniqueOrThrow({where:{id:order.id}})).status).toBe('PENDING');
  await db.user.update({where:{id:student.id},data:{role:'OWNER'}});
  await usePersianAdmin(page);
  await page.goto('/admin/orders?q=' + student.username);
  await page.locator('a[href$="/orders/' + order.id + '"]').first().click();
  await expect(page.getByRole('heading',{name:course.title,level:1})).toBeVisible();
  await page.request.get('http://127.0.0.1:4012/__e2e__/fault',{params:{path}});
  await page.reload();
  await expect(page.getByRole('alert').filter({has: page.getByRole('heading', {name: 'دریافت جزئیات سفارش ممکن نشد.'})})).toBeVisible();
  await expect(page.getByRole('radiogroup',{name:'وضعیت بعدی سفارش'})).toHaveCount(0);
  await page.request.get('http://127.0.0.1:4012/__e2e__/fault');
  await page.getByRole('link',{name:'تلاش دوباره'}).click();
  await page.getByRole('radio',{name:'لغوشده'}).click();
  await page.getByRole('button',{name:'اعمال وضعیت…'}).click();
  await page.getByRole('dialog').getByRole('button',{name:'لغو سفارش'}).click();
  await expect.poll(() => db.activityLog.count({where:{actorId:student.id,entityId:order.id,action:'order.status_update'}})).toBe(1);
  expect((await db.order.findUniqueOrThrow({where:{id:order.id}})).status).toBe('CANCELED');
  await page.reload();
  await expect(page.getByText('لغوشده',{exact:true}).first()).toBeVisible();
});

test('P0 authentication journeys persist a single account and a revocable browser session', async ({page, db, student}) => {
  const stamp = Date.now().toString();
  const newPhone = '098' + stamp.slice(-8);
  const username = 'p0_' + stamp;
  try {
    for (const mode of ['login', 'register'] as const) {
      const phone = mode === 'register' ? newPhone : student.phone;
      if (mode === 'login') await page.goto('/login');
      else await page.getByRole('link', {name:'ساخت حساب با شماره موبایل', exact:true}).click();
      if (mode === 'register') {
        await page.getByLabel('نام کاربری', {exact:true}).fill(username);
        await page.getByLabel('اسم', {exact:true}).fill('دانشجوی آزمایشی');
      }
      await page.getByLabel('شماره موبایل', {exact:true}).fill(phone);
      await page.getByRole('button', {name:'دریافت کد تأیید', exact:true}).click();
      await page.getByLabel('کد تأیید', {exact:true}).fill('123456');
      const verify = page.waitForResponse(r => r.url().endsWith('/api/auth/otp/verify'));
      await page.getByRole('button', {name:'تأیید و ورود', exact:true}).click();
      expect((await verify).status()).toBe(200);
      await expect(page).toHaveURL(/\/dashboard$/);
      const account = await db.user.findUniqueOrThrow({where:{phone}});
      expect(await db.user.count({where:{phone}})).toBe(1);
      expect(await db.session.count({where:{userId:account.id, revokedAt:null, expiresAt:{gt:new Date()}}})).toBe(1);
      const cookie = (await page.context().cookies()).find(c => c.name === 'zharfa_session');
      expect(Boolean(cookie?.httpOnly && cookie.sameSite === 'Lax' && cookie.path === '/')).toBe(true);
      if (process.env.E2E_PRODUCTION_WEB === '1') expect(cookie?.secure).toBe(true);
      await page.reload();
      await expect(page).toHaveURL(/\/dashboard$/);
      const me = await page.request.get('/api/auth/me');
      expect(me.status()).toBe(200);
      expect((await me.json()).user.id === account.id).toBe(true);
      await page.getByRole('button',{name:'خروج از حساب',exact:true}).click();
      await page.getByRole('button',{name:'خروج',exact:true}).click();
      await page.waitForURL(/\/login$/, {waitUntil:'load'});
      await expect(page.getByLabel('شماره موبایل',{exact:true})).toBeVisible();
      expect((await page.request.get('/api/auth/me')).status()).toBe(401);
      expect(await db.session.count({where:{userId:account.id, revokedAt:null}})).toBe(0);
    }
  } finally {
    await db.user.deleteMany({where:{username}});
    await db.otpChallenge.deleteMany({where:{destinationNormalized:newPhone}});
  }
});

test('ADM-QUALITY roles seo media vod spotplayer in fa and en', async ({page, student, db}) => {
  await db.user.update({where:{id:student.id},data:{role:'OWNER'}});
  await login(page, student.phone);
  const en = [
    ['/admin/roles','Roles and permissions'],
    ['/admin/seo','SEO operations'],
    ['/admin/media','Media library'],
    ['/admin/vod-ops','Video operations'],
    ['/admin/spotplayer','SpotPlayer operations'],
  ];
  for (const [path, heading] of en) {
    await page.goto(path);
    await expect(page.getByRole('heading',{level:1,name:heading})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
  }
  const fa = page.getByRole('button',{name:'FA',exact:true});
  if (!(await fa.isVisible())) {
    await page.getByRole('button',{name:'Toggle application menu'}).click();
  }
  await fa.click();
  await page.goto('/admin/roles');
  await expect(page.locator('html')).toHaveAttribute('dir','rtl');
  await expect(page.getByRole('heading',{level:1,name:'نقش‌ها و مجوزها'})).toBeVisible();
});
