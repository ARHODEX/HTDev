import {
  INSTRUCTOR_NAME,
  SHOW_INSTRUCTOR_NAME,
} from "./instructor-display";
import { absoluteUrl } from "./site-url";

const AUTHOR = {
  "@type": "Person" as const,
  name: INSTRUCTOR_NAME,
  url: absoluteUrl("/"),
};

const PUBLISHER = {
  "@type": "Organization" as const,
  name: "DXCode",
  url: absoluteUrl("/"),
  logo: {
    "@type": "ImageObject" as const,
    url: absoluteUrl("/icon"),
  },
};

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    ...PUBLISHER,
    description:
      "DXCode — یادگیری عمیق فناوری؛ از اولین مسئله تا تصمیم‌های مهندسی، با دوره و مسیر روشن.",
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "DXCode",
    url: absoluteUrl("/"),
    inLanguage: "fa-IR",
    publisher: PUBLISHER,
    potentialAction: {
      "@type": "SearchAction",
      target: `${absoluteUrl("/courses")}?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(
  items: Array<{ name: string; path: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function courseJsonLd(input: {
  name: string;
  description: string;
  url: string;
  image?: string | null;
  instructorName?: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: input.name,
    description: input.description,
    inLanguage: "fa",
    url: input.url,
    image: input.image ?? undefined,
    provider: PUBLISHER,
    ...(input.instructorName
      ? {
          instructor: {
            "@type": "Person",
            name: input.instructorName,
          },
        }
      : {}),
  };
}

export function articleJsonLd(input: {
  headline: string;
  description: string;
  url: string;
  datePublished?: string | null;
  dateModified?: string | null;
  image?: string | null;
  readingMinutes?: number | null;
  wordCount?: number | null;
  articleSection?: string;
  keywords?: string[];
  about?: Array<{ name: string; url: string }>;
}) {
  const image = input.image
    ? input.image.startsWith("http")
      ? input.image
      : absoluteUrl(input.image)
    : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: input.headline,
    description: input.description,
    inLanguage: "fa-IR",
    isAccessibleForFree: true,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": input.url,
    },
    url: input.url,
    datePublished: input.datePublished ?? undefined,
    dateModified: input.dateModified ?? input.datePublished ?? undefined,
    image: image
      ? {
          "@type": "ImageObject",
          url: image,
        }
      : undefined,
    author: SHOW_INSTRUCTOR_NAME ? AUTHOR : PUBLISHER,
    publisher: PUBLISHER,
    articleSection: input.articleSection ?? "مقالات",
    keywords:
      input.keywords && input.keywords.length > 0
        ? input.keywords.join(", ")
        : undefined,
    about:
      input.about && input.about.length > 0
        ? input.about.map((item) => ({
            "@type": "Thing",
            name: item.name,
            url: absoluteUrl(item.url),
          }))
        : undefined,
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: [
        ".disinab-article__intro h1",
        ".disinab-article__intro .disinab__line",
      ],
    },
    timeRequired:
      input.readingMinutes && input.readingMinutes > 0
        ? `PT${Math.round(input.readingMinutes)}M`
        : undefined,
    wordCount: input.wordCount ?? undefined,
    isPartOf: {
      "@type": "Blog",
      name: "مقالات DXCode",
      url: absoluteUrl("/journal"),
    },
  };
}

export function faqPageJsonLd(input: {
  url: string;
  items: Array<{ question: string; answer: string }>;
}) {
  if (input.items.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: input.items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
    url: input.url,
  };
}

export function collectionPageJsonLd(input: {
  name: string;
  description: string;
  url: string;
  items: Array<{ name: string; url: string }>;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: input.url,
    inLanguage: "fa-IR",
    isPartOf: {
      "@type": "WebSite",
      name: "DXCode",
      url: absoluteUrl("/"),
    },
    mainEntity:
      input.items.length > 0
        ? {
            "@type": "ItemList",
            itemListElement: input.items.map((item, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: item.name,
              url: item.url,
            })),
          }
        : undefined,
  };
}

export function topicPageGraph(input: {
  name: string;
  description: string;
  path: string;
  breadcrumbs: Array<{ name: string; path: string }>;
  items: Array<{ name: string; url: string }>;
}) {
  const url = absoluteUrl(input.path);
  const crumbs = breadcrumbJsonLd(input.breadcrumbs);
  const collection = collectionPageJsonLd({
    name: input.name,
    description: input.description,
    url,
    items: input.items,
  });
  const { "@context": _c1, ...crumbNode } = crumbs;
  const { "@context": _c2, ...collectionNode } = collection;

  return {
    "@context": "https://schema.org",
    "@graph": [crumbNode, collectionNode],
  };
}

export function articlePageGraph(input: {
  headline: string;
  description: string;
  path: string;
  datePublished?: string | null;
  dateModified?: string | null;
  image?: string | null;
  readingMinutes?: number | null;
  wordCount?: number | null;
  articleSection?: string;
  keywords?: string[];
  about?: Array<{ name: string; url: string }>;
  faqs?: Array<{ question: string; answer: string }>;
  toc?: Array<{ name: string; url: string }>;
}) {
  const url = absoluteUrl(input.path);
  const crumbs = breadcrumbJsonLd([
    { name: "خانه", path: "/" },
    { name: "مقالات", path: "/journal" },
    ...(input.about?.[0]
      ? [{ name: input.about[0].name, path: input.about[0].url }]
      : []),
    { name: input.headline, path: input.path },
  ]);
  const post = articleJsonLd({
    ...input,
    url,
  });
  const faq = faqPageJsonLd({
    url,
    items: input.faqs ?? [],
  });
  const { "@context": _c1, ...crumbRest } = crumbs;
  const crumbNode = { "@id": `${url}#breadcrumb`, ...crumbRest };
  const { "@context": _c2, ...postNode } = post;
  const faqNode = faq
    ? (() => {
        const { "@context": _c3, ...rest } = faq;
        return rest;
      })()
    : null;

  return {
    "@context": "https://schema.org",
    "@graph": [
      crumbNode,
      postNode,
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: input.headline,
        description: input.description,
        inLanguage: "fa-IR",
        isPartOf: {
          "@type": "WebSite",
          name: "DXCode",
          url: absoluteUrl("/"),
        },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        primaryImageOfPage: input.image
          ? {
              "@type": "ImageObject",
              url: input.image.startsWith("http")
                ? input.image
                : absoluteUrl(input.image),
            }
          : undefined,
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: [
            ".disinab-article__intro h1",
            ".disinab-article__intro .disinab__line",
          ],
        },
      },
      ...(input.toc && input.toc.length > 0
        ? [
            {
              "@type": "ItemList",
              "@id": `${url}#toc`,
              name: "فهرست مطالب",
              itemListElement: input.toc.map((item, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: item.name,
                url: item.url,
              })),
            },
          ]
        : []),
      ...(faqNode ? [faqNode] : []),
    ],
  };
}
