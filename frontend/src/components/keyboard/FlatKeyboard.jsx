export default function FlatKeyboard({ layout, down, tested }) {
  const pct = (n, of) => `${(n / of) * 100}%`;

  return (
    <div className="flat-keyboard" style={{ aspectRatio: layout.width / layout.height }}>
      {layout.keys.map((k) => (
        <span
          key={k.code}
          className={`kcap ${down.has(k.code) ? 'down' : ''} ${tested.has(k.code) ? 'tested' : ''}`}
          style={{
            left: pct(k.x, layout.width),
            top: pct(k.y, layout.height),
            width: `calc(${pct(k.w, layout.width)} - 4px)`,
            height: `calc(${pct(k.h, layout.height)} - 8px)`,
          }}
        >
          {k.label}
        </span>
      ))}
    </div>
  );
}
