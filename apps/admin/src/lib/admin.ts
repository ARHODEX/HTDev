import { cache } from "react";
import { apiBaseUrl } from "./auth-constants";
import { getSessionToken } from "./session";

async function adminFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T | null> {
  const token = await getSessionToken();
  if (!token) return null;
  try {
    const res = await fetch(`${apiBaseUrl()}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) return null;
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export type AnalyticsDashboard = {
  range: { from: string; to: string };
  summary: {
    revenueToman: number | null;
    paidOrders: number;
    newUsers: number;
    publishedCourses: number;
    openTickets: number;
    pendingProvisioning: number;
  };
  series: {
    revenueByDay: { date: string; value: number }[];
    ordersByDay: { date: string; value: number }[];
    usersByDay: { date: string; value: number }[];
  };
  breakdowns: {
    ordersByStatus: { status: string; count: number }[];
    ordersByGateway: Array<{
      key: string;
      label: string;
      count: number;
      valueToman: number;
    }>;
    coursesByPublication: { status: string; count: number }[];
    ticketsByStatus: { status: string; count: number }[];
    provisioningByStatus: { status: string; count: number }[];
  };
  rankings: {
    topCourses: Array<{
      courseId: string;
      title: string;
      paidOrders: number;
      revenueToman: number;
    }>;
  };
};

export type CoursePerformanceReport = {
  range: { from: string; to: string };
  summary: {
    courseCount: number;
    paidOrders: number;
    uniqueBuyers: number;
    revenueToman: number | null;
    enrollments: number;
  };
  items: Array<{
    courseId: string;
    slug: string;
    title: string;
    publicationStatus: string;
    paidOrders: number;
    uniqueBuyers: number;
    revenueToman: number | null;
    enrollments: number;
  }>;
  recentPurchases: Array<{
    orderId: string;
    courseId: string;
    courseTitle: string;
    courseSlug: string;
    userId: string;
    userLabel: string;
    username: string | null;
    amountToman: number;
    paidAt: string;
  }>;
};

export type RevenueMixSlice = {
  key: string;
  label: string;
  valueToman: number;
  orders: number;
  sharePct: number;
};

export type RevenueInsightKind =
  | "growth"
  | "concentration"
  | "alert"
  | "forecast"
  | "mix";

export type RevenueInsight = {
  id: string;
  kind?: RevenueInsightKind;
  severity: "info" | "positive" | "warning";
  title: string;
  detail: string;
  methodHint?: string;
};

export type RevenueAnalyticsReport = {
  range: { from: string; to: string };
  methodology?: {
    timezone: string;
    dateField: string;
    includedStatuses: string[];
    paidOrderValue: string;
    markedAdminRefundValue: string;
    netOrderValue: string;
    gatewaySettledCash: string;
    comparison?: string;
    forecast?: string;
  };
  summary: {
    orderValueToman: number;
    paidOrderValueToman: number;
    markedRefundOrderValueToman: number;
    netOrderValueToman: number;
    paidOrders: number;
    ordersMarkedRefunded: number;
    averageOrderValueToman: number;
  };
  comparison?: {
    previousRange: { from: string; to: string };
    previous: {
      orderValueToman: number;
      paidOrderValueToman: number;
      markedRefundOrderValueToman: number;
      netOrderValueToman: number;
      paidOrders: number;
      ordersMarkedRefunded: number;
      averageOrderValueToman: number;
    };
    delta: {
      netOrderValueToman: number;
      netOrderValuePct: number | null;
      paidOrders: number;
      paidOrdersPct: number | null;
      averageOrderValueToman: number;
      averageOrderValuePct: number | null;
    };
  };
  daily: Array<{
    date: string;
    orderValueToman: number;
    paidOrderValueToman: number;
    markedRefundOrderValueToman: number;
    paidOrders: number;
    ordersMarkedRefunded: number;
  }>;
  monthly?: Array<{
    month: string;
    from: string;
    to: string;
    complete: boolean;
    orderValueToman: number;
    paidOrderValueToman: number;
    markedRefundOrderValueToman: number;
    netOrderValueToman: number;
    paidOrders: number;
  }>;
  forecast?: {
    targetMonth: string;
    netOrderValueToman: number;
    confidence: "low" | "medium" | "high";
    method: string;
    methodHint?: string;
    inputs: Array<{
      month: string;
      netOrderValueToman: number;
      weight: number;
      paced: boolean;
    }>;
  };
  breakdowns?: {
    byGateway: RevenueMixSlice[];
    byStatus: RevenueMixSlice[];
    byCourse: RevenueMixSlice[];
  };
  insights?: RevenueInsight[];
  courses: Array<{
    courseId: string;
    slug: string;
    title: string;
    orderValueToman: number;
    paidOrderValueToman: number;
    markedRefundOrderValueToman: number;
    paidOrders: number;
    ordersMarkedRefunded: number;
  }>;
};

export type AdminListResult<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export async function fetchAdminAnalytics(range?: {
  from?: string;
  to?: string;
}): Promise<AnalyticsDashboard | null> {
  const qs = new URLSearchParams();
  if (range?.from) qs.set("from", range.from);
  if (range?.to) qs.set("to", range.to);
  const suffix = qs.toString() ? `?${qs}` : "";
  return adminFetch<AnalyticsDashboard>(`/admin/analytics/dashboard${suffix}`);
}

export async function fetchAdminCoursePerformance(range?: {
  from?: string;
  to?: string;
}): Promise<CoursePerformanceReport | null> {
  const qs = new URLSearchParams();
  if (range?.from) qs.set("from", range.from);
  if (range?.to) qs.set("to", range.to);
  const suffix = qs.toString() ? `?${qs}` : "";
  return adminFetch<CoursePerformanceReport>(
    `/admin/analytics/courses${suffix}`,
  );
}

export async function fetchAdminRevenueAnalytics(range?: {
  from?: string;
  to?: string;
}): Promise<RevenueAnalyticsReport | null> {
  const qs = new URLSearchParams();
  if (range?.from) qs.set("from", range.from);
  if (range?.to) qs.set("to", range.to);
  const suffix = qs.toString() ? `?${qs}` : "";
  return adminFetch<RevenueAnalyticsReport>(
    `/admin/analytics/revenue${suffix}`,
  );
}

export type AdminNavBadges = Record<string, number>;

export async function fetchAdminNavBadges(): Promise<AdminNavBadges> {
  const data = await adminFetch<{ badges: AdminNavBadges }>("/admin/nav-badges");
  return data?.badges ?? {};
}

export type AdminCourseListItem = {
  id: string;
  slug: string;
  title: string;
  coverAsset: string | null;
  publicationStatus: string;
  offerKind: string;
  priceLabel: string;
  featured: boolean;
  sortOrder?: number;
  instructorName?: string | null;
  category: { id: string; title: string; slug: string } | null;
  orderCount: number;
  updatedAt: string;
};

export type AdminCourseListQuery = {
  q?: string;
  page?: number;
  pageSize?: number;
  publicationStatus?: string;
  offerKind?: string;
  sortBy?: "title" | "updatedAt" | "sortOrder" | "orderCount" | "priceToman";
  sortDir?: "asc" | "desc";
};

export async function fetchAdminCourses(
  qOrQuery?: string | AdminCourseListQuery,
  page?: number,
  pageSize?: number,
) {
  const query: AdminCourseListQuery =
    typeof qOrQuery === "object" && qOrQuery !== null
      ? qOrQuery
      : { q: qOrQuery, page, pageSize };
  const qs = new URLSearchParams();
  if (query.q) qs.set("q", query.q);
  if (query.page !== undefined) qs.set("page", String(query.page));
  if (query.pageSize !== undefined) qs.set("pageSize", String(query.pageSize));
  if (query.publicationStatus) {
    qs.set("publicationStatus", query.publicationStatus);
  }
  if (query.offerKind) qs.set("offerKind", query.offerKind);
  if (query.sortBy) qs.set("sortBy", query.sortBy);
  if (query.sortDir) qs.set("sortDir", query.sortDir);
  const suffix = qs.size > 0 ? `?${qs}` : "";
  return adminFetch<AdminListResult<AdminCourseListItem>>(
    `/admin/courses${suffix}`,
  );
}

/** All admin courses for selectors that need to bind a single course. */
export async function fetchAdminCourseOptions() {
  const pageSize = 100;
  const first = await fetchAdminCourses(undefined, 1, pageSize);
  if (!first) return null;
  const items = [...first.items];
  for (let page = 2; page <= first.totalPages; page += 1) {
    const next = await fetchAdminCourses(undefined, page, pageSize);
    if (!next) return null;
    items.push(...next.items);
  }
  return items.map(({ id, title, slug, coverAsset }) => ({
    id,
    title,
    slug,
    coverAsset,
  }));
}

export type AdminCourseDraft = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  instructorName: string | null;
  showInstructor: boolean;
  categoryId: string | null;
  publicationStatus: string;
  offerKind: string;
  priceToman: number;
  compareAtToman: number | null;
  levelLabel: string | null;
  durationHours: number | null;
  lessonCount: number;
  featured: boolean;
  sortOrder: number;
  coverAsset: string | null;
  previewAsset: string | null;
  indexLabel: string | null;
  diagramKind: string;
  seoTitle: string | null;
  seoDescription: string | null;
  ogImage: string | null;
  noIndex: boolean;
  topicIds?: string[];
  topics?: Array<{
    id: string;
    name: string;
    slug: string;
    status: string;
    parentTopicId: string | null;
  }>;
  modules: Array<{
    id: string;
    title: string;
    summary: string | null;
    sortOrder: number;
    lessons: Array<{
      id: string;
      title: string;
      summary: string | null;
      sortOrder: number;
      durationMinutes: number | null;
      isPreview: boolean;
      previewAsset: string | null;
      videoAsset: string | null;
      /** SPOTPLAYER | SITE_PROGRESSIVE | DX_VOD */
      playbackProvider?: string;
      /** Legacy progressive path still in use — not migrated to DX VOD. */
      progressiveUnmigrated?: boolean;
      activeVideoAssetId?: string | null;
      moduleId: string | null;
    }>;
  }>;
};

export async function fetchAdminCourse(id: string) {
  return adminFetch<AdminCourseDraft>(`/admin/courses/${encodeURIComponent(id)}`);
}

export type AdminArticleDraft = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  body: string;
  coverAsset: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  ogImage: string | null;
  noIndex: boolean;
  published: boolean;
  readingMinutes: number | null;
  sortOrder: number;
  topicIds?: string[];
  topics?: Array<{
    id: string;
    name: string;
    slug: string;
    status: string;
    parentTopicId: string | null;
  }>;
};

export type AdminArticleListItem = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  published: boolean;
  publishedAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  topicCount: number;
  hasCover: boolean;
  seo: {
    hasTitle: boolean;
    hasDescription: boolean;
    noIndex: boolean;
    issues: string[];
  };
};

export type AdminArticlesPage = {
  items: AdminArticleListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  counts: { published: number; draft: number; all: number };
};

export async function fetchAdminArticles(params?: {
  q?: string;
  status?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.status && params.status !== "all") qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params?.sortBy) qs.set("sortBy", params.sortBy);
  if (params?.sortDir) qs.set("sortDir", params.sortDir);
  const suffix = qs.toString();
  return adminFetch<AdminArticlesPage>(
    `/admin/articles${suffix ? `?${suffix}` : ""}`,
  );
}

export type ContentAutomationStatus = {
  enabled: boolean;
  weeklyLimit: number;
  autoPublish: boolean;
  cron: string;
  aiConfigured: boolean;
  activeKeywords: number;
  enabledSources: number;
  runCounts?: {
    pending: number;
    running: number;
    published: number;
    failed: number;
    skipped: number;
    succeeded: number;
  };
  lastExecutionAt?: string | null;
  lastExecutionStatus?: string | null;
  recentRuns: Array<{
    id: string;
    status: string;
    articleId?: string | null;
    articleSlug: string | null;
    published: boolean;
    model: string | null;
    error: string | null;
    createdAt: string;
    startedAt?: string | null;
    finishedAt: string | null;
    keyword: { key: string; keyword: string; cluster: string };
  }>;
};

export async function fetchContentAutomationStatus() {
  return adminFetch<ContentAutomationStatus>(
    "/admin/content-automation/status",
  );
}

export type AiStudioStatus = {
  featureEnabled: boolean;
  provider: {
    id: "xai" | "openai" | null;
    configured: boolean;
    secretMasked: string | null;
    lastTestedAt: string | null;
    lastError: string | null;
    credentialsStatus: string;
  };
  defaultModel: string | null;
  usage: {
    monthPromptTokens: number;
    monthCompletionTokens: number;
    monthEstimatedCostUsd: number;
    dayEstimatedCostUsd: number;
    costProvenance: "ESTIMATED";
  };
  jobs: {
    active: number;
    waitingApproval: number;
    failedRecent: number;
  };
  content: {
    articlesDraftLinked: number;
    coursesDraftLinked: number;
  };
};

export type AiStudioSettings = {
  featureEnabled: boolean;
  defaultProvider: "xai" | "openai" | null;
  defaultModel: string | null;
  taskModels: Record<string, string>;
  dailyBudgetUsd: number | null;
  monthlyBudgetUsd: number | null;
  perJobBudgetUsd: number | null;
};

export type AiStudioJobRow = {
  id: string;
  type: string;
  status: string;
  provider: string;
  model: string | null;
  progress: number;
  promptTokens: number | null;
  completionTokens: number | null;
  estimatedCostUsd: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
};

export async function fetchAiStudioStatus() {
  return adminFetch<AiStudioStatus>("/admin/ai-studio/status");
}

export async function fetchAiStudioSettings() {
  return adminFetch<AiStudioSettings>("/admin/ai-studio/settings");
}

export async function fetchAiStudioJobs() {
  return adminFetch<{ items: AiStudioJobRow[] }>("/admin/ai-studio/jobs");
}

export async function fetchAiStudioModels() {
  return adminFetch<{
    provider: "xai";
    models: Array<{
      id: string;
      ownedBy?: string;
      contextLength?: number;
      promptTextTokenPrice?: number;
      completionTextTokenPrice?: number;
    }>;
    note: string;
  }>("/admin/ai-studio/models");
}

export async function fetchAiStudioResearchAllowlist() {
  const data = await adminFetch<{ hosts: string[]; policy: string }>(
    "/admin/ai-studio/research/allowlist",
  );
  if (!data) {
    throw new Error(
      "دسترسی Research Lab ممکن نیست (AI_STUDIO_V1 یا مجوز research).",
    );
  }
  return data;
}

export type AiStudioCompetitorRow = {
  id: string;
  domain: string;
  displayName: string;
  enabled: boolean;
  priority: number;
  homepageUrl: string;
  lastScanAt: string | null;
  lastScanStatus: string;
  lastError: string | null;
  pageCount: number;
};

export async function fetchAiStudioCompetitors() {
  return adminFetch<AiStudioCompetitorRow[]>("/admin/ai-studio/competitors");
}

export async function fetchAiStudioCompetitorComparison() {
  return adminFetch<{
    dxcode: { articles: number; courses: number; note: string };
    competitors: Array<{
      id: string;
      domain: string;
      displayName: string;
      enabled: boolean;
      lastScanAt: string | null;
      lastScanStatus: string;
      pageCount: number;
      articleLike: number;
      courseLike: number;
      recentTitles: Array<string | null>;
      traffic: "UNAVAILABLE";
      rankings: "UNAVAILABLE";
      backlinks: "UNAVAILABLE";
    }>;
    repeatedSubjects: Array<{ title: string; competitorMentions: number }>;
    gapsNote: string;
  }>("/admin/ai-studio/competitors/comparison");
}

export async function fetchAiStudioOpportunities() {
  return adminFetch<
    Array<{
      id: string;
      title: string;
      primaryKeyword: string;
      format: string;
      scoreTotal: number;
      scoreJson: unknown;
      status: string;
      provenance: string;
      searchIntent: string | null;
      createdAt: string;
      volumeStatus: "UNAVAILABLE";
    }>
  >("/admin/ai-studio/opportunities");
}

export async function fetchAiStudioGoogleStatus() {
  return adminFetch<{
    searchConsole: {
      code: string;
      message: string;
      credentialsPresent: boolean;
      connected: boolean;
      metrics: null;
      note?: string;
    };
    ads: {
      code: string;
      message: string;
      missing: string[];
      metrics: null;
      volumeStatus: "UNAVAILABLE";
    };
    ga4: { code: string; message: string; missing: string[] };
  }>("/admin/ai-studio/google/status");
}

export async function fetchContentAutomationKeywords() {
  return adminFetch<
    Array<{
      id: string;
      key: string;
      keyword: string;
      cluster: string;
      priority: number;
      suggestedSlug: string;
      status: string;
      lastUsedAt: string | null;
    }>
  >("/admin/content-automation/keywords");
}

export async function fetchAdminArticle(id: string) {
  return adminFetch<AdminArticleDraft>(
    `/admin/articles/${encodeURIComponent(id)}`,
  );
}

export type AdminPathStepSummary = {
  id: string;
  slug: string;
  title: string;
  sortOrder: number;
  noIndex: boolean;
  updatedAt: string;
};

export type AdminPath = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  coverAsset: string | null;
  published: boolean;
  sortOrder: number;
  steps: AdminPathStepSummary[];
};

export async function fetchAdminPaths(params?: {
  page?: number;
  pageSize?: number;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params?.q?.trim()) qs.set("q", params.q.trim());
  const suffix = qs.toString();
  return adminFetch<AdminListResult<AdminPath>>(
    `/admin/paths${suffix ? `?${suffix}` : ""}`,
  );
}

export async function fetchAdminPath(pathId: string) {
  return adminFetch<AdminPath>(`/admin/paths/${encodeURIComponent(pathId)}`);
}

export async function fetchAdminPathStep(pathId: string, stepId: string) {
  return adminFetch<{
    id: string;
    slug: string;
    title: string;
    summary: string | null;
    body: string;
    seoTitle: string | null;
    seoDescription: string | null;
    ogImage: string | null;
    noIndex: boolean;
    sortOrder: number;
    path: { id: string; title: string; slug: string };
    courseId: string | null;
    course: { title: string; slug: string } | null;
  }>(
    `/admin/paths/${encodeURIComponent(pathId)}/steps/${encodeURIComponent(stepId)}`,
  );
}

export type AdminCategory = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  sortOrder: number;
  courseCount: number;
  updatedAt?: string;
};

export async function fetchAdminCategories(params?: {
  page?: number;
  pageSize?: number;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params?.q?.trim()) qs.set("q", params.q.trim());
  const suffix = qs.toString();
  return adminFetch<AdminListResult<AdminCategory>>(
    `/admin/categories${suffix ? `?${suffix}` : ""}`,
  );
}

/** Walk paginated category API for editors that need the full selector set. */
export async function fetchAllAdminCategories() {
  const pageSize = 100;
  const first = await fetchAdminCategories({ page: 1, pageSize });
  if (!first) return null;
  const items = [...first.items];
  for (let p = 2; p <= first.totalPages; p += 1) {
    const next = await fetchAdminCategories({ page: p, pageSize });
    if (!next) break;
    items.push(...next.items);
  }
  return items;
}

export async function fetchAdminCategory(id: string) {
  return adminFetch<AdminCategory>(
    `/admin/categories/${encodeURIComponent(id)}`,
  );
}

export type AdminTopicListItem = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  indexable: boolean;
  sortOrder: number;
  parent: { id: string; name: string; slug: string } | null;
  childCount: number;
  courseCount: number;
  articleCount: number;
  href: string;
  updatedAt: string;
  publishedAt: string | null;
};

export type AdminTopicDetail = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  introContent: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  h1: string | null;
  parentTopicId: string | null;
  parent: { id: string; name: string; slug: string } | null;
  canonicalUrl: string | null;
  indexable: boolean;
  status: string;
  sortOrder: number;
  publishedAt: string | null;
  updatedAt: string;
  children: Array<{ id: string; name: string; slug: string; status: string }>;
  courseIds: string[];
  courses: Array<{ id: string; title: string; slug: string }>;
  articleIds: string[];
  articles: Array<{ id: string; title: string; slug: string }>;
  relations: Array<{
    id: string;
    relationType: string;
    toTopic: { id: string; name: string; slug: string };
  }>;
  href: string;
};

export async function fetchAdminTopics(query?: {
  q?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  const qs = new URLSearchParams();
  if (query?.q) qs.set("q", query.q);
  if (query?.status) qs.set("status", query.status);
  if (query?.page) qs.set("page", String(query.page));
  if (query?.pageSize) qs.set("pageSize", String(query.pageSize));
  const suffix = qs.toString() ? `?${qs}` : "";
  return adminFetch<AdminListResult<AdminTopicListItem>>(
    `/admin/topics${suffix}`,
  );
}

/** All admin topics (paginated under the hood) for selectors. */
export async function fetchAdminTopicOptions() {
  const pageSize = 100;
  const first = await fetchAdminTopics({ page: 1, pageSize });
  if (!first) return null;
  const items = [...first.items];
  for (let page = 2; page <= first.totalPages; page += 1) {
    const next = await fetchAdminTopics({ page, pageSize });
    if (!next) break;
    items.push(...next.items);
  }
  return items;
}

export async function fetchAdminTopic(id: string) {
  return adminFetch<AdminTopicDetail>(
    `/admin/topics/${encodeURIComponent(id)}`,
  );
}

export type AdminOrderListItem = {
  id: string;
  status: string;
  paymentProvider: string | null;
  amountToman: number;
  amountLabel: string;
  couponCode: string | null;
  paidAt: string | null;
  adminRefundDecidedAt?: string | null;
  financialRefundConfirmed?: boolean;
  createdAt: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    email: string;
  };
  course: { id: string; slug: string; title: string };
  latestPayment: {
    id: string;
    status: string;
    verifiedAt: string | null;
    gatewayRefId: string | null;
  } | null;
  license: {
    id: string;
    status: string;
    lastError: string | null;
    providerReconcileStatus?: string;
    localRevokedAt?: string | null;
  } | null;
};

export async function fetchAdminOrders(query?: {
  status?: string;
  licenseStatus?: string;
  paymentProvider?: string;
  from?: string;
  to?: string;
  sortBy?: string;
  sortDir?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  const qs = new URLSearchParams();
  if (query?.status) qs.set("status", query.status);
  if (query?.licenseStatus) qs.set("licenseStatus", query.licenseStatus);
  if (query?.paymentProvider) qs.set("paymentProvider", query.paymentProvider);
  if (query?.from) qs.set("from", query.from);
  if (query?.to) qs.set("to", query.to);
  if (query?.sortBy) qs.set("sortBy", query.sortBy);
  if (query?.sortDir) qs.set("sortDir", query.sortDir);
  if (query?.q) qs.set("q", query.q);
  if (query?.page) qs.set("page", String(query.page));
  if (query?.pageSize) qs.set("pageSize", String(query.pageSize));
  const suffix = qs.toString() ? `?${qs}` : "";
  return adminFetch<AdminListResult<AdminOrderListItem>>(
    `/admin/orders${suffix}`,
  );
}

export type AdminTransactionListItem = {
  id: string;
  orderId: string;
  provider: string;
  status: string;
  amountToman: number;
  amountLabel: string;
  gatewayAuthority: string | null;
  gatewayRefId: string | null;
  failureReason: string | null;
  verifiedAt: string | null;
  createdAt: string;
  order: {
    id: string;
    status: string;
    user: {
      id: string;
      displayName: string;
      email: string;
      username: string;
    };
    course: { id: string; title: string; slug: string };
  };
};

export async function fetchAdminTransactions(query?: {
  status?: string;
  provider?: string;
  from?: string;
  to?: string;
  sortBy?: string;
  sortDir?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  const qs = new URLSearchParams();
  if (query?.status) qs.set("status", query.status);
  if (query?.provider) qs.set("provider", query.provider);
  if (query?.from) qs.set("from", query.from);
  if (query?.to) qs.set("to", query.to);
  if (query?.sortBy) qs.set("sortBy", query.sortBy);
  if (query?.sortDir) qs.set("sortDir", query.sortDir);
  if (query?.q) qs.set("q", query.q);
  if (query?.page) qs.set("page", String(query.page));
  if (query?.pageSize) qs.set("pageSize", String(query.pageSize));
  const suffix = qs.toString() ? `?${qs}` : "";
  return adminFetch<AdminListResult<AdminTransactionListItem>>(
    `/admin/transactions${suffix}`,
  );
}

export async function fetchAdminWithdrawals(query?: {
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  const qs = new URLSearchParams();
  if (query?.status) qs.set("status", query.status);
  if (query?.page) qs.set("page", String(query.page));
  if (query?.pageSize) qs.set("pageSize", String(query.pageSize));
  const suffix = qs.toString() ? `?${qs}` : "";
  return adminFetch<
    AdminListResult<{
      id: string;
      status: string;
      amountToman: number;
      createdAt: string;
      reviewedAt: string | null;
      settledAt: string | null;
      ownerNote: string | null;
      transferReference: string | null;
      instructor: {
        id: string;
        publicName: string;
        user: {
          id: string;
          displayName: string;
          email: string;
          phone: string | null;
        };
      };
    }> & { settlementNote?: string }
  >(`/admin/instructors/withdrawals${suffix}`);
}

export type AdminOrderDetail = {
  canRetryLicense: boolean;
  paymentUnderReview: boolean;
  id: string;
  status: string;
  paymentProvider: string | null;
  amountToman: number;
  amountLabel: string;
  listPriceToman?: number;
  listPriceLabel?: string;
  discountToman?: number;
  discountLabel?: string;
  couponCode: string | null;
  paidAt: string | null;
  adminRefundDecidedAt?: string | null;
  adminRefundDecidedByUserId?: string | null;
  financialRefundConfirmed?: boolean;
  financialRefundNote?: string;
  createdAt: string;
  updatedAt: string;
  allowedNextStatuses: string[];
  user: {
    id: string;
    username: string;
    displayName: string;
    email: string;
    phone: string | null;
  };
  course: {
    id: string;
    slug: string;
    title: string;
    offerKind: string;
  };
  access?: {
    entitled: boolean;
    reason: string;
    remainingPaidOrderIds: string[];
    enrollment: {
      id: string;
      accessSource: string;
      accessGeneration: number;
      revokedAt: string | null;
    } | null;
    spotPlayer: {
      id: string;
      status: string;
      localRevokedAt: string | null;
      accessGeneration: number;
      providerReconcileStatus: string;
    } | null;
  };
  refundAccessEvents?: Array<{
    id: string;
    action: string;
    summary: string;
    accessGeneration: number | null;
    createdAt: string;
  }>;
  activity?: Array<{
    id: string;
    action: string;
    summary: string;
    createdAt: string;
    actor: { displayName: string; username: string } | null;
  }>;
  licenses: Array<{
    id: string;
    status: string;
    lastError: string | null;
    attemptCount: number;
    lastAttemptAt: string | null;
    provisionedAt: string | null;
    licenseKey: string | null;
    licenseUrl: string | null;
    spotPlayerLicenseId: string | null;
    accessSource: string;
    localRevokedAt?: string | null;
    accessGeneration?: number;
    providerReconcileStatus?: string;
    providerReconcileNote?: string | null;
    providerReconcileAt?: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
  payments: Array<{
    id: string;
    provider: string;
    status: string;
    amountLabel: string;
    gatewayAuthority?: string | null;
    gatewayRefId: string | null;
    failureReason: string | null;
    createdAt: string;
    verifiedAt: string | null;
  }>;
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasFields(value: unknown, strings: string[], nullable: string[] = []) {
  return record(value) && strings.every(key => typeof value[key] === "string") &&
    nullable.every(key => value[key] === null || typeof value[key] === "string");
}

function completeOrder(value: Record<string, unknown>, id: string): boolean {
  return value.id === id && typeof value.paymentUnderReview === "boolean" && typeof value.canRetryLicense === "boolean" &&
    hasFields(value, ["status", "amountLabel", "createdAt", "updatedAt"], ["paymentProvider", "couponCode", "paidAt"]) &&
    typeof value.amountToman === "number" &&
    hasFields(value.user, ["id", "username", "displayName"], ["phone", "email"]) &&
    hasFields(value.course, ["id", "slug", "title", "offerKind"]) &&
    Array.isArray(value.allowedNextStatuses) && value.allowedNextStatuses.every(s => typeof s === "string") &&
    Array.isArray(value.licenses) && value.licenses.every(l => record(l) && typeof l.attemptCount === "number" &&
      hasFields(l, ["id", "status", "accessSource", "createdAt", "updatedAt"], ["lastError", "licenseKey", "licenseUrl", "spotPlayerLicenseId", "lastAttemptAt", "provisionedAt"])) &&
    Array.isArray(value.payments) && value.payments.every(t => hasFields(t,
      ["id", "provider", "status", "amountLabel", "createdAt"], ["verifiedAt", "failureReason", "gatewayRefId"]));
}

export async function fetchAdminOrder(id: string) {
  const token = await getSessionToken();
  if (!token) return { kind: "guest" } as const;
  const signal = AbortSignal.timeout(8000);
  try {
    const response = await fetch(`${apiBaseUrl()}/admin/orders/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${token}`, "x-session-token": token },
      cache: "no-store", signal,
    });
    if (response.status === 401) return { kind: "expired" } as const;
    if (response.status === 403) return { kind: "forbidden" } as const;
    if (response.status === 404) return { kind: "missing" } as const;
    if (!response.ok) return { kind: "unavailable" } as const;
    const value: unknown = await response.json();
    if (!record(value)) return { kind: "invalid" } as const;
    if (!completeOrder(value, id)) return { kind: "partial" } as const;
    return { kind: "ready", order: value as AdminOrderDetail } as const;
  } catch (error) {
    if (signal.aborted) return { kind: "timeout" } as const;
    if (error instanceof SyntaxError) return { kind: "invalid" } as const;
    return { kind: "unavailable" } as const;
  }
}

export type AdminCustomerListItem = {
  id: string;
  username: string;
  email: string;
  phone: string | null;
  displayName: string;
  role: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  orderCount: number;
  ticketCount: number;
  enrollmentCount: number;
  paidOrderCount: number;
  totalSpendToman: number;
  createdAt: string;
};

export async function fetchAdminCustomers(params?: {
  q?: string;
  role?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.q?.trim()) qs.set("q", params.q.trim());
  if (params?.role) qs.set("role", params.role);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params?.sortBy) qs.set("sortBy", params.sortBy);
  if (params?.sortDir) qs.set("sortDir", params.sortDir);
  const suffix = qs.toString();
  return adminFetch<AdminListResult<AdminCustomerListItem>>(
    `/admin/customers${suffix ? `?${suffix}` : ""}`,
  );
}

export type AdminCustomerDetail = {
  id: string;
  username: string;
  email: string;
  phone: string | null;
  displayName: string;
  role: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  telegramHandle: string | null;
  githubHandle: string | null;
  linkedinHandle: string | null;
  stackOverflowHandle: string | null;
  createdAt: string;
  updatedAt: string;
  lastActiveSessionAt: string | null;
  lastKnownIp: string | null;
  summary: {
    orderCount: number;
    paidOrderCount: number;
    failedOrderCount: number;
    totalSpendToman: number;
    enrollmentCount: number;
    ticketCount: number;
    orderStatusCounts: Record<string, number>;
  };
  acquisitionSources: string[];
  unavailable: string[];
  orders: Array<{
    id: string;
    status: string;
    amountToman: number;
    course: { id: string; slug: string; title: string };
    paidAt: string | null;
    createdAt: string;
  }>;
  enrollments: Array<{
    id: string;
    course: { id: string; slug: string; title: string; offerKind?: string };
    createdAt: string;
    accessSource?: string;
    accessGeneration?: number;
    revokedAt?: string | null;
    progress: null;
  }>;
  entitlements?: Array<{
    courseId: string;
    course: {
      id: string;
      slug: string;
      title: string;
      offerKind: string;
    };
    entitled: boolean;
    reason: string;
    remainingPaidOrderIds: string[];
    enrollment: {
      id: string;
      accessSource: string;
      accessGeneration: number;
      revokedAt: string | null;
    };
    administrativeRefund: boolean;
    financialRefundConfirmed: boolean;
    spotPlayer: {
      id: string;
      status: string;
      localRevokedAt: string | null;
      accessGeneration: number;
      providerReconcileStatus: string | null;
      remoteRevokeClaimed: boolean;
    } | null;
  }>;
  tickets: Array<{
    id: string;
    subject: string;
    status: string;
    createdAt: string;
    updatedAt: string;
  }>;
  sessions: Array<{
    id: string;
    firstPath: string | null;
    lastPath: string | null;
    ipAddress: string | null;
    deviceCategory: string | null;
    source: string | null;
    startedAt: string;
    lastSeenAt: string;
  }>;
  activity: Array<{
    id: string;
    eventName: string;
    occurredAt: string;
    pagePath: string | null;
    referrer: string | null;
    deviceCategory: string | null;
    ipAddress: string | null;
  }>;
};

export async function fetchAdminCustomer(id: string) {
  return adminFetch<AdminCustomerDetail>(
    `/admin/customers/${encodeURIComponent(id)}`,
  );
}

export type AdminSecurityEvent = {
  id: string;
  type: string;
  path: string;
  method: string | null;
  createdAt: string;
  ipAddress: string | null;
  ipFingerprint: string | null;
  userAgent: string | null;
  reason: string | null;
  phoneMasked: string | null;
  actor: string | null;
  requestId: string | null;
};

export async function fetchAdminSecurity() {
  const [summary, events] = await Promise.all([
    adminFetch<{ days: number; counts: Record<string, number> }>(
      "/admin/security/summary",
    ),
    adminFetch<AdminSecurityEvent[]>("/admin/security/events?limit=80"),
  ]);
  if (!summary || !events) return null;
  return { summary, events };
}

export async function fetchAdminRealtime() {
  return adminFetch<{
    onlineWindowSeconds: number;
    definition: string;
    activeSessions: number;
    items: Array<{
      sessionId: string;
      anonymousId: string;
      authenticated: boolean;
      userId: string | null;
      userLabel: string;
      username: string | null;
      ipAddress: string | null;
      firstPath: string | null;
      currentPath: string | null;
      referrer: string | null;
      source: string | null;
      deviceCategory: string | null;
      startedAt: string;
      lastSeenAt: string;
    }>;
  }>("/admin/analytics/realtime");
}

export type AdminTrafficActivityRow = {
  id: string;
  occurredAt: string;
  eventName: string;
  pagePath: string | null;
  referrer: string | null;
  source: string | null;
  deviceCategory: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  anonymousId: string;
  userId: string | null;
  userLabel: string;
  username: string | null;
  email: string | null;
  sessionId: string;
};

export type AdminPathInsights = {
  path: string;
  range: { from: string; to: string };
  summary: {
    pageViews: number;
    sessions: number;
    uniqueVisitorsApprox: number;
  };
  series: Array<{ date: string; value: number }>;
  channelBreakdown: Array<{ channel: string; label: string; views: number }>;
  sourceBreakdown: Array<{ source: string; views: number }>;
  referrerHosts: Array<{ host: string; views: number }>;
};

export async function fetchAdminPathInsights(input: {
  path: string;
  from?: string;
  to?: string;
}) {
  const sp = new URLSearchParams();
  sp.set("path", input.path);
  if (input.from) sp.set("from", input.from);
  if (input.to) sp.set("to", input.to);
  return adminFetch<AdminPathInsights>(
    `/admin/analytics/path?${sp.toString()}`,
  );
}

export async function fetchAdminTraffic(range?: {
  from?: string;
  to?: string;
  channel?: string;
}) {
  const sp = new URLSearchParams();
  if (range?.from) sp.set("from", range.from);
  if (range?.to) sp.set("to", range.to);
  if (range?.channel) sp.set("channel", range.channel);
  const qs = sp.toString();
  return adminFetch<{
    range: { from: string; to: string };
    filter?: { channel: string | null };
    summary: {
      pageViews: number;
      sessions: number;
      uniqueVisitorsApprox: number;
    };
    topPages: Array<{ path: string | null; views: number }>;
    deviceBreakdown?: Array<{ device: string; sessions: number }>;
    sourceBreakdown?: Array<{ source: string; sessions: number }>;
    channelBreakdown?: Array<{
      channel: string;
      label: string;
      sessions: number;
    }>;
    campaignBreakdown?: Array<{
      campaign: string;
      source: string;
      medium: string;
      sessions: number;
    }>;
    referrerHosts?: Array<{ host: string; sessions: number }>;
    activity: AdminTrafficActivityRow[];
    limitations: string[];
  }>(`/admin/analytics/traffic${qs ? `?${qs}` : ""}`);
}

export type AdminCoupon = {
  id: string;
  code: string;
  discountType: string;
  percentOff: number | null;
  amountOffToman: number | null;
  minOrderToman: number | null;
  maxDiscountToman: number | null;
  redemptionCount: number;
  maxRedemptions: number | null;
  active: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  updatedAt?: string;
};

export async function fetchAdminCoupons(params?: {
  page?: number;
  pageSize?: number;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params?.q?.trim()) qs.set("q", params.q.trim());
  const suffix = qs.toString();
  return adminFetch<AdminListResult<AdminCoupon>>(
    `/admin/coupons${suffix ? `?${suffix}` : ""}`,
  );
}

export async function fetchAdminCoupon(id: string) {
  return adminFetch<AdminCoupon>(`/admin/coupons/${encodeURIComponent(id)}`);
}

export type AdminGateway = {
  provider: string;
  technicalEnabled: boolean;
  checkoutVisible: boolean;
  isDefault: boolean;
  sandboxMode: boolean;
  credentialsStatus: string;
  usableAtCheckout?: boolean;
  integrationStatus?: string;
};

export async function fetchAdminGateways(): Promise<AdminGateway[] | null> {
  const data = await adminFetch<{ gateways: AdminGateway[] }>(
    "/admin/payments/gateways",
  );
  return data?.gateways ?? null;
}

export async function fetchAdminHomeCms() {
  return adminFetch<{
    id: string;
    heroEyebrow: string | null;
    heroTitle: string;
    heroSubtitle: string | null;
    primaryCtaLabel: string | null;
    primaryCtaHref: string | null;
    secondaryCtaLabel: string | null;
    secondaryCtaHref: string | null;
    announcementEnabled: boolean;
    announcementText: string | null;
    announcementHref: string | null;
    announcementCtaLabel: string | null;
    updatedAt: string | null;
  }>("/admin/cms/home");
}

export async function fetchAdminPathsCms() {
  return adminFetch<{
    id: string;
    title: string;
    lead: string | null;
    seoTitle: string | null;
    seoDescription: string | null;
    updatedAt: string | null;
  }>("/admin/cms/paths");
}

export async function fetchAdminFooterCms() {
  return adminFetch<{
    id: string;
    brandName: string;
    brandTagline: string;
    brandKicker: string;
    footerBlurb: string;
    headerLinks: Array<{ href: string; label: string; match?: string }>;
    footerGroups: Array<{
      label: string;
      links: Array<{ href: string; label: string }>;
    }>;
    mobileGroups: Array<{
      label: string;
      links: Array<{ href: string; label: string }>;
    }>;
    guestCtaLabel: string;
    guestCtaHref: string;
    authedCtaLabel: string;
    authedCtaHref: string;
    showCart: boolean;
    showThemeToggle: boolean;
    trustsLabel: string;
    mobileMenuTitle: string;
    mobileMenuLine: string;
    enamadHtml: string | null;
    paymentGatewayHtml: string | null;
    updatedAt: string | null;
  }>("/admin/cms/footer");
}

export type AdminActivityItem = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: string;
  actor: {
    id: string;
    username: string;
    displayName: string;
  } | null;
};

export const fetchRecentAdminActivity = cache((pageSize: number) =>
  fetchAdminActivity({ pageSize }),
);

export async function fetchAdminActivity(params?: {
  q?: string;
  page?: number;
  pageSize?: number;
  entityType?: string;
  action?: string;
  from?: string;
  to?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params?.entityType) qs.set("entityType", params.entityType);
  if (params?.action) qs.set("action", params.action);
  if (params?.from) qs.set("from", params.from);
  if (params?.to) qs.set("to", params.to);
  const suffix = qs.toString();
  return adminFetch<AdminListResult<AdminActivityItem>>(
    `/admin/activity${suffix ? `?${suffix}` : ""}`,
  );
}

export { formatDateFa, formatTomanFa } from "./format-fa";

export type AdminInstructorOption = {
  id: string;
  publicName: string;
  commissionBps: number | null;
};

export type AdminInstructorListItem = {
  id: string;
  publicName: string;
  status: string;
  commissionBps: number | null;
  publicProfileVisible: boolean;
  createdAt: string;
  pendingReviewCount?: number;
  user: {
    id: string;
    phone: string | null;
    email: string | null;
    displayName: string | null;
    username: string;
    role: string;
  };
  wallet: {
    availableToman: string | number;
    pendingToman: string | number;
    reservedToman: string | number;
    withdrawnToman: string | number;
    lifetimeEarnedToman: string | number;
  } | null;
  _count: { courses: number; withdrawals: number };
};

export type AdminInstructorListResponse = {
  items: AdminInstructorListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export async function fetchAdminInstructors(params?: {
  q?: string;
  status?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.q?.trim()) qs.set("q", params.q.trim());
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params?.sortBy) qs.set("sortBy", params.sortBy);
  if (params?.sortDir) qs.set("sortDir", params.sortDir);
  const suffix = qs.toString();
  return adminFetch<AdminInstructorListResponse>(
    `/admin/instructors${suffix ? `?${suffix}` : ""}`,
  );
}

export async function fetchAdminInstructorOptions() {
  return adminFetch<AdminInstructorOption[]>("/admin/instructors/options");
}

export async function fetchAdminInstructor(id: string) {
  return adminFetch<Record<string, unknown>>(
    `/admin/instructors/${encodeURIComponent(id)}`,
  );
}

export type InstructorSessionQueueItem = {
  id: string;
  title: string;
  reviewStatus: string;
  submittedAt: string | null;
  course: { id: string; slug: string; title: string };
  submittedByProfile: { id: string; publicName: string } | null;
};

export type InstructorSessionQueueResponse = {
  items: InstructorSessionQueueItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  counts: {
    submitted: number;
    underReview: number;
    queue: number;
  };
};

export async function fetchInstructorSessionQueue(params?: {
  q?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.q?.trim()) qs.set("q", params.q.trim());
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  const suffix = qs.toString();
  return adminFetch<InstructorSessionQueueResponse>(
    `/admin/instructor-sessions${suffix ? `?${suffix}` : ""}`,
  );
}

export type InstructorSessionReviewItem = {
  id: string;
  title: string;
  summary: string | null;
  reviewStatus: string;
  reviewNote: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  isPreview: boolean;
  durationMinutes: number | null;
  playbackProvider: string;
  course: {
    id: string;
    slug: string;
    title: string;
    offerKind: string;
    publicationStatus: string;
  };
  submittedByProfile: {
    id: string;
    publicName: string;
    user: { id: string; phone: string | null; email: string | null };
  } | null;
  reviewedBy: {
    id: string;
    displayName: string | null;
    username: string;
  } | null;
  activeVideoAsset: {
    id: string;
    status: string;
    durationSeconds: number | null;
  } | null;
  previewAvailable: boolean;
  hasMediaReference: boolean;
  previewNote: string;
};

export async function fetchInstructorSessionReviewItem(id: string) {
  return adminFetch<InstructorSessionReviewItem>(
    `/admin/instructor-sessions/${encodeURIComponent(id)}`,
  );
}

export type VodOpsOverview = {
  generatedAt: string;
  components: Array<{
    id: string;
    label: string;
    status: "healthy" | "degraded" | "unavailable" | "unknown";
    detail: string;
    checkedAt: string;
    latencyMs?: number | null;
  }>;
  alerts: Array<{
    id: string;
    alertKey: string;
    title: string;
    severity: string;
    status: string;
    triggerCondition: string;
    explanation: string;
    recommendedAction: string;
    windowMinutes: number;
    hitCount: number;
    lastSeenAt: string;
  }>;
  telemetry: { emitFailures: number; redisCountersHealthy: boolean };
  playback: {
    success1h: number;
    fail1h: number;
    denied1h: number;
    failureRate1h: number;
    outcome24h: Record<string, number>;
    activeSessions: number;
  };
  progress: { rows: number; completed: number };
  pipeline: {
    assetsByStatus: Array<{ status: string; count: number }>;
    jobsByStatus: Array<{ status: string; count: number }>;
    readyForReview: number;
    lastSuccessfulJob: { id: string; finishedAt: string | null; videoAssetId: string } | null;
    lastFailedJob: {
      id: string;
      finishedAt: string | null;
      lastError: string | null;
      videoAssetId: string;
    } | null;
    stuckRunning: Array<{ id: string; videoAssetId: string; startedAt: string | null; attempts: number }>;
    recentJobs: Array<Record<string, unknown>>;
    failedJobs: Array<Record<string, unknown>>;
  };
  lessonsByProvider: Array<{ provider: string; count: number }>;
  queue: {
    available: boolean;
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  };
};

export async function fetchAdminVodOpsOverview() {
  return adminFetch<VodOpsOverview>("/admin/vod-ops/overview");
}

export async function fetchAdminVodOpsEvents(qs = "") {
  return adminFetch<{
    range: { from: string; to: string };
    items: Array<Record<string, unknown>>;
    nextCursor: string | null;
  }>(`/admin/vod-ops/events${qs}`);
}

export async function fetchAdminVodOpsCourse(idOrSlug: string) {
  return adminFetch<Record<string, unknown>>(
    `/admin/vod-ops/courses/${encodeURIComponent(idOrSlug)}`,
  );
}

export type VodAssetListItem = {
  id: string;
  courseId: string;
  lessonId: string | null;
  status: string;
  originalFilename: string | null;
  byteSize: number | null;
  durationSeconds: number | null;
  storageBackend: string;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  course: { id: string; slug: string; title: string; offerKind: string };
  lesson: {
    id: string;
    title: string;
    playbackProvider: string;
  } | null;
};

export async function fetchAdminVodAssets(params?: {
  q?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  const suffix = qs.toString();
  return adminFetch<{
    items: VodAssetListItem[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  }>(`/admin/vod-ops/assets${suffix ? `?${suffix}` : ""}`);
}

export async function fetchAdminVodJobs(params?: {
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  const suffix = qs.toString();
  return adminFetch<{
    items: Array<Record<string, unknown>>;
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  }>(`/admin/vod-ops/jobs${suffix ? `?${suffix}` : ""}`);
}

export async function fetchAdminVodMigrationInventory(params?: {
  courseSlug?: string;
  courseId?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.courseSlug) qs.set("courseSlug", params.courseSlug);
  if (params?.courseId) qs.set("courseId", params.courseId);
  const suffix = qs.toString();
  return adminFetch<{
    generatedAt: string;
    mediaUploadRoot?: string;
    counts: Record<string, number>;
    lessons: Array<{
      lessonId: string;
      title: string;
      courseId: string;
      courseSlug: string;
      courseTitle: string;
      offerKind: string;
      reviewStatus: string;
      playbackProvider: string;
      legacyVideoAsset: string | null;
      legacyFileExists: boolean;
      activeVideoAssetId: string | null;
      dxAssetStatus: string | null;
      dxReady: boolean;
      bucket: string;
      cutoverEligible: boolean;
      notes: string | null;
    }>;
    policy: Record<string, unknown>;
  }>(`/admin/vod-migration/inventory${suffix ? `?${suffix}` : ""}`);
}

export type AdminSeoOverview = {
  courses: number;
  articles: number;
  coursesMissingMeta: number;
  articlesMissingMeta: number;
  publishedNoIndex: number;
  sitemapPath: string;
  robotsPath: string;
};

export type AdminSeoContentAuditRow = {
  id: string;
  title: string;
  slug: string;
  href: string;
  score: number;
  critical: number;
};

export async function fetchAdminSeoOverview() {
  return adminFetch<AdminSeoOverview>("/admin/seo/overview");
}

export async function fetchAdminSeoContentAudit() {
  return adminFetch<{
    courses: AdminSeoContentAuditRow[];
    articles: AdminSeoContentAuditRow[];
  }>("/admin/seo/content-audit");
}

export async function fetchAdminSeoAiStatus() {
  return adminFetch<{ configured: boolean; provider: string }>(
    "/admin/seo/ai-status",
  );
}

export async function fetchAdminSeoGoogleStatus() {
  return adminFetch<{
    code: string;
    message: string;
    credentialsPresent: boolean;
    connected: boolean;
    metrics: null;
    lastSyncAt?: string | null;
    lastSyncError?: string | null;
    property?: string | null;
  }>("/admin/seo/google/status");
}

export async function fetchAdminSecuritySummary() {
  return adminFetch<{ days: number; counts: Record<string, number> }>(
    "/admin/security/summary",
  );
}

export type AdminSettingsOverview = {
  generatedAt: string;
  totals: {
    settings: number;
    configured: number;
    missing: number;
    secrets: number;
    editable: number;
  };
  categories: Array<{
    id: string;
    label: string;
    description: string;
    total: number;
    configured: number;
    missing: number;
  }>;
  integrations: Record<string, unknown>;
};

export async function fetchAdminSettingsOverview() {
  return adminFetch<AdminSettingsOverview>("/admin/settings");
}

export type AdminIntegrationRow = {
  provider: string;
  credentialsStatus: string;
  secretMasked: string | null;
  lastTestedAt: string | null;
  lastError: string | null;
  oauthConnected?: boolean;
};

export async function fetchAdminIntegrations() {
  return adminFetch<AdminIntegrationRow[]>("/admin/integrations");
}

export async function fetchOperationalDiagnostics() {
  return adminFetch<{ payments: { limit: number; rows: Array<{ orderId: string; state: string; recovery: string }> }; telemetry: { persistenceFailures: number; retentionFailures: number; lastFailureAt: string | null; scope: string; crossServiceCoverage: string }; trustedEdgeConfigured: boolean; proxyDeploymentVerified: boolean }>("/admin/diagnostics");
}
