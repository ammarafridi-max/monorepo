import { ICON_MAP } from './navIcons.js';

const SIZES = {
  md: { box: 'w-8 h-8 p-1 rounded-[9px]', icon: 16 },
  lg: { box: 'w-11 h-11 p-1.5 rounded-xl', icon: 20 },
  xl: { box: 'w-14 h-14 p-2 rounded-2xl', icon: 24 },
};

export default function AdminBrandMark({ logo, icon, size = 'md', className = '' }) {
  const { box, icon: iconSize } = SIZES[size];
  const Icon = icon ? ICON_MAP[icon] : null;
  return (
    <span className={`${box} bg-white flex items-center justify-center shrink-0 ${className}`}>
      {logo ? (
        <img src={logo} alt="" className="w-full h-full object-contain" />
      ) : (
        Icon && <Icon size={iconSize} className="text-primary-700" />
      )}
    </span>
  );
}
