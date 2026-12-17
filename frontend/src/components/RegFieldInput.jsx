/* One input of the registration form. The public page and the form editor's preview both use it,
   so the preview always looks like what players will see. */

export const FIELD_CSS = `
.rf-f{display:flex;flex-direction:column;gap:6px;margin-bottom:14px}
.rf-f label{font-size:.82rem;font-weight:600;color:var(--rf-muted,var(--muted,#9fb0d6))}
.rf-f label i{color:var(--rf-bad,var(--bad,#f87171));font-style:normal}
.rf-f input,.rf-f select,.rf-f textarea{padding:12px 13px;border-radius:11px;border:1.5px solid var(--rf-line,var(--line,rgba(255,255,255,.14)));background:var(--rf-bg,var(--surface2,var(--bg2,#142456)));color:var(--rf-text,var(--text,#eaf0fb));font-size:1rem;outline:none;min-height:46px;font-family:inherit;width:100%;line-height:1.5}
.rf-f textarea{min-height:92px;resize:vertical}
.rf-f input:focus,.rf-f select:focus,.rf-f textarea:focus{border-color:var(--rf-focus,#f58220)}
.rf-hint{font-size:.76rem;color:var(--rf-muted,var(--muted,#9fb0d6));line-height:1.5;margin-top:-2px}
`;

export default function RegFieldInput({ field, value, onChange, disabled }) {
  const common = { disabled, value: value ?? '', onChange: e => onChange?.(e.target.value) };
  let control;
  switch (field.type) {
    case 'select':
      control = (
        <select {...common}>
          <option value="">Choose…</option>
          {(field.options || []).map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      );
      break;
    case 'textarea': control = <textarea {...common} maxLength={800} placeholder={field.placeholder || ''} />; break;
    case 'number': control = <input {...common} type="text" inputMode="numeric" maxLength={9} placeholder={field.placeholder || ''} />; break;
    case 'email': control = <input {...common} type="email" maxLength={120} autoComplete="email" placeholder={field.placeholder || ''} />; break;
    case 'tel': control = <input {...common} type="tel" inputMode="numeric" maxLength={14} autoComplete="tel" placeholder={field.placeholder || ''} />; break;
    case 'date': control = <input {...common} type="date" />; break;
    default: control = <input {...common} type="text" maxLength={200} placeholder={field.placeholder || ''} />;
  }
  return (
    <div className="rf-f">
      <label>{field.label}{field.required && <i> *</i>}</label>
      {control}
      {field.help && <div className="rf-hint">{field.help}</div>}
    </div>
  );
}