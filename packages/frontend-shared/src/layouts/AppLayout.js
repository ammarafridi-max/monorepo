import Navigation from '../components/shared/layout/Navigation';
import Footer from '../components/shared/layout/Footer';
import MobileNavigation from '../components/shared/layout/MobileNavigation';

export default function AppLayout({
  children,
  pages = [],
  footerLinkGroups = [],
  logoAlt = '',
  email = '',
  onDark = false,
  copyrightName,
  logoSrc,
  logoSrcOnDark,
  brandName,
  menuHeader = false,
  headerSpacer = false,
}) {
  return (
    <>
      <Navigation pages={pages} logoAlt={logoAlt} onDark={onDark} logoSrc={logoSrc} logoSrcOnDark={logoSrcOnDark} brandName={brandName} />
      <MobileNavigation pages={pages} logoAlt={logoAlt} onDark={onDark} logoSrc={logoSrc} logoSrcOnDark={logoSrcOnDark} brandName={brandName} menuHeader={menuHeader} />
      {headerSpacer && <div className="h-17 lg:h-20 shrink-0" aria-hidden="true" />}
      <main>{children}</main>
      <Footer logoAlt={logoAlt} email={email} copyrightName={copyrightName} logoSrc={logoSrc} brandName={brandName} linkGroups={footerLinkGroups} />
    </>
  );
}
