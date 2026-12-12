export interface JsonLdValidationResult {
  valid: boolean;
  errors: string[];
}

export function buildWebSiteJsonLd(input: {
  siteName: string;
  siteUrl: string;
  description?: string;
}) {
  const cleanUrl = input.siteUrl.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: input.siteName,
    url: cleanUrl,
    ...(input.description ? { description: input.description } : {}),
    potentialAction: {
      "@type": "SearchAction",
      target: `${cleanUrl}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildOrganizationJsonLd(input: {
  name: string;
  url: string;
  logoUrl?: string;
  sameAs?: string[];
}) {
  const cleanUrl = input.url.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: input.name,
    url: cleanUrl,
    ...(input.logoUrl ? { logo: input.logoUrl } : {}),
    ...(input.sameAs && input.sameAs.length > 0 ? { sameAs: input.sameAs } : {}),
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; itemUrl: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((entry, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: entry.name,
      item: entry.itemUrl,
    })),
  };
}

export function buildArticleJsonLd(input: {
  headline: string;
  description: string;
  url: string;
  datePublished: string;
  dateModified: string;
  authorName: string;
  authorUrl?: string;
  publisherName: string;
  publisherLogoUrl?: string;
  imageUrl?: string;
  keywords?: string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.headline,
    description: input.description,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": input.url,
    },
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    author: {
      "@type": "Person",
      name: input.authorName,
      ...(input.authorUrl ? { url: input.authorUrl } : {}),
    },
    publisher: {
      "@type": "Organization",
      name: input.publisherName,
      ...(input.publisherLogoUrl ? { logo: { "@type": "ImageObject", url: input.publisherLogoUrl } } : {}),
    },
    ...(input.imageUrl ? { image: [input.imageUrl] } : {}),
    ...(input.keywords && input.keywords.length > 0 ? { keywords: input.keywords.join(", ") } : {}),
  };
}

export function validateJsonLdObject(payload: Record<string, unknown>): JsonLdValidationResult {
  const errors: string[] = [];
  if (payload["@context"] !== "https://schema.org") {
    errors.push('Missing or invalid "@context" (must be "https://schema.org").');
  }
  const type = payload["@type"];
  if (typeof type !== "string" || !type) {
    errors.push('Missing "@type" string.');
    return { valid: false, errors };
  }

  if (type === "Article") {
    if (!payload.headline) errors.push("Article requires headline.");
    if (!payload.datePublished) errors.push("Article requires datePublished.");
    if (!payload.author) errors.push("Article requires author.");
  } else if (type === "BreadcrumbList") {
    if (!Array.isArray(payload.itemListElement) || payload.itemListElement.length === 0) {
      errors.push("BreadcrumbList requires non-empty itemListElement array.");
    }
  } else if (type === "WebSite" || type === "Organization") {
    if (!payload.name) errors.push(`${type} requires name.`);
    if (!payload.url) errors.push(`${type} requires url.`);
  }

  return { valid: errors.length === 0, errors };
}
