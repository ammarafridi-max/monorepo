import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";

export function Section({
  id,
  bare = false,
  className = "",
  containerClassName = "",
  children,
}) {
  return (
    <section id={id} className={`pt-10 md:pt-[88px] ${className}`}>
      {bare ? children : <Container className={containerClassName}>{children}</Container>}
    </section>
  );
}

export const HEADING =
  "text-2xl font-semibold tracking-[-0.03em] text-ink md:text-[clamp(1.75rem,2.9vw,2.5rem)] md:font-medium md:leading-[1.08] md:tracking-[-0.035em]";

export const SUBHEADING =
  "text-[13.5px] leading-[1.55] text-ink-body md:text-[15px] md:leading-[1.65]";

export function SectionHeading({
  title,
  description,
  align = "left",
  className = "",
}) {
  const centred = align === "center";

  return (
    <div className={`${centred ? "md:text-center" : ""} ${className}`}>
      <h2 className={HEADING}>{title}</h2>
      {description && (
        <p
          className={`mt-2 md:mt-4 ${SUBHEADING} ${centred ? "md:mx-auto md:max-w-[560px]" : ""}`}
        >
          {description}
        </p>
      )}
    </div>
  );
}
