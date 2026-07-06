import { Helmet } from "react-helmet-async";

const SITE_URL = "https://sanu.no";
const DEFAULT_OG_IMAGE = "/images/sanu-logo.png";

interface SEOProps {
  title: string;
  description: string;
  /** Path starting with "/" - e.g. "/kontakt". Defaults to "/". */
  path?: string;
  image?: string;
  /** "website" | "article" | "product" */
  ogType?: string;
  /** Tell crawlers not to index this page (admin, checkout flow, etc.) */
  noindex?: boolean;
  /** Optional JSON-LD structured data object */
  structuredData?: Record<string, unknown> | Record<string, unknown>[];
  locale?: string;
}

const toAbsoluteUrl = (value: string) => {
  if (value.startsWith("http")) return value;
  return `${SITE_URL}${value.startsWith("/") ? value : `/${value}`}`;
};

const normalizePath = (path: string) => {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return cleanPath === "/" ? cleanPath : cleanPath.replace(/\/+$/, "");
};

const SEO = ({
  title,
  description,
  path = "/",
  image = DEFAULT_OG_IMAGE,
  ogType = "website",
  noindex = false,
  structuredData,
  locale = "nb_NO",
}: SEOProps) => {
  const normalizedPath = normalizePath(path);
  const canonical = `${SITE_URL}${normalizedPath}`;
  const imageUrl = toAbsoluteUrl(image);
  const trimmedTitle = title.length > 60 ? `${title.slice(0, 57)}...` : title;
  const trimmedDescription =
    description.length > 160 ? `${description.slice(0, 157)}...` : description;

  return (
    <Helmet>
      <html lang={locale === "nb_NO" ? "no" : "en"} />
      <title>{trimmedTitle}</title>
      <meta name="description" content={trimmedDescription} />
      <link rel="canonical" href={canonical} />
      <link rel="alternate" hrefLang="nb-NO" href={canonical} />
      <link rel="alternate" hrefLang="en" href={`${canonical}?lang=en`} />
      <link rel="alternate" hrefLang="x-default" href={canonical} />
      {noindex ? (
        <meta name="robots" content="noindex,nofollow" />
      ) : (
        <meta name="robots" content="index,follow,max-image-preview:large" />
      )}

      <meta property="og:title" content={trimmedTitle} />
      <meta property="og:description" content={trimmedDescription} />
      <meta property="og:type" content={ogType} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={imageUrl} />
      <meta property="og:image:alt" content={trimmedTitle} />
      <meta property="og:locale" content={locale} />
      <meta property="og:locale:alternate" content="en_US" />
      <meta property="og:site_name" content="Sanu" />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={trimmedTitle} />
      <meta name="twitter:description" content={trimmedDescription} />
      <meta name="twitter:image" content={imageUrl} />
      <meta name="twitter:image:alt" content={trimmedTitle} />

      {structuredData ? (
        <script type="application/ld+json">
          {JSON.stringify(structuredData)}
        </script>
      ) : null}
    </Helmet>
  );
};

export default SEO;
