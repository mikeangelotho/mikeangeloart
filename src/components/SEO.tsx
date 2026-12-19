import { Title, Meta, Link, Script } from "@solidjs/meta";
import { createMemo, Show } from "solid-js";
import { siteContent } from "~/content/site-content";
import { buildSchemaGraph } from "~/utils/schema";

interface SEOProps {
  title?: string;
  description?: string;
  canonical?: string;
  ogImage?: string;
  ogImageAlt?: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  ogType?: string;
  publishedTime?: string;
  modifiedTime?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown>;
  breadcrumbs?: Array<{ name: string; url: string }>;
  localBusiness?: boolean;
  organization?: boolean;
  twitterSite?: string;
  facebookDomainId?: string;
}

const defaultTitle = `${siteContent.name} | ${siteContent.role}`;
const defaultDescription = siteContent.description;
const siteName = `${siteContent.name} | ${siteContent.role}`;

function inferImageMimeType(url: string): string | undefined {
  const clean = url.split(/[?#]/)[0]?.toLowerCase() ?? "";
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  if (clean.endsWith(".gif")) return "image/gif";
  return undefined;
}

function serializeJsonLd(schema: Record<string, unknown>) {
  return JSON.stringify(schema)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export default function SEO(props: SEOProps) {
  const title = () => props.title ?? defaultTitle;
  const description = () => props.description ?? defaultDescription;
  const isDefaultImage = () =>
    !props.ogImage || props.ogImage === siteContent.ogImage;
  const image = () =>
    new URL(props.ogImage || siteContent.ogImage, siteContent.url).href;
  const imageAlt = () =>
    props.ogImageAlt || (isDefaultImage() ? siteContent.ogImageAlt : title());
  const imageWidth = () =>
    props.ogImageWidth ?? (isDefaultImage() ? siteContent.ogImageWidth : undefined);
  const imageHeight = () =>
    props.ogImageHeight ?? (isDefaultImage() ? siteContent.ogImageHeight : undefined);
  const imageType = () => inferImageMimeType(image());
  const robots = () =>
    props.noindex ? "noindex, follow" : "index, follow, max-image-preview:large";

  const structuredData = createMemo(() => {
    if (props.noindex && !props.jsonLd) return undefined;
    return buildSchemaGraph({
      canonical: props.canonical,
      jsonLd: props.jsonLd,
      breadcrumbs: props.breadcrumbs,
      localBusiness: props.localBusiness,
      organization: props.organization,
    });
  });

  return (
    <>
      <Title>{title()}</Title>
      <Meta name="description" content={description()} />
      <Meta name="robots" content={robots()} />
      <Show when={props.canonical}>
        <Link rel="canonical" href={props.canonical!} />
      </Show>
      <Meta property="og:type" content={props.ogType ?? "website"} />
      <Meta property="og:title" content={title()} />
      <Meta property="og:description" content={description()} />
      <Meta property="og:image" content={image()} />
      <Show when={imageType()}>
        <Meta property="og:image:type" content={imageType()!} />
      </Show>
      <Show when={imageWidth()}>
        <Meta property="og:image:width" content={String(imageWidth())} />
      </Show>
      <Show when={imageHeight()}>
        <Meta property="og:image:height" content={String(imageHeight())} />
      </Show>
      <Meta property="og:image:alt" content={imageAlt()} />
      <Show when={props.ogType === "article" && props.publishedTime}>
        <Meta property="article:published_time" content={props.publishedTime!} />
      </Show>
      <Show when={props.ogType === "article" && props.modifiedTime}>
        <Meta property="article:modified_time" content={props.modifiedTime!} />
      </Show>
      <Show when={props.canonical}>
        <Meta property="og:url" content={props.canonical!} />
      </Show>
      <Meta property="og:site_name" content={siteName} />
      <Meta property="og:locale" content="en_US" />
      <Meta name="twitter:card" content="summary_large_image" />
      <Meta name="twitter:title" content={title()} />
      <Meta name="twitter:description" content={description()} />
      <Meta name="twitter:image" content={image()} />
      <Meta name="twitter:image:alt" content={imageAlt()} />
      <Show when={props.twitterSite}>
        <Meta name="twitter:site" content={props.twitterSite!} />
        <Meta name="twitter:creator" content={props.twitterSite!} />
      </Show>
      <Show when={props.facebookDomainId}>
        <Meta
          name="facebook-domain-verification"
          content={props.facebookDomainId!}
        />
      </Show>
      <Meta name="author" content={siteContent.name} />
      <Show when={structuredData()}>
        {(schema) => (
          <Script key="json-ld" type="application/ld+json">
            {serializeJsonLd(schema())}
          </Script>
        )}
      </Show>
    </>
  );
}
