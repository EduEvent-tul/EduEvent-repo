export default function PageHeader({ title, description, actions }) {
  return (
    <header className="idn-page-header">
      <div>
        <h1>{title}</h1>
        {description && <p className="idn-lead">{description}</p>}
      </div>
      {actions && <div className="idn-actions">{actions}</div>}
    </header>
  );
}
