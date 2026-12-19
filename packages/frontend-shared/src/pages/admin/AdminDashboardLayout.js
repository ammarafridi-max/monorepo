import { AdminAuthProvider } from '../../contexts/AdminAuthContext';
import AdminShell from '../../components/admin/AdminShell';
import AdminSidebar from '../../components/admin/AdminSidebar';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminMobileTabBar from '../../components/admin/AdminMobileTabBar';
import NewOrderPinger from '../../components/admin/NewOrderPinger';

export default function AdminDashboardLayout({
  children,
  nav,
  brand,
  roleRules,
  roleDefaultPath,
  newOrderPing = true,
  hotelOrderPing = false,
  assistant = true,
  globalSearch = true,
  searchCategories,
  useSearchResults,
  searchPlaceholder,
}) {
  return (
    <AdminAuthProvider>
      <AdminShell roleRules={roleRules} roleDefaultPath={roleDefaultPath}>
        {(newOrderPing || hotelOrderPing) && (
          <NewOrderPinger tickets={newOrderPing} hotels={hotelOrderPing} />
        )}
        <div className="flex h-screen bg-gray-50 overflow-hidden relative">
          <AdminSidebar nav={nav} brand={brand} />
          <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
            <AdminHeader
              assistant={assistant}
              nav={nav}
              globalSearch={globalSearch}
              searchCategories={searchCategories}
              useSearchResults={useSearchResults}
              searchPlaceholder={searchPlaceholder}
            />
            <main className="flex-1 overflow-y-auto p-4 pb-[calc(3.5rem+5rem+env(safe-area-inset-bottom))] lg:p-6 lg:pb-24">
              {children}
            </main>
          </div>
          <AdminMobileTabBar nav={nav} brand={brand} />
        </div>
      </AdminShell>
    </AdminAuthProvider>
  );
}
