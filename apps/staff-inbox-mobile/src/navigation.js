import { CalendarCheck, CarFront, CircleDollarSign, CircleUserRound, FileText, Hotel, LayoutGrid, Map as MapIcon, MapPin, MapPinned, MessageCircle, MessageSquareText, Plane, ReceiptText, ShieldCheck, Tag, UserRoundPlus, UsersRound, Zap } from 'lucide-react-native';

export const sections = {
  chats: { label: 'Chat', icon: MessageCircle },
  orders: {
    label: 'Orders', icon: ReceiptText, title: 'Orders',
    upcoming: 'Bookings and payments will show here in a later release. Use the web admin for orders until then.',
  },
  leads: { label: 'Leads', icon: UserRoundPlus },
  limoOrders: { label: 'Orders', icon: ReceiptText },
  fleet: { label: 'Fleet', icon: CarFront },
  pricingRules: { label: 'Pricing', icon: CircleDollarSign },
  zones: { label: 'Zones', icon: MapPinned },
  availabilityRules: { label: 'Availability', icon: CalendarCheck },
  insurance: { label: 'Insurance', icon: ShieldCheck },
  tickets: { label: 'Tickets', icon: Plane },
  hotelBookings: { label: 'Hotels', icon: Hotel },
  itineraries: { label: 'Itineraries', icon: MapIcon },
  adminUsers: { label: 'Admin users', icon: UsersRound },
  applications: { label: 'Applications', tabLabel: 'Visas', icon: FileText },
  templates: {
    label: 'Templates', icon: MessageSquareText, title: 'WhatsApp templates',
    upcoming: 'Approved message templates for reopening closed chats will show here in a later release.',
  },
  tags: { label: 'Tags', icon: Tag, sheet: true },
  quickReplies: { label: 'Quick replies', icon: Zap, sheet: true },
  places: { label: 'Saved places', icon: MapPin, sheet: true },
  account: { label: 'Account', icon: CircleUserRound },
  menu: { label: 'More', icon: LayoutGrid },
};

const layouts = {
  visawadi: ['chats', 'leads', 'applications'],
  travl: ['insurance', 'tickets', 'itineraries'],
  emirateslimo: ['limoOrders', 'fleet', 'pricingRules'],
  dt365: ['tickets', 'hotelBookings'],
  mdt: ['tickets', 'insurance'],
  default: ['chats', 'orders'],
};

const whatsapp = { label: 'WhatsApp', items: ['chats', 'tags', 'quickReplies', 'places', 'templates'] };
const general = { label: 'General', items: ['account'] };

export function tabsFor(organizationKey) {
  return [...(layouts[organizationKey] ?? layouts.default), 'organization', 'menu'];
}

export function menuFor(organization) {
  if (organization?.key === 'visawadi') return [whatsapp, general];
  if (organization?.key === 'emirateslimo') return [{ label: 'Manage', items: ['zones', 'availabilityRules'] }, general];
  if (organization?.key === 'travl' && organization.role === 'admin') return [{ label: 'Manage', items: ['adminUsers'] }, general];
  return [general];
}

export function menuScreens(organization) {
  const tabs = tabsFor(organization?.key);
  return menuFor(organization).flatMap((group) => group.items).filter((key) => !tabs.includes(key) && !sections[key].sheet);
}
