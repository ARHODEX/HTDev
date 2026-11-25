import type { Metadata } from "next";
import { Button } from "@zharfa/ui";
import { BrandText } from "../../../components/brand-text";
import { adminAppAbsoluteUrl } from "../../../lib/admin-app-url";
import { privateMetadata } from "../../../lib/seo";

export const metadata: Metadata = privateMetadata("تعمیرات");

export default function MaintenancePage() {
  const adminSignIn = adminAppAbsoluteUrl("/signin");

  return (
    <article className="editorial">
      <p className="editorial__eyebrow">تعمیرات</p>
      <h1>
        <BrandText>DXCode موقتاً در دسترس نیست</BrandText>
      </h1>
      <p className="editorial__lead">
        صفحه عمومی در حالت تعمیر است. اگر مدیر هستید، از ورود به پنل مدیریت
        ادامه دهید. خرید و کاتالوگ بعد از برداشتن این حالت برمی‌گردند.
      </p>
      <div className="editorial__actions">
        <Button href={adminSignIn} variant="secondary">
          ورود مدیر
        </Button>
      </div>
    </article>
  );
}
