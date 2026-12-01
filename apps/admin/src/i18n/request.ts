import { getRequestConfig } from "next-intl/server";

import { type Locale, routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = routing.locales.includes(requested as Locale)
    ? (requested as Locale)
    : routing.defaultLocale;

  const [base, enums, money, errors, seoIssues, copyCatalog] = await Promise.all([
    import(`../messages/${locale}.json`),
    import(`../messages/slices/enums.${locale}.json`),
    import(`../messages/slices/money.${locale}.json`),
    import(`../messages/slices/errors.${locale}.json`),
    import(`../messages/slices/seo-issues.${locale}.json`),
    import(`../messages/copy/${locale}.json`),
  ]);

  return {
    locale,
    messages: {
      ...base.default,
      enums: enums.default,
      money: money.default,
      errors: errors.default,
      seoIssues: seoIssues.default,
      copy: copyCatalog.default,
    },
  };
});
