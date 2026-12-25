import type { Branch, Faq } from "./data/types";
import { siteUrl } from "./env";

/** Facts for search engines. They only repeat what the same page shows. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replaceAll("<", "\\u003c") }} />;
}

const org = () => ({ "@type": "Organization", "@id": `${siteUrl()}/#lmf`, name: "Leon Maestro de Fitness", alternateName: "LMF", url: siteUrl(), logo: `${siteUrl()}/brand/logos/app-icon-512.png` });

export const organization = (phone?: string) => ({ ...org(), ...(phone && { telephone: phone }) });

export const gyms = (branches: Branch[], phone?: string) => ({
  "@graph": branches.map((b) => ({
    "@type": "ExerciseGym",
    "@id": `${siteUrl()}/locations#${b.slug}`,
    name: `LMF ${b.name}`,
    url: `${siteUrl()}/locations#${b.slug}`,
    image: `${siteUrl()}/images/lmf-share.jpg`,
    parentOrganization: org(),
    address: { "@type": "PostalAddress", streetAddress: b.address ?? b.area, addressLocality: b.city, addressRegion: "Karnataka", addressCountry: "IN", ...(b.postal_code && { postalCode: b.postal_code }) },
    ...((b.phone ?? phone) && { telephone: b.phone ?? phone }),
    ...(b.opens_at && b.closes_at && {
      openingHoursSpecification: {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        opens: b.opens_at.slice(0, 5), closes: b.closes_at.slice(0, 5),
      },
    }),
  })),
});

export const faqPage = (faqs: Faq[]) => ({
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
});
