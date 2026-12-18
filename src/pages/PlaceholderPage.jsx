export default function PlaceholderPage({ title, children }) {
  return (
    <div className="page">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
