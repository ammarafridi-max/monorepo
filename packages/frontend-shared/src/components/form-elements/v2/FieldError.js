export default function FieldError({ children, id }) {
  return (
    <p id={id} className="text-xs text-red-600 pl-1">
      {children}
    </p>
  );
}
