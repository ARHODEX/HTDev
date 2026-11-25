import { BrandText } from "../../../components/brand-text";
import { DisinabBadge, DisinabPlate } from "../../../components/disinab";

/**
 * Fallback only if the TailAdmin rewrite is unavailable (admin process down).
 * Normal traffic is rewritten to `@zharfa/admin` before this page runs.
 */
export default function AdminMountFallbackPage() {
  return (
    <div className="disinab-not-found">
      <DisinabPlate
        className="disinab-not-found__plate"
        aria-labelledby="admin-fallback-title"
      >
        <DisinabBadge tone="muted">ادمین</DisinabBadge>
        <h1 id="admin-fallback-title">
          <BrandText>در دسترس نیست</BrandText>
        </h1>
        <p className="disinab__line">
          پنل مدیریت روی همین مبدأ (`/admin`) سرو می‌شود. اگر این پیام را
          می‌بینید، فرایند `@zharfa/admin` در دسترس نیست — با{" "}
          <span dir="ltr">pnpm --filter @zharfa/web dev</span> هر دو را با هم
          بالا بیاورید.
        </p>
      </DisinabPlate>
    </div>
  );
}
