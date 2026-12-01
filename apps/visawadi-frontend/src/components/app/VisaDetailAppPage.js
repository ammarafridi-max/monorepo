"use client";

import { useState } from "react";
import { trackVisaLeadOpen } from "@travel-suite/frontend-shared/utils/analytics";
import LeadFormModal from "@travel-suite/frontend-shared/components/forms/v1/LeadFormModal";
import Testimonials from "@/components/home/Testimonials";
import WhyVisaWadi from "@/components/home/WhyVisaWadi";
import VisaClosing from "@/components/visa/VisaClosing";
import VisaCost from "@/components/visa/VisaCost";
import VisaDocuments from "@/components/visa/VisaDocuments";
import VisaFaqs from "@/components/visa/VisaFaqs";
import VisaHero from "@/components/visa/VisaHero";
import VisaPackages from "@/components/visa/VisaPackages";
import VisaProcess from "@/components/visa/VisaProcess";
import VisaMoreGuides from "@/components/visa/VisaMoreGuides";
import { mergeTrustCards } from "@/components/visa/trustCards";
import StickyPriceBar from "./StickyPriceBar";

export default function VisaDetailAppPage({
  visa,
  schema,
  breadcrumbJsonLd,
  breadcrumbPaths = [],
  whatsappUrl,
  trustAssurances = [],
  trustSubtitle = "",
  heroTrustItems = [],
  testimonialsSubtitle,
  moreGuides = [],
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalPackage, setModalPackage] = useState("undecided");
  const [modalSource, setModalSource] = useState("hero_cta");

  function openModal(pkg, src) {
    setModalPackage(pkg);
    setModalSource(src);
    setModalOpen(true);
    trackVisaLeadOpen({
      visaSlug: visa?.slug,
      packageRequested: pkg,
      source: src,
    });
  }

  if (!visa) return null;

  const guides = visa.sectionGuides || {};
  const packages = visa.packages ?? [];
  const cheapest = packages.reduce(
    (min, p) => (min == null || Number(p.price) < Number(min.price) ? p : min),
    null,
  );
  const currency = cheapest?.currency || "AED";
  const ctaText = visa.heroCtaText || "Get free consultation";
  const country = visa.countryName || "";
  const trustCards = mergeTrustCards(visa.whyUs ?? [], trustAssurances);
  const featuredTestimonials = (visa.testimonials ?? [])
    .filter((t) => t?.isFeatured && t.quote && t.name)
    .slice(0, 3);

  return (
    <>
      {schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
        />
      )}

      <VisaHero
        breadcrumbPaths={breadcrumbPaths}
        headline={visa.heroHeadline}
        subheadline={visa.heroSubheadline}
        ctaText={ctaText}
        imageUrl={visa.heroImageUrl}
        imageAlt={country ? `${country} visa assistance` : ""}
        trustItems={heroTrustItems}
        fromPrice={cheapest?.price}
        currency={currency}
        onCtaClick={() => openModal("undecided", "hero_cta")}
      />
      <StickyPriceBar
        fromPrice={cheapest?.price}
        currency={currency}
        ctaText={ctaText}
        hidden={modalOpen}
        onCtaClick={() => openModal("undecided", "sticky_bar")}
      />
      <VisaPackages
        packages={packages}
        countryName={country}
        guide={guides.packages}
        onPackageSelect={(name) => openModal(name, "package_card")}
      />
      <VisaProcess
        steps={visa.processSteps ?? []}
        countryName={country}
        guide={guides.process}
        ctaText={ctaText}
        onCtaClick={() => openModal("undecided", "inline_cta")}
      />
      <VisaDocuments
        sections={visa.requirementSections ?? []}
        countryName={country}
        guide={guides.requirements}
        ctaText={ctaText}
        onCtaClick={() => openModal("undecided", "inline_cta")}
      />
      <VisaCost
        rows={visa.pricingBreakdown ?? []}
        countryName={country}
        guide={guides.pricing}
        currency={currency}
      />
      {trustCards.length > 0 && (
        <WhyVisaWadi
          titleLead="Why UAE residents "
          titleAccent="trust us"
          intro={trustSubtitle}
          items={trustCards}
        />
      )}
      <Testimonials
        heading="What our clients say"
        description={testimonialsSubtitle}
        testimonials={featuredTestimonials}
      />
      <VisaFaqs faqs={visa.faqs ?? []} countryName={country} guide={guides.faqs} />
      <VisaMoreGuides guides={moreGuides} countryName={country} />
      <VisaClosing
        whatsappUrl={whatsappUrl}
        headline={visa.finalCtaHeadline}
        ctaText={visa.finalCtaText}
        onCtaClick={() => openModal("undecided", "final_cta")}
      />

      <LeadFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        visa={{
          slug: visa.slug,
          countryName: visa.countryName,
          packages,
        }}
        defaultPackage={modalPackage}
        source={modalSource}
        whatsappUrl={whatsappUrl}
      />
    </>
  );
}
