import { Suspense } from "react";
import { AnalyticsBeacon } from "../../components/analytics-beacon";
import { SiteChrome } from "../../components/site-chrome";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SiteChrome>
      <Suspense fallback={null}>
        <AnalyticsBeacon />
      </Suspense>
      {children}
    </SiteChrome>
  );
}
