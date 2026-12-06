export default function Brand({ size = 'md' }) {
  return (
    <span className={`brand brand--${size}`}>
      <img className="brand__mark" src="/logo.png" alt="" width="36" height="36" />
      <span className="brand__name">Verdant</span>
    </span>
  );
}
