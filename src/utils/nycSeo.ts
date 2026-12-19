import { siteContent } from "../content/site-content.ts";

const baseUrl = siteContent.url.replace(/\/$/, "");

// Regional service information; no unverified physical address or opening hours.
const services = [
  {
    name: "Art Direction",
    description:
      "Art direction for brands, integrated campaigns, and interactive digital experiences.",
  },
  {
    name: "Brand Creative & Visual Direction",
    description:
      "Brand creative, visual direction, and modular design systems across print, motion, and digital.",
  },
  {
    name: "Creative Technology & Web Development",
    description:
      "Production frontend engineering, interactive web platforms, and custom creative tooling in TypeScript, SolidJS, and Cloudflare.",
  },
  {
    name: "Campaign, Motion & Digital Design",
    description:
      "Multi-channel promotional creative, commercial video editing, motion graphics, and HTML5 rich media.",
  },
];

export function generateNYCLocalBusinessSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": `${baseUrl}/#business`,
    name: `${siteContent.name} — ${siteContent.role}`,
    description: siteContent.description,
    url: siteContent.url,
    email: `mailto:${siteContent.email}`,
    image: siteContent.ogImage,
    founder: { "@id": `${baseUrl}/#person` },
    areaServed: [
      { "@type": "State", name: "New Jersey" },
      { "@type": "City", name: "New York City" },
    ],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Services",
      itemListElement: services.map((service) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", ...service },
      })),
    },
    sameAs: [siteContent.linkedin, siteContent.github],
  };
}
