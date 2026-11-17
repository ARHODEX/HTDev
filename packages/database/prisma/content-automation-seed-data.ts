/**
 * Curated keyword bank + allowlisted sources for weekly journal automation.
 * Volumes are editorial priority scores (not Keyword Planner live data).
 */

export type ContentClusterSeed = "PYTHON" | "FLUTTER" | "SECURITY";

export type ContentOutlineSeed = {
  h2: string[];
  notes?: string;
};

export type ContentSourceSeed = {
  key: string;
  name: string;
  url: string;
  cluster?: ContentClusterSeed | null;
};

export type ContentKeywordSeed = {
  key: string;
  keyword: string;
  cluster: ContentClusterSeed;
  priority: number;
  searchIntent: string;
  suggestedSlug: string;
  seoTitleHint: string;
  h1Hint: string;
  outline: ContentOutlineSeed;
  sourceKeys: string[];
};

export const CONTENT_SOURCES: ContentSourceSeed[] = [
  {
    key: "python-docs",
    name: "Python Documentation",
    url: "https://docs.python.org/3/",
    cluster: "PYTHON",
  },
  {
    key: "python-asyncio",
    name: "asyncio — Concurrent code",
    url: "https://docs.python.org/3/library/asyncio.html",
    cluster: "PYTHON",
  },
  {
    key: "fastapi-docs",
    name: "FastAPI Documentation",
    url: "https://fastapi.tiangolo.com/",
    cluster: "PYTHON",
  },
  {
    key: "pytest-docs",
    name: "pytest Documentation",
    url: "https://docs.pytest.org/",
    cluster: "PYTHON",
  },
  {
    key: "flutter-docs",
    name: "Flutter Documentation",
    url: "https://docs.flutter.dev/",
    cluster: "FLUTTER",
  },
  {
    key: "riverpod-docs",
    name: "Riverpod Documentation",
    url: "https://riverpod.dev/docs/introduction/getting_started",
    cluster: "FLUTTER",
  },
  {
    key: "dio-pub",
    name: "Dio package",
    url: "https://pub.dev/packages/dio",
    cluster: "FLUTTER",
  },
  {
    key: "owasp-api-top10",
    name: "OWASP API Security Top 10",
    url: "https://owasp.org/API-Security/editions/2023/en/0x11-t10/",
    cluster: "SECURITY",
  },
  {
    key: "owasp-jwt",
    name: "OWASP JWT Cheat Sheet",
    url: "https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html",
    cluster: "SECURITY",
  },
  {
    key: "owasp-rest",
    name: "OWASP REST Security Cheat Sheet",
    url: "https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html",
    cluster: "SECURITY",
  },
];

