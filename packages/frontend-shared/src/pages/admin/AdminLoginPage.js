import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import AdminLoginForm from './AdminLoginForm';
import AdminOtpLoginForm from './AdminOtpLoginForm';
import AdminForgotPasswordForm from './AdminForgotPasswordForm';
import AdminBrandMark from '../../components/admin/AdminBrandMark';

export default function AdminLoginPage({
  useOtp = false,
  variant = 'login',
  showForgotLink = useOtp,
  siteName = 'Admin',
  logo,
  icon = 'Plane',
}) {
  const forgot = variant === 'forgot';

  return (
    <div className="min-h-dvh bg-white sm:bg-primary-50 flex flex-col items-center sm:justify-center px-6 pt-18 pb-8 sm:py-12">
      <div className="w-full max-w-[420px] flex flex-col items-center flex-1 sm:flex-none">
        <AdminBrandMark
          logo={logo}
          icon={icon}
          size="xl"
          className="ring-1 ring-gray-100 sm:ring-0 sm:shadow-sm"
        />

        <div className="w-full mt-6 sm:bg-white sm:rounded-3xl sm:p-9 sm:shadow-[0_1px_2px_rgba(15,27,46,0.04),0_12px_32px_rgba(15,27,46,0.06)]">
          <h1 className="text-[22px] font-extrabold text-gray-900 text-center">
            {forgot ? 'Reset your password' : `Sign in to ${siteName}`}
          </h1>
          <p className="mt-2 mb-8 sm:mb-7 text-sm text-gray-500 text-center">
            {forgot
              ? 'We will email you a code so you can set a new password.'
              : useOtp
                ? 'We will email you a sign-in code.'
                : 'Enter your email and password to continue.'}
          </p>

          <Suspense
            fallback={
              <div className="flex items-center justify-center py-10">
                <span className="w-5 h-5 rounded-full border-2 border-primary-200 border-t-primary-700 animate-spin" />
              </div>
            }
          >
            {forgot ? (
              <AdminForgotPasswordForm />
            ) : useOtp ? (
              <AdminOtpLoginForm showForgotLink={showForgotLink} />
            ) : (
              <AdminLoginForm showForgotLink={showForgotLink} />
            )}
          </Suspense>
        </div>

        <Link
          href="/"
          className="mt-auto pt-10 sm:mt-6 sm:pt-0 inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-700 transition"
        >
          <ArrowLeft size={14} />
          Back to {siteName}
        </Link>
      </div>
    </div>
  );
}
