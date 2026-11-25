"use client";

import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";
import { useRouter } from "@/i18n/navigation";
import { FormEvent, useState } from "react";
import { DxcFormNotice } from "./form-notice";

export type HomeCmsInitial = {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementHref: string;
  announcementCtaLabel: string;
};

export function HomeCmsForm({ initial }: { initial: HomeCmsInitial }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  function patch(p: Partial<HomeCmsInitial>) {
    setValues((v) => ({ ...v, ...p }));
    setSaved(false);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authFetch("/api/admin/cms/home", {
        method: "PATCH",
        body: JSON.stringify({
          heroEyebrow: values.heroEyebrow.trim() || null,
          heroTitle: values.heroTitle.trim(),
          heroSubtitle: values.heroSubtitle.trim() || null,
          primaryCtaLabel: values.primaryCtaLabel.trim() || null,
          primaryCtaHref: values.primaryCtaHref.trim() || null,
          secondaryCtaLabel: values.secondaryCtaLabel.trim() || null,
          secondaryCtaHref: values.secondaryCtaHref.trim() || null,
          announcementEnabled: values.announcementEnabled,
          announcementText: values.announcementText.trim() || null,
          announcementHref: values.announcementHref.trim() || null,
          announcementCtaLabel: values.announcementCtaLabel.trim() || null,
        }),
      });
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      {saved ? (
        <DxcFormNotice tone="success" title="محتوای خانه ذخیره شد." />
      ) : null}
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel>عنوان هیرو</FieldLabel>
          <Input
            value={values.heroTitle}
            onChange={(e) => patch({ heroTitle: e.target.value })}
            required
          />
        </Field>
        <Field>
          <FieldLabel>ابرو</FieldLabel>
          <Input
            value={values.heroEyebrow}
            onChange={(e) => patch({ heroEyebrow: e.target.value })}
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>زیرعنوان</FieldLabel>
          <Textarea
            rows={3}
            value={values.heroSubtitle}
            onChange={(e) => patch({ heroSubtitle: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>CTA اصلی</FieldLabel>
          <Input
            value={values.primaryCtaLabel}
            onChange={(e) => patch({ primaryCtaLabel: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>لینک CTA اصلی</FieldLabel>
          <Input
            dir="ltr"
            value={values.primaryCtaHref}
            onChange={(e) => patch({ primaryCtaHref: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>CTA فرعی</FieldLabel>
          <Input
            value={values.secondaryCtaLabel}
            onChange={(e) => patch({ secondaryCtaLabel: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>لینک CTA فرعی</FieldLabel>
          <Input
            dir="ltr"
            value={values.secondaryCtaHref}
            onChange={(e) => patch({ secondaryCtaHref: e.target.value })}
          />
        </Field>
        <Field className="sm:col-span-2">
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={values.announcementEnabled}
              onChange={(e) => patch({ announcementEnabled: e.target.checked })}
            />
            نمایش اطلاعیه بالای صفحهٔ اصلی
          </label>
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>متن اطلاعیه</FieldLabel>
          <Textarea
            rows={2}
            value={values.announcementText}
            onChange={(e) => patch({ announcementText: e.target.value })}
          />
        </Field>
      </FieldGroup>
      <Button type="submit" disabled={loading}>
        {loading ? "در حال ذخیره…" : "ذخیرهٔ خانه"}
      </Button>
    </form>
  );
}

export type PathsCmsInitial = {
  title: string;
  lead: string;
  seoTitle: string;
  seoDescription: string;
};

export function PathsCmsForm({ initial }: { initial: PathsCmsInitial }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authFetch("/api/admin/cms/paths", {
        method: "PATCH",
        body: JSON.stringify({
          title: values.title.trim(),
          lead: values.lead.trim() || null,
          seoTitle: values.seoTitle.trim() || null,
          seoDescription: values.seoDescription.trim() || null,
        }),
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      <FieldGroup className="grid gap-4">
        <Field>
          <FieldLabel>عنوان</FieldLabel>
          <Input
            value={values.title}
            onChange={(e) => setValues({ ...values, title: e.target.value })}
            required
          />
        </Field>
        <Field>
          <FieldLabel>متن معرفی</FieldLabel>
          <Textarea
            rows={3}
            value={values.lead}
            onChange={(e) => setValues({ ...values, lead: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>عنوان سئو</FieldLabel>
          <Input
            value={values.seoTitle}
            onChange={(e) => setValues({ ...values, seoTitle: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>توضیح سئو</FieldLabel>
          <Textarea
            rows={2}
            value={values.seoDescription}
            onChange={(e) =>
              setValues({ ...values, seoDescription: e.target.value })
            }
          />
        </Field>
      </FieldGroup>
      <Button type="submit" disabled={loading}>
        ذخیرهٔ مسیرها
      </Button>
    </form>
  );
}

type ChromeLink = { href: string; label: string; match?: string };
type ChromeGroup = { label: string; links: ChromeLink[] };

export type FooterCmsInitial = {
  brandName: string;
  brandTagline: string;
  footerBlurb: string;
  headerLinksText: string;
  footerGroupsText: string;
  guestCtaLabel: string;
  guestCtaHref: string;
  showCart: boolean;
};

function linksToText(links: ChromeLink[]) {
  return links
    .map(
      (l) =>
        `${l.label}|${l.href}${l.match && l.match !== l.href ? `|${l.match}` : ""}`,
    )
    .join("\n");
}

function textToLinks(text: string): ChromeLink[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, href, match] = line.split("|").map((p) => p.trim());
      return { label: label || "", href: href || "", match: match || href || "" };
    })
    .filter((l) => l.label && l.href);
}

function groupsToText(groups: ChromeGroup[]) {
  return groups
    .map((g) => {
      const body = g.links.map((l) => `  ${l.label}|${l.href}`).join("\n");
      return `# ${g.label}\n${body}`;
    })
    .join("\n\n");
}

function textToGroups(text: string): ChromeGroup[] {
  const groups: ChromeGroup[] = [];
  let current: ChromeGroup | null = null;
  for (const raw of text.split("\n")) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("#")) {
      if (current && current.links.length) groups.push(current);
      current = { label: trimmed.replace(/^#\s*/, "").trim(), links: [] };
      continue;
    }
    if (!current) current = { label: "منو", links: [] };
    const [label, href] = trimmed.replace(/^\s+/, "").split("|").map((p) => p.trim());
    if (label && href) current.links.push({ label, href });
  }
  if (current && current.links.length) groups.push(current);
  return groups;
}

export function footerInitialFromApi(data: {
  brandName: string;
  brandTagline: string;
  footerBlurb: string;
  headerLinks: ChromeLink[];
  footerGroups: ChromeGroup[];
  guestCtaLabel: string;
  guestCtaHref: string;
  showCart: boolean;
}): FooterCmsInitial {
  return {
    brandName: data.brandName,
    brandTagline: data.brandTagline,
    footerBlurb: data.footerBlurb,
    headerLinksText: linksToText(data.headerLinks),
    footerGroupsText: groupsToText(data.footerGroups),
    guestCtaLabel: data.guestCtaLabel,
    guestCtaHref: data.guestCtaHref,
    showCart: data.showCart,
  };
}

export function FooterCmsForm({
  data,
}: {
  data: Parameters<typeof footerInitialFromApi>[0];
}) {
  const router = useRouter();
  const [values, setValues] = useState(() => footerInitialFromApi(data));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authFetch("/api/admin/cms/footer", {
        method: "PATCH",
        body: JSON.stringify({
          brandName: values.brandName.trim(),
          brandTagline: values.brandTagline.trim(),
          footerBlurb: values.footerBlurb.trim(),
          headerLinks: textToLinks(values.headerLinksText),
          footerGroups: textToGroups(values.footerGroupsText),
          guestCtaLabel: values.guestCtaLabel.trim(),
          guestCtaHref: values.guestCtaHref.trim(),
          showCart: values.showCart,
        }),
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel>نام برند</FieldLabel>
          <Input
            value={values.brandName}
            onChange={(e) => setValues({ ...values, brandName: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>شعار</FieldLabel>
          <Input
            value={values.brandTagline}
            onChange={(e) =>
              setValues({ ...values, brandTagline: e.target.value })
            }
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>توضیح فوتر</FieldLabel>
          <Textarea
            rows={2}
            value={values.footerBlurb}
            onChange={(e) => setValues({ ...values, footerBlurb: e.target.value })}
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>لینک‌های هدر (label|href)</FieldLabel>
          <Textarea
            dir="ltr"
            rows={4}
            value={values.headerLinksText}
            onChange={(e) =>
              setValues({ ...values, headerLinksText: e.target.value })
            }
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>گروه‌های فوتر (# عنوان + لینک‌ها)</FieldLabel>
          <Textarea
            dir="ltr"
            rows={8}
            value={values.footerGroupsText}
            onChange={(e) =>
              setValues({ ...values, footerGroupsText: e.target.value })
            }
          />
        </Field>
      </FieldGroup>
      <Button type="submit" disabled={loading}>
        ذخیرهٔ هدر/فوتر
      </Button>
    </form>
  );
}