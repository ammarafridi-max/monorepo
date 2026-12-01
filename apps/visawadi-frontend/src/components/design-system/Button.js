import Link from "next/link";

const VARIANTS = {
  primary: "bg-navy font-semibold text-white hover:bg-brand-800",
  brand: "bg-brand-600 font-semibold text-white hover:bg-brand-800",
  light: "bg-surface font-semibold text-ink hover:bg-brand-50",
  outline:
    "border border-line-field bg-surface font-medium text-ink hover:bg-brand-50",
  "outline-light":
    "border border-white font-medium text-white hover:bg-white/10",
};

const SIZES = {
  sm: "h-11 rounded-full px-5 text-sm",
  md: "h-[52px] w-full rounded-field px-6 text-[15px] md:h-12 md:w-auto md:rounded-full md:px-6 md:text-[15px]",
  field: "h-[52px] w-full rounded-field px-4 text-[15px] md:h-12",
  block: "h-[52px] w-full rounded-field px-6 text-[15px] md:h-12 md:rounded-full",
};

const BASE =
  "inline-flex items-center justify-center gap-2 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export function buttonClass({ variant = "primary", size = "md", className = "" } = {}) {
  return `${BASE} ${SIZES[size] ?? SIZES.md} ${VARIANTS[variant] ?? VARIANTS.primary} ${className}`;
}

export default function Button({
  href,
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}) {
  const classes = buttonClass({ variant, size, className });

  if (href) {
    const external = /^(https?:|mailto:|tel:)/.test(href);
    if (external) {
      return (
        <a href={href} className={classes} {...props}>
          {children}
        </a>
      );
    }
    return (
      <Link href={href} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}
