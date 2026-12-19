/**
 * Schema generators
 * Consolidated, linked JSON-LD @graph helpers aligned with Schema.org and search/AI parsers.
 */

import { siteContent } from "../content/site-content.ts";
import { generateNYCLocalBusinessSchema } from "./nycSeo.ts";

const baseUrl = siteContent.url.replace(/\/$/, "");

export const PERSON_ID = `${baseUrl}/#person`;
export const WEBSITE_ID = `${baseUrl}/#website`;
export const BUSINESS_ID = `${baseUrl}/#business`;

type SchemaNode = Record<string, unknown>;

function stripContext(node: SchemaNode): SchemaNode {
  const { "@context": _context, ...rest } = node;
  return rest;
}

export function generatePerson(): SchemaNode {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": PERSON_ID,
    name: siteContent.name,
    alternateName: siteContent.legalName,
    jobTitle: siteContent.role,
    description: siteContent.description,
    email: `mailto:${siteContent.email}`,
    url: siteContent.url,
    image: siteContent.ogImage,
    alumniOf: {
      "@type": "CollegeOrUniversity",
      name: "Kean University",
    },
    sameAs: [siteContent.linkedin, siteContent.github],
  };
}

export function generateWebSite(): SchemaNode {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: siteContent.name,
    url: siteContent.url,
    description: siteContent.description,
    publisher: { "@id": PERSON_ID },
  };
}

export function generateBreadcrumbList(
  breadcrumbs: Array<{ name: string; url: string }>,
  canonical?: string,
): SchemaNode {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    ...(canonical ? { "@id": `${canonical.replace(/\/$/, "")}#breadcrumb` } : {}),
    itemListElement: breadcrumbs.map((breadcrumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: breadcrumb.name,
      item: breadcrumb.url,
    })),
  };
}

export function generateLocalBusiness(): SchemaNode {
  return generateNYCLocalBusinessSchema();
}

export function generateOrganization(): SchemaNode {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${baseUrl}/#organization`,
    name: `${siteContent.name} — ${siteContent.role}`,
    url: siteContent.url,
    logo: `${baseUrl}/favicon.svg`,
    image: siteContent.ogImage,
    description: siteContent.description,
    founder: { "@id": PERSON_ID },
    sameAs: [siteContent.linkedin, siteContent.github],
  };
}

export interface SchemaGraphOptions {
  canonical?: string;
  jsonLd?: SchemaNode;
  breadcrumbs?: Array<{ name: string; url: string }>;
  localBusiness?: boolean;
  organization?: boolean;
}

export function buildSchemaGraph(options: SchemaGraphOptions): SchemaNode {
  let personNode = stripContext(generatePerson());
  const websiteNode = stripContext(generateWebSite());
  const extraNodes: SchemaNode[] = [];

  if (options.localBusiness) {
    extraNodes.push(stripContext(generateLocalBusiness()));
  }

  if (options.organization) {
    extraNodes.push(stripContext(generateOrganization()));
  }

  if (options.breadcrumbs?.length) {
    extraNodes.push(
      stripContext(generateBreadcrumbList(options.breadcrumbs, options.canonical)),
    );
  }

  const incomingNodes: SchemaNode[] = [];
  if (options.jsonLd) {
    const raw = stripContext(options.jsonLd);
    if (Array.isArray(raw["@graph"])) {
      for (const entry of raw["@graph"]) {
        if (entry && typeof entry === "object") {
          incomingNodes.push(stripContext(entry as SchemaNode));
        }
      }
    } else {
      incomingNodes.push(raw);
    }
  }

  for (const node of incomingNodes) {
    if (node["@type"] === "Person" || node["@id"] === PERSON_ID) {
      // Absorb page-specific enrichments (e.g. knowsAbout, address) into the single #person node.
      personNode = {
        ...node,
        ...personNode,
        ...(node.description ? { description: node.description } : {}),
        ...(node.knowsAbout ? { knowsAbout: node.knowsAbout } : {}),
        ...(node.address ? { address: node.address } : {}),
      };
      continue;
    }

    let linkedNode = node;
    for (const key of ["creator", "author"] as const) {
      const ref = linkedNode[key];
      if (ref && typeof ref === "object" && !Array.isArray(ref)) {
        const person = ref as SchemaNode;
        if (
          person["@type"] === "Person" &&
          !person["@id"] &&
          person.name === siteContent.name
        ) {
          linkedNode = { ...linkedNode, [key]: { "@id": PERSON_ID } };
        }
      }
    }

    extraNodes.push(linkedNode);
  }

  return {
    "@context": "https://schema.org",
    "@graph": [personNode, websiteNode, ...extraNodes],
  };
}
