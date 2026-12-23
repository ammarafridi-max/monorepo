"use client";

import AdminGoogleAdsBillingPage from "@travel-suite/frontend-shared/pages/admin/AdminGoogleAdsBillingPage";
import { getGoogleBillingApi } from "@travel-suite/frontend-shared/services/apiGoogleAds";

export default function GoogleAdsBillingPage() {
  return <AdminGoogleAdsBillingPage loadBilling={getGoogleBillingApi} />;
}
