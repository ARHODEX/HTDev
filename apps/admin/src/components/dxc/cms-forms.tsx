"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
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
  const locale = useLocale();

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
      setError(err instanceof Error ? err.message : copy(locale, "mbfa3c981250c"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      {saved ? (
        <DxcFormNotice tone="success" title={copy(locale, "m50abd024da95")} />
      ) : null}
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel>{copy(locale, "m977d6e2a3963")}</FieldLabel>
          <Input
            value={values.heroTitle}
            onChange={(e) => patch({ heroTitle: e.target.value })}
            required
          />
        </Field>
        <Field>
          <FieldLabel>{copy(locale, "mf635566db9ca")}</FieldLabel>
          <Input
            value={values.heroEyebrow}
            onChange={(e) => patch({ heroEyebrow: e.target.value })}
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>{copy(locale, "m57b8b03ddefa")}</FieldLabel>
          <Textarea
            rows={3}
            value={values.heroSubtitle}
            onChange={(e) => patch({ heroSubtitle: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>{copy(locale, "m373165dae04b")}</FieldLabel>
          <Input
            value={values.primaryCtaLabel}
            onChange={(e) => patch({ primaryCtaLabel: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>{copy(locale, "md53654633c0e")}</FieldLabel>
          <Input
            dir="ltr"
            value={values.primaryCtaHref}
            onChange={(e) => patch({ primaryCtaHref: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>{copy(locale, "m2888fd999139")}</FieldLabel>
          <Input
            value={values.secondaryCtaLabel}
            onChange={(e) => patch({ secondaryCtaLabel: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>{copy(locale, "mccb382117a64")}</FieldLabel>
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
            {copy(locale, "ma2101ae167b6")}</label>
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>{copy(locale, "m100acc7c150e")}</FieldLabel>
          <Textarea
            rows={2}
            value={values.announcementText}
            onChange={(e) => patch({ announcementText: e.target.value })}
          />
        </Field>
      </FieldGroup>
      <Button type="submit" disabled={loading}>
        {loading ? copy(locale, "m4b7554d627a3") : copy(locale, "mef9286b06a54")}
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
  const locale = useLocale();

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
      setError(err instanceof Error ? err.message : copy(locale, "mbfa3c981250c"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      <FieldGroup className="grid gap-4">
        <Field>
          <FieldLabel>{copy(locale, "m1a9bdb20dee4")}</FieldLabel>
          <Input
            value={values.title}
            onChange={(e) => setValues({ ...values, title: e.target.value })}
            required
          />
        </Field>
        <Field>
          <FieldLabel>{copy(locale, "mdb3ff4713acc")}</FieldLabel>
          <Textarea
            rows={3}
            value={values.lead}
            onChange={(e) => setValues({ ...values, lead: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>{copy(locale, "mc8019a00ebb0")}</FieldLabel>
          <Input
            value={values.seoTitle}
            onChange={(e) => setValues({ ...values, seoTitle: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>{copy(locale, "m60018f3e8bac")}</FieldLabel>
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
        {copy(locale, "mbd4f8d7019e6")}</Button>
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

function textToGroups(locale: string, text: string): ChromeGroup[] {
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
    if (!current) current = { label: copy(locale, "ma62c225eeb37"), links: [] };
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
  const locale = useLocale();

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
          footerGroups: textToGroups(locale, values.footerGroupsText),
          guestCtaLabel: values.guestCtaLabel.trim(),
          guestCtaHref: values.guestCtaHref.trim(),
          showCart: values.showCart,
        }),
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "mbfa3c981250c"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? <DxcFormNotice tone="error" title={error} /> : null}
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel>{copy(locale, "m080141f4bc08")}</FieldLabel>
          <Input
            value={values.brandName}
            onChange={(e) => setValues({ ...values, brandName: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel>{copy(locale, "mdb52a703be68")}</FieldLabel>
          <Input
            value={values.brandTagline}
            onChange={(e) =>
              setValues({ ...values, brandTagline: e.target.value })
            }
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>{copy(locale, "m696df112de7c")}</FieldLabel>
          <Textarea
            rows={2}
            value={values.footerBlurb}
            onChange={(e) => setValues({ ...values, footerBlurb: e.target.value })}
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>{copy(locale, "mac1ce98cec5b")}</FieldLabel>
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
          <FieldLabel>{copy(locale, "m80bf258e0792")}</FieldLabel>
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
        {copy(locale, "m981f70a56b99")}</Button>
    </form>
  );
}