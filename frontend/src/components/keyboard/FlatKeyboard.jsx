import { ARROW_ROWS, KEYBOARD_ROWS } from '../../engines/keyboardLayout';

export default function FlatKeyboard({ down, tested }) {
  const cls = (code) =>
    `kcap ${down.has(code) ? 'down' : ''} ${tested.has(code) ? 'tested' : ''}`.trim();

  return (
    <div className="keyboard">
      {KEYBOARD_ROWS.map((row, ri) => (
        <div key={ri} className="krow">
          {row.map((k) => (
            <span key={k.code} className={cls(k.code)} style={{ flexGrow: k.width }}>
              {k.label}
            </span>
          ))}
        </div>
      ))}
      <div className="kbd-arrows">
        {ARROW_ROWS.map((row, ri) => (
          <div key={ri} className="krow" style={{ justifyContent: 'center' }}>
            {row.map((k) => (
              <span key={k.code} className={cls(k.code)}>
                {k.label}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
