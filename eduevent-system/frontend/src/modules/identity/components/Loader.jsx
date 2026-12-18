export default function Loader({ label = 'Loading…' }) {
  return (
    <div className="idn-loader" role="status">
      <span className="idn-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
