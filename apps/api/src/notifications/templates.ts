import { NotificationEventType } from "@zharfa/database";

export type TemplateContext = {
  displayName?: string;
  subject?: string;
  courseTitle?: string;
  ticketId?: string;
  statusLabel?: string;
  orderId?: string;
  detail?: string;
};

export type RenderedTemplate = {
  templateKey: string;
  title: string;
  body: string;
  emailSubject: string;
  emailBody: string;
  smsBody: string;
};

const TEMPLATES: Record<
  NotificationEventType,
  (ctx: TemplateContext) => Omit<RenderedTemplate, "templateKey">
> = {
  [NotificationEventType.USER_REGISTERED]: (ctx) => ({
    title: "خوش آمدید به DXCode",
    body: `${ctx.displayName ?? "کاربر"} عزیز، ثبت‌نام شما انجام شد.`,
    emailSubject: "ثبت‌نام در DXCode",
    emailBody: `سلام ${ctx.displayName ?? ""},\n\nحساب شما در DXCode ساخته شد. از پنل دانشجو می‌توانید دوره‌ها را ببینید.`,
    smsBody: `DXCode: ثبت‌نام ${ctx.displayName ?? "شما"} موفق بود.`,
  }),
  [NotificationEventType.ORDER_PAID]: (ctx) => ({
    title: "پرداخت تأیید شد",
    body: `پرداخت سفارش${ctx.courseTitle ? ` «${ctx.courseTitle}»` : ""} تأیید شد.`,
    emailSubject: "تأیید پرداخت DXCode",
    emailBody: `پرداخت شما${ctx.courseTitle ? ` برای دوره «${ctx.courseTitle}»` : ""} پس از verify درگاه تأیید شد.${ctx.orderId ? `\nشناسه سفارش: ${ctx.orderId}` : ""}`,
    smsBody: `DXCode: پرداخت تأیید شد${ctx.courseTitle ? ` — ${ctx.courseTitle}` : ""}.`,
  }),
  [NotificationEventType.ORDER_FAILED]: (ctx) => ({
    title: "پرداخت ناموفق",
    body: `پرداخت سفارش${ctx.courseTitle ? ` «${ctx.courseTitle}»` : ""} ناموفق بود.`,
    emailSubject: "پرداخت ناموفق DXCode",
    emailBody: `پرداخت شما تکمیل نشد.${ctx.detail ? `\n${ctx.detail}` : ""}\nمی‌توانید دوباره از صفحه دوره تلاش کنید.`,
    smsBody: `DXCode: پرداخت ناموفق بود.`,
  }),
  [NotificationEventType.ACCESS_PROVISIONED]: (ctx) => ({
    title: "دسترسی دوره آماده شد",
    body: `لایسنس اسپات‌پلیر${ctx.courseTitle ? ` برای «${ctx.courseTitle}»` : ""} صادر شد.`,
    emailSubject: "صدور لایسنس اسپات‌پلیر",
    emailBody: `لایسنس دوره${ctx.courseTitle ? ` «${ctx.courseTitle}»` : ""} پس از پاسخ اسپات‌پلیر صادر شد. از پنل → دسترسی دوره‌ها کلید را ببینید.`,
    smsBody: `DXCode: لایسنس دوره آماده شد.`,
  }),
  [NotificationEventType.ACCESS_PROVISION_FAILED]: (ctx) => ({
    title: "صدور لایسنس ناموفق",
    body: `صدور لایسنس${ctx.courseTitle ? ` «${ctx.courseTitle}»` : ""} ناموفق بود.`,
    emailSubject: "خطا در صدور لایسنس",
    emailBody: `درخواست لایسنس اسپات‌پلیر ناموفق ماند.${ctx.detail ? `\n${ctx.detail}` : ""}\nپرداخت در صورت انجام‌شده محفوظ است؛ پشتیبانی پیگیری می‌کند.`,
    smsBody: `DXCode: صدور لایسنس ناموفق — پشتیبانی پیگیری می‌کند.`,
  }),
  [NotificationEventType.TICKET_CREATED]: (ctx) => ({
    title: "تیکت ثبت شد",
    body: `تیکت «${ctx.subject ?? "پشتیبانی"}» ثبت شد.`,
    emailSubject: "ثبت تیکت پشتیبانی DXCode",
    emailBody: `تیکت شما با موضوع «${ctx.subject ?? ""}» ثبت شد.${ctx.ticketId ? `\nشناسه: ${ctx.ticketId}` : ""}`,
    smsBody: `DXCode: تیکت پشتیبانی ثبت شد.`,
  }),
  [NotificationEventType.TICKET_REPLY]: (ctx) => ({
    title: "پاسخ جدید تیکت",
    body: `پاسخ جدیدی برای تیکت «${ctx.subject ?? "پشتیبانی"}» ثبت شد.`,
    emailSubject: "پاسخ تیکت پشتیبانی",
    emailBody: `پاسخ جدیدی روی تیکت «${ctx.subject ?? ""}» ثبت شد. از پنل → پشتیبانی مشاهده کنید.`,
    smsBody: `DXCode: پاسخ جدید روی تیکت شما.`,
  }),
  [NotificationEventType.TICKET_STATUS_CHANGED]: (ctx) => ({
    title: "وضعیت تیکت تغییر کرد",
    body: `وضعیت تیکت «${ctx.subject ?? ""}» به ${ctx.statusLabel ?? "جدید"} تغییر کرد.`,
    emailSubject: "تغییر وضعیت تیکت",
    emailBody: `وضعیت تیکت «${ctx.subject ?? ""}» به «${ctx.statusLabel ?? ""}» تغییر کرد.`,
    smsBody: `DXCode: وضعیت تیکت → ${ctx.statusLabel ?? ""}`,
  }),
  [NotificationEventType.SECURITY_RECOVERY_REQUESTED]: (ctx) => ({
    title: "درخواست بازیابی رمز",
    body: "درخواست بازیابی رمز عبور برای حساب شما ثبت شد.",
    emailSubject: "درخواست بازیابی رمز DXCode",
    emailBody: `اگر این درخواست از طرف شما نبوده، رمز را تغییر دهید و با پشتیبانی تماس بگیرید.${ctx.detail ? `\n${ctx.detail}` : ""}`,
    smsBody: `DXCode: درخواست بازیابی رمز ثبت شد.`,
  }),
  [NotificationEventType.SECURITY_PASSWORD_CHANGED]: (_ctx) => ({
    title: "رمز عبور تغییر کرد",
    body: "رمز عبور حساب شما با موفقیت تغییر کرد.",
    emailSubject: "تغییر رمز عبور DXCode",
    emailBody: `رمز عبور حساب شما تغییر کرد. اگر این کار را شما انجام نداده‌اید فوراً بازیابی را دوباره اجرا کنید.`,
    smsBody: `DXCode: رمز عبور تغییر کرد.`,
  }),
  [NotificationEventType.INSTRUCTOR_ASSIGNED]: (ctx) => ({
    title: "اختصاص دوره",
    body: `دوره${ctx.courseTitle ? ` «${ctx.courseTitle}»` : ""} به شما اختصاص یافت.`,
    emailSubject: "اختصاص دوره به مدرس",
    emailBody: `یک دوره${ctx.courseTitle ? ` («${ctx.courseTitle}»)` : ""} به پروفایل مدرس شما متصل شد.`,
    smsBody: `DXCode: دوره جدیدی به شما اختصاص یافت.`,
  }),
  [NotificationEventType.INSTRUCTOR_COMMISSION_CHANGED]: (ctx) => ({
    title: "تغییر کمیسیون",
    body: "نرخ کمیسیون پروفایل شما به‌روز شد و فقط روی فروش‌های بعدی اعمال می‌شود.",
    emailSubject: "به‌روزرسانی کمیسیون مدرس",
    emailBody: `نرخ کمیسیون شما تغییر کرد.${ctx.detail ? `\n${ctx.detail}` : ""}\nفروش‌های قبلی با snapshot قبلی باقی می‌مانند.`,
    smsBody: `DXCode: کمیسیون مدرس به‌روز شد.`,
  }),
  [NotificationEventType.INSTRUCTOR_EARNING]: (ctx) => ({
    title: "درآمد جدید",
    body: `سهم شما از فروش${ctx.courseTitle ? ` «${ctx.courseTitle}»` : ""} به کیف پول اضافه شد.`,
    emailSubject: "درآمد مدرس",
    emailBody: `یک ردیف درآمد در دفترکل ثبت شد.${ctx.orderId ? `\nسفارش: ${ctx.orderId}` : ""}`,
    smsBody: `DXCode: درآمد جدید در کیف پول مدرس.`,
  }),
  [NotificationEventType.INSTRUCTOR_REFUND_ADJUSTMENT]: (ctx) => ({
    title: "اصلاح بازپرداخت",
    body: "به‌خاطر بازپرداخت سفارش، موجودی کیف پول اصلاح شد.",
    emailSubject: "اصلاح کیف پول بابت Refund",
    emailBody: `یک سند اصلاحی REFUND در دفترکل ثبت شد.${ctx.orderId ? `\nسفارش: ${ctx.orderId}` : ""}\nتوجه: بازگشت وجه از درگاه پرداخت پیاده‌سازی نشده است.`,
    smsBody: `DXCode: اصلاح موجودی بابت بازپرداخت.`,
  }),
  [NotificationEventType.INSTRUCTOR_WITHDRAWAL_SUBMITTED]: (_ctx) => ({
    title: "درخواست برداشت ثبت شد",
    body: "موجودی به‌صورت رزرو از موجودی قابل برداشت کسر شد.",
    emailSubject: "درخواست برداشت مدرس",
    emailBody: `درخواست برداشت ثبت و موجودی رزرو شد. تأیید مالک به‌معنی پرداخت نیست.`,
    smsBody: `DXCode: درخواست برداشت ثبت شد.`,
  }),
  [NotificationEventType.INSTRUCTOR_WITHDRAWAL_APPROVED]: (_ctx) => ({
    title: "برداشت تأیید شد",
    body: "درخواست برداشت تأیید شد؛ پرداخت پس از ثبت انتقال بانکی انجام می‌شود.",
    emailSubject: "تأیید درخواست برداشت",
    emailBody: `مالک درخواست برداشت را تأیید کرد. تا ثبت reference انتقال، وضعیت PAID نیست.`,
    smsBody: `DXCode: برداشت تأیید شد (هنوز پرداخت نشده).`,
  }),
  [NotificationEventType.INSTRUCTOR_WITHDRAWAL_REJECTED]: (ctx) => ({
    title: "برداشت رد شد",
    body: "درخواست برداشت رد و مبلغ رزرو آزاد شد.",
    emailSubject: "رد درخواست برداشت",
    emailBody: `درخواست برداشت رد شد و موجودی رزرو به قابل‌برداشت برگشت.${ctx.detail ? `\n${ctx.detail}` : ""}`,
    smsBody: `DXCode: درخواست برداشت رد شد.`,
  }),
  [NotificationEventType.INSTRUCTOR_WITHDRAWAL_PAID]: (ctx) => ({
    title: "برداشت پرداخت شد",
    body: "انتقال بانکی ثبت و برداشت نهایی شد.",
    emailSubject: "پرداخت برداشت مدرس",
    emailBody: `برداشت با ثبت reference انتقال به وضعیت PAID رسید.${ctx.detail ? `\n${ctx.detail}` : ""}`,
    smsBody: `DXCode: برداشت پرداخت شد.`,
  }),
  [NotificationEventType.INSTRUCTOR_SESSION_SUBMITTED]: (ctx) => ({
    title: "جلسه برای بازبینی ارسال شد",
    body: `جلسه${ctx.courseTitle ? ` در «${ctx.courseTitle}»` : ""} در صف بازبینی است.`,
    emailSubject: "ارسال جلسه برای بازبینی",
    emailBody: `جلسه برای تأیید مالک ارسال شد.`,
    smsBody: `DXCode: جلسه برای بازبینی ارسال شد.`,
  }),
  [NotificationEventType.INSTRUCTOR_SESSION_APPROVED]: (_ctx) => ({
    title: "جلسه تأیید شد",
    body: "جلسه شما تأیید شد.",
    emailSubject: "تأیید جلسه مدرس",
    emailBody: `جلسه تأیید شد.`,
    smsBody: `DXCode: جلسه تأیید شد.`,
  }),
  [NotificationEventType.INSTRUCTOR_SESSION_REJECTED]: (ctx) => ({
    title: "جلسه رد شد",
    body: "جلسه برای اصلاح برگشت داده شد.",
    emailSubject: "رد جلسه مدرس",
    emailBody: `جلسه رد شد.${ctx.detail ? `\n${ctx.detail}` : ""}`,
    smsBody: `DXCode: جلسه رد شد.`,
  }),
  [NotificationEventType.INSTRUCTOR_SESSION_PUBLISHED]: (_ctx) => ({
    title: "جلسه منتشر شد",
    body: "جلسه پس از تأیید مالک منتشر شد.",
    emailSubject: "انتشار جلسه",
    emailBody: `جلسه منتشر شد. مسیر پولی همچنان از طریق SpotPlayer است.`,
    smsBody: `DXCode: جلسه منتشر شد.`,
  }),
};

export function renderTemplate(
  eventType: NotificationEventType,
  ctx: TemplateContext = {},
): RenderedTemplate {
  const rendered = TEMPLATES[eventType](ctx);
  return {
    templateKey: `notify.${eventType.toLowerCase()}`,
    ...rendered,
  };
}

export function ticketStatusLabelFa(status: string): string {
  switch (status) {
    case "OPEN":
      return "باز";
    case "IN_PROGRESS":
      return "در حال رسیدگی";
    case "WAITING_FOR_USER":
      return "در انتظار پاسخ شما";
    case "RESOLVED":
      return "حل‌شده";
    case "CLOSED":
      return "بسته";
    default:
      return status;
  }
}
