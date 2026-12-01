import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import Breadcrumbs from "@/components/design-system/Breadcrumbs";

export default function PageHeader({
  breadcrumbPaths = [],
  title,
  titleAccent,
  lede,
  containerClassName = "",
  children,
}) {
  return (
    <section className="pt-4 md:pt-6">
      <Container className={containerClassName}>
        <Breadcrumbs paths={breadcrumbPaths} />
        <h1 className="mt-2 max-w-[820px] text-[30px] font-medium leading-[1.08] tracking-[-0.035em] text-ink md:mt-5 md:text-[clamp(2rem,3.4vw,3rem)] md:leading-[1.06] md:tracking-[-0.04em]">
          {title}
          {titleAccent && <span className="vw-serif text-brand-600">{titleAccent}</span>}
        </h1>
        {lede && (
          <p className="mt-3.5 max-w-[640px] text-sm leading-[1.6] text-ink-body md:mt-5 md:text-base md:leading-[1.65]">
            {lede}
          </p>
        )}
        {children}
      </Container>
    </section>
  );
}
