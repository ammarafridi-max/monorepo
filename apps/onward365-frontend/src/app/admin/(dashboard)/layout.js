import AdminDashboardLayout from '@travel-suite/frontend-shared/pages/admin/AdminDashboardLayout';

export const metadata = {
  title: {
    absolute: 'Admin | OnwardTicket365',
    template: '%s | Onward365 Admin',
  },
  robots: { index: false, follow: false },
};

const nav = [
  {
    section: 'Overview',
    items: [
      { label: 'Dashboard', href: '/admin', mobile: 1, mobileLabel: 'Home', icon: 'LayoutDashboard', exact: true, roles: ['admin', 'agent'] },
    ],
  },
  {
    section: 'Orders',
    items: [
      { label: 'Onward Tickets', href: '/admin/dummy-tickets', mobile: 2, mobileLabel: 'Tickets', icon: 'Ticket', exact: true, badge: 'pendingDummyTickets', roles: ['admin', 'agent'] },
      { label: "Today's Deliveries", href: '/admin/dummy-tickets/today', icon: 'CalendarCheck', roles: ['admin', 'agent', 'blog-manager'] },
      { label: 'Hotel Bookings', href: '/admin/hotel-bookings', icon: 'BedDouble', roles: ['admin', 'agent'] },
    ],
  },
  {
    section: 'Support',
    items: [
      { label: 'Chat', href: '/admin/chat', mobile: 3, icon: 'MessageSquare', badge: 'unreadChats', roles: ['admin', 'agent'] },
    ],
  },
  {
    section: 'Content',
    items: [
      { label: 'Blog', href: '/admin/blog', icon: 'BookOpen', roles: ['admin', 'blog-manager'] },
      { label: 'Blog Tags', href: '/admin/blog-tags', icon: 'Tag', roles: ['admin', 'blog-manager'] },
    ],
  },
  {
    section: 'Finance',
    items: [
      { label: 'Revenue', href: '/admin/revenue', icon: 'TrendingUp', roles: ['admin'] },
      { label: 'Payment Links', href: '/admin/payment-links', icon: 'Link2', roles: ['admin', 'agent'] },
      { label: 'Products', href: '/admin/products', icon: 'Package', roles: ['admin', 'agent'] },
      { label: 'Pricing', href: '/admin/pricing', icon: 'DollarSign', roles: ['admin'] },
    ],
  },
  {
    section: 'Marketing',
    items: [
      { label: 'ChatGPT Ads', href: '/admin/chatgpt-ads', icon: 'Megaphone', roles: ['admin'] },
    ],
  },
  {
    section: 'Catalogue',
    items: [
      { label: 'Airlines', href: '/admin/airlines', icon: 'Plane', roles: ['admin'] },
      { label: 'Currencies', href: '/admin/currencies', icon: 'CircleDollarSign', roles: ['admin'] },
    ],
  },
  {
    section: 'People',
    items: [
      { label: 'Admin Users', href: '/admin/users', icon: 'Users', roles: ['admin'] },
      { label: 'Affiliates', href: '/admin/affiliates', icon: 'Handshake', roles: ['admin'] },
      { label: 'Affiliate Payouts', href: '/admin/affiliates/payouts', icon: 'Banknote', roles: ['admin'] },
    ],
  },
  {
    section: 'Settings',
    items: [
      { label: 'Assistant', href: '/admin/assistant', icon: 'Sparkles', roles: ['admin'] },
      { label: 'My Account', href: '/admin/account', mobile: 4, mobileLabel: 'Account', icon: 'UserCircle', roles: ['admin', 'agent', 'blog-manager', 'support'] },
    ],
  },
];

const brand = { name: 'Onward365', icon: 'Ticket' };

export default function Layout({ children }) {
  return (
    <AdminDashboardLayout nav={nav} brand={brand} hotelOrderPing>
      {children}
    </AdminDashboardLayout>
  );
}
