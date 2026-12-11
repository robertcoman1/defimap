export default function PlaceholderPage({ title, owner, children }) {
  return (
    <div className="page">
      <h2>{title}</h2>
      <p>Responsabil: {owner}</p>
      {children}
    </div>
  );
}
