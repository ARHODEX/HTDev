import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import {
  DisinabBadge,
  DisinabFacts,
  DisinabMark,
  DisinabPlate,
} from "../../../components/disinab";
import {
  fetchPaths,
  fetchPathsPageCms,
} from "../../../lib/catalog";
import { buildPageMetadata } from "../../../lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const page = await fetchPathsPageCms();
  return buildPageMetadata({
    title: page.seoTitle?.trim() || page.title,
    description:
      page.seoDescription?.trim() ||
      page.lead?.trim() ||
      "ترتیب پیشنهادی دوره‌های DXCode.",
    path: "/paths",
  });
}

export default async function PathsPage() {
  const [page, listed] = await Promise.all([
    fetchPathsPageCms(),
    fetchPaths(),
  ]);

  return (
    <div className="paths disinab-paths">
      <DisinabPlate
        className="disinab-paths__mast"
        aria-labelledby="paths-title"
      >
        <nav className="crumbs disinab-paths__crumbs" aria-label="مسیر">
          <Link href="/">خانه</Link>
          <span aria-hidden="true">/</span>
          <span>نقشهٔ راه</span>
        </nav>

        <div className="disinab-paths__intro">
          <DisinabMark>DX</DisinabMark>
          <p className="disinab__brand">نقشهٔ راه DXCode</p>
          <div className="disinab-paths__title-row">
            <h1 id="paths-title">
              {page.title}{" "}
              <span className="dx-wordmark dx-wordmark--inline">DXCode</span>
            </h1>
            {listed.length > 0 ? (
              <DisinabBadge>
                {listed.length.toLocaleString("fa-IR")} مسیر
              </DisinabBadge>
            ) : null}
          </div>
          {page.lead ? <p className="disinab__line">{page.lead}</p> : null}
          <DisinabFacts
            items={[
              {
                label: "مسیرها",
                value: listed.length.toLocaleString("fa-IR"),
              },
              {
                label: "مدل",
                value: "ترتیب پیشنهادی",
                hint: true,
              },
            ]}
          />
        </div>
      </DisinabPlate>

      <DisinabPlate
        className="disinab-paths__feed"
        aura={false}
        as="section"
        aria-label="فهرست مسیرها"
      >
        {listed.length === 0 ? (
          <p className="disinab__line disinab-paths__empty">
            مسیر منتشرشده‌ای در دسترس نیست.
          </p>
        ) : (
          <ul className="disinab-paths__stack">
            {listed.map((path, index) => (
              <li
                key={path.id}
                style={{ "--path-i": index } as CSSProperties}
              >
                <article className="disinab-paths__card">
                  <div className="disinab-paths__body">
                    <p className="disinab-paths__kicker">نقشهٔ یادگیری</p>
                    <h2>
                      <Link href={path.href}>{path.title}</Link>
                    </h2>
                    {path.summary ? (
                      <p className="disinab-paths__summary">{path.summary}</p>
                    ) : null}
                    <Link className="disinab-paths__go" href={path.href}>
                      مشاهدهٔ مسیر
                      <span aria-hidden="true">←</span>
                    </Link>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </DisinabPlate>
    </div>
  );
}
