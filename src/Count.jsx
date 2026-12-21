export default function Count({ count, total }) {
  return (
    <span className="count">
      <span className="cells" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => <i key={i} className={i < count ? 'on' : ''} />)}
      </span>
      {total}곳 중 {count}곳
    </span>
  );
}
