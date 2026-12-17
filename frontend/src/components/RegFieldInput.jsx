/* One input of the registration form. The public page and the form editor's preview both use it,
   so the preview always looks like what players will see.
   Choice fields with up to 6 short options show as tappable chips; longer lists stay a dropdown. */

export const FIELD_CSS = `
.rf-f{display:flex;flex-direction:column;gap:7px;margin-bottom:16px}
.rf-f>label{display:flex;flex-direction:column;gap:7px}
.rf-f>label,.rf-f>.rf-lbl{font-size:.84rem;font-weight:600;color:var(--rf-text,var(--text,#eaf0fb));line-height:1.4}
.rf-f i{color:var(--rf-bad,var(--bad,#f87171));font-style:normal}
.rf-f input,.rf-f select,.rf-f textarea{padding:12px 14px;border-radius:12px;border:1.5px solid var(--rf-line,var(--line,rgba(255,255,255,.14)));background:var(--rf-bg,var(--surface2,var(--bg2,#142456)));color:var(--rf-text,var(--text,#eaf0fb));font-size:1rem;outline:none;min-height:48px;font-family:inherit;width:100%;line-height:1.5;transition:border-color .15s,box-shadow .15s}
.rf-f textarea{min-height:96px;resize:vertical}
.rf-f input:focus,.rf-f select:focus,.rf-f textarea:focus{border-color:var(--rf-focus,#f58220);box-shadow:0 0 0 3px color-mix(in srgb,var(--rf-focus,#f58220) 25%,transparent)}
.rf-f input::placeholder,.rf-f textarea::placeholder{color:var(--rf-muted,var(--muted,#9fb0d6));opacity:.75}
.rf-hint{font-size:.76rem;color:var(--rf-muted,var(--muted,#9fb0d6));line-height:1.5}
.rf-chips{display:flex;flex-wrap:wrap;gap:8px}
.rf-chip{padding:10px 16px;min-height:44px;border-radius:99px;border:1.5px solid var(--rf-line,var(--line,rgba(255,255,255,.14)));background:var(--rf-bg,var(--surface2,var(--bg2,#142456)));color:var(--rf-text,var(--text,#eaf0fb));font:inherit;font-size:.92rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:7px;transition:background .15s,border-color .15s,color .15s,transform .1s}
.rf-chip:active{transform:scale(.97)}
.rf-chip:focus-visible{outline:2px solid var(--rf-focus,#f58220);outline-offset:2px}
.rf-chip[aria-checked="true"]{background:var(--rf-focus,#f58220);border-color:var(--rf-focus,#f58220);color:#1a0f00}
.rf-chip[aria-checked="true"]::before{content:"✓";font-weight:800;font-size:.85rem}
.rf-chip:disabled{opacity:.5;cursor:default}
@media (prefers-reduced-motion:reduce){.rf-chip,.rf-f input,.rf-f select,.rf-f textarea{transition:none}}
`;

const useChips = (field) => {
  const o = field.options || [];
  return o.length > 0 && o.length <= 6 && o.every(x => String(x).length <= 22);
};

export default function RegFieldInput({ field, value, onChange, disabled }) {
  const common = { disabled, value: value ?? '', onChange: e => onChange?.(e.target.value) };
  let control;
  let asGroup = false;
  switch (field.type) {
    case 'select':
      if (useChips(field)) {
        asGroup = true;
        control = (
          <div className="rf-chips" role="radiogroup" aria-label={field.label}>
            {field.options.map(o => {
              const on = value === o;
              return (
                <button type="button" key={o} role="radio" aria-checked={on} disabled={disabled} className="rf-chip"
                  onClick={() => onChange?.(on && !field.required ? '' : o)}>{o}</button>
              );
            })}
          </div>
        );
      } else {
        control = (
          <select {...common}>
            <option value="">Choose…</option>
            {(field.options || []).map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        );
      }
      break;
    case 'textarea': control = <textarea {...common} maxLength={800} placeholder={field.placeholder || ''} />; break;
    case 'number': control = <input {...common} type="text" inputMode="numeric" maxLength={9} placeholder={field.placeholder || ''} />; break;
    case 'email': control = <input {...common} type="email" maxLength={120} autoComplete="email" placeholder={field.placeholder || ''} />; break;
    case 'tel': control = <input {...common} type="tel" inputMode="numeric" maxLength={14} autoComplete="tel" placeholder={field.placeholder || ''} />; break;
    case 'date': control = <input {...common} type="date" />; break;
    default: control = <input {...common} type="text" maxLength={200} placeholder={field.placeholder || ''} />;
  }
  const label = <>{field.label}{field.required && <i> *</i>}</>;
  return (
    <div className="rf-f">
      {asGroup ? <div className="rf-lbl">{label}</div> : <label>{label}{control}</label>}
      {asGroup && control}
      {field.help && <div className="rf-hint">{field.help}</div>}
    </div>
  );
}