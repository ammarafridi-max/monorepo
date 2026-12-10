import { CircleUserRound, FileText, Menu, MessageCircle, MessageSquareText, ReceiptText, UserRoundPlus } from 'lucide-react-native';

export const sections = {
  chats: { label: 'Chat', icon: MessageCircle },
  orders: {
    label: 'Orders', icon: ReceiptText, title: 'Orders',
    upcoming: 'Bookings and payments will show here in a later release. Use the web admin for orders until then.',
  },
  leads: { label: 'Leads', icon: UserRoundPlus },
  applications: { label: 'Applications', icon: FileText },
  templates: {
    label: 'WhatsApp templates', icon: MessageSquareText, title: 'WhatsApp templates',
    upcoming: 'Approved message templates for reopening closed chats will show here in a later release.',
  },
  account: { label: 'Account', icon: CircleUserRound },
  more: { label: 'More', icon: Menu },
};

const layouts = {
  visawadi: ['chats', 'leads', 'applications'],
  default: ['chats', 'orders'],
};

const moreItems = ['account', 'templates'];

export function tabsFor(organizationKey) {
  return [...(layouts[organizationKey] ?? layouts.default), 'organization', 'more'];
}

export function moreFor() {
  return moreItems;
}