/** Priority: lower number = sooner in weekly rotation. */
export const CONTENT_KEYWORDS: ContentKeywordSeed[] = [
  {
    key: "security-api-owasp-top10",
    keyword: "امنیت API OWASP Top 10",
    cluster: "SECURITY",
    priority: 10,
    searchIntent: "informational",
    suggestedSlug: "api-security-owasp-top-10",
    seoTitleHint: "امنیت API با OWASP API Top 10؛ چک‌لیست عملی برای بک‌اند",
    h1Hint: "امنیت API را از کجا شروع کنیم؟",
    sourceKeys: ["owasp-api-top10", "owasp-rest"],
    outline: {
      h2: [
        "Broken Object Level Authorization چیست و چطور تست می‌شود؟",
        "احراز هویت شکسته در JWT و session",
        "محدودیت نرخ و مصرف منابع",
        "SSRF در فراخوانی سرویس‌های داخلی",
        "Misconfiguration رایج در Gateway و Nest",
        "چک‌لیست انتشار امن API",
      ],
      notes: "تمرکز روی توسعه‌دهنده بک‌اند؛ بدون ابزار هک تهاجمی.",
    },
  },
  {
    key: "flutter-state-riverpod-bloc",
    keyword: "مدیریت State در فلاتر Riverpod BLoC",
    cluster: "FLUTTER",
    priority: 20,
    searchIntent: "comparison",
    suggestedSlug: "flutter-state-management-riverpod-bloc",
    seoTitleHint: "مدیریت State در فلاتر؛ کی Provider، کی Riverpod، کی BLoC",
    h1Hint: "State در فلاتر را چطور انتخاب کنیم؟",
    sourceKeys: ["flutter-docs", "riverpod-docs"],
    outline: {
      h2: [
        "State چیست و چه چیزی State نیست؟",
        "Provider برای پروژهٔ کوچک",
        "Riverpod برای مقیاس و تست",
        "BLoC چه زمانی ارزش پیچیدگی دارد؟",
        "جدول مقایسهٔ عملی",
        "الگوی پیشنهادی برای اپ فروشگاهی ساده",
      ],
    },
  },
  {
    key: "python-asyncio-guide",
    keyword: "asyncio در پایتون",
    cluster: "PYTHON",
    priority: 30,
    searchIntent: "howto",
    suggestedSlug: "python-asyncio-guide",
    seoTitleHint: "asyncio در پایتون؛ چه زمانی استفاده کنیم و چه زمانی نه",
    h1Hint: "asyncio را از کجا درست شروع کنیم؟",
    sourceKeys: ["python-asyncio", "python-docs"],
    outline: {
      h2: [
        "event loop یعنی چه؟",
        "async و await قدم‌به‌قدم",
        "اشتباه blocking داخل coroutine",
        "Task و gather برای کار موازی",
        "مثال واقعی HTTP موازی با httpx",
        "دیباگ با asyncio debug mode",
      ],
    },
  },
  {
    key: "jwt-security-practices",
    keyword: "امنیت JWT و OAuth2",
    cluster: "SECURITY",
    priority: 40,
    searchIntent: "howto",
    suggestedSlug: "jwt-security-best-practices",
    seoTitleHint: "امنیت JWT؛ الگوریتم، انقضا و اشتباهات رایج در API",
    h1Hint: "JWT را چطور امن نگه داریم؟",
    sourceKeys: ["owasp-jwt", "owasp-rest"],
    outline: {
      h2: [
        "JWT چه چیزی را ثابت می‌کند و چه چیزی را نه",
        "رد کردن alg:none و algorithm confusion",
        "اعتبارسنجی iss و aud و exp",
        "عمر کوتاه توکن و denylist بعد از logout",
        "کجا توکن را در موبایل ذخیره نکنیم",
        "چک‌لیست سریع قبل از انتشار",
      ],
    },
  },
  {
    key: "flutter-dio-api",
    keyword: "اتصال API با Dio در فلاتر",
    cluster: "FLUTTER",
    priority: 50,
    searchIntent: "howto",
    suggestedSlug: "flutter-dio-api-integration",
    seoTitleHint: "اتصال API با Dio در فلاتر؛ interceptor، خطا و Riverpod",
    h1Hint: "Dio را چطور تمیز به UI وصل کنیم؟",
    sourceKeys: ["dio-pub", "riverpod-docs", "flutter-docs"],
    outline: {
      h2: [
        "چرا Dio به‌جای http خام",
        "BaseOptions و timeout",
        "Interceptor برای Authorization",
        "مدیریت DioException در UI",
        "اتصال به Riverpod با FutureProvider",
        "اشتباهات رایج در pagination و retry",
      ],
    },
  },
  {
    key: "fastapi-python-backend",
    keyword: "ساخت API با FastAPI",
    cluster: "PYTHON",
    priority: 60,
    searchIntent: "howto",
    suggestedSlug: "fastapi-python-api",
    seoTitleHint: "ساخت API با FastAPI؛ از endpoint اول تا اعتبارسنجی Pydantic",
    h1Hint: "اولین API واقعی با FastAPI",
    sourceKeys: ["fastapi-docs", "python-docs"],
    outline: {
      h2: [
        "FastAPI برای چه پروژه‌ای مناسب است",
        "اولین endpoint با type hint",
        "اعتبارسنجی با Pydantic",
        "Dependency Injection ساده",
        "مستندات خودکار OpenAPI",
        "گام بعدی: دیتابیس و JWT",
      ],
    },
  },
  {
    key: "bola-object-authz",
    keyword: "Broken Object Level Authorization BOLA",
    cluster: "SECURITY",
    priority: 70,
    searchIntent: "howto",
    suggestedSlug: "bola-broken-object-level-authorization",
    seoTitleHint: "BOLA در API؛ چرا ID در URL کافی نیست و چطور مالکیت را چک کنیم",
    h1Hint: "BOLA چیست و چرا در API این‌قدر رایج است؟",
    sourceKeys: ["owasp-api-top10"],
    outline: {
      h2: [
        "تعریف BOLA با مثال سفارش و کاربر",
        "تفاوت authentication و authorization",
        "الگوی چک مالکیت در Nest و FastAPI",
        "تست دستی بدون ابزار نفوذ",
        "لاگ و مانیتور برای تشخیص سوءاستفاده",
        "چک‌لیست جلوگیری از BOLA",
      ],
    },
  },
  {
    key: "python-pytest",
    keyword: "تست‌نویسی با pytest",
    cluster: "PYTHON",
    priority: 80,
    searchIntent: "howto",
    suggestedSlug: "python-pytest-testing",
    seoTitleHint: "تست‌نویسی با pytest؛ fixture، parametrize و تست API",
    h1Hint: "pytest را عملی شروع کنیم",
    sourceKeys: ["pytest-docs", "python-docs"],
    outline: {
      h2: [
        "چرا pytest برای تیم بک‌اند",
        "ساختار پوشه و نام‌گذاری تست",
        "fixture برای دیتابیس و کلاینت",
        "parametrize برای ورودی‌های مرزی",
        "تست endpoint با TestClient",
        "چه چیزی را تست نکنیم",
      ],
    },
  },
  {
    key: "flutter-rtl-persian",
    keyword: "RTL و فارسی در فلاتر",
    cluster: "FLUTTER",
    priority: 90,
    searchIntent: "howto",
    suggestedSlug: "flutter-rtl-persian",
    seoTitleHint: "RTL و فارسی در فلاتر؛ جهت متن، فونت و اشتباهات رایج",
    h1Hint: "اپ فارسی در فلاتر را درست راست‌چین کنیم",
    sourceKeys: ["flutter-docs"],
    outline: {
      h2: [
        "Directionality و MaterialApp",
        "فونت فارسی و textTheme",
        "اعداد و تاریخ جلالی در UI",
        "لیست و آیکون‌های جهت‌دار",
        "تست بصری RTL",
        "چک‌لیست قبل از انتشار استور",
      ],
    },
  },
];
