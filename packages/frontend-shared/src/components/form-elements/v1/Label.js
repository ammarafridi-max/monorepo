export default function Label({ children, htmlFor, optional, required, icon, className = '' }) {
  return (
    <label
      className={`${icon ? 'flex items-center gap-1.5 ' : ''}text-[14px] md:text-[14px] font-semibold text-black/80 capitalize ${className}`}
      htmlFor={htmlFor}
    >
      {icon && <span className="text-primary-600 shrink-0 [&>svg]:size-3.5">{icon}</span>}
      <span>
        {children}
        {optional && <span className="ml-0.75 text-gray-400 font-normal">(Optional)</span>}
        {required && <span className="ml-0.75 text-red-600 font-normal">*</span>}
      </span>
    </label>
  );
}
