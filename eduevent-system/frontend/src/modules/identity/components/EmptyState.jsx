export default function EmptyState({ title, children, action }) {
  return (
    <div className="idn-empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
