// The registration form of an auction: the fixed built-in fields plus any custom fields the admin adds.
// The saved form is kept on the RegistrationLink; this file turns whatever is saved into a clean list.

const ROLES = ['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'];
const BATTING = ['Right-Hand', 'Left-Hand'];
const BOWLING = ['Right-Arm Fast', 'Right-Arm Medium', 'Right-Arm Spin', 'Left-Arm Fast', 'Left-Arm Medium', 'Left-Arm Spin', 'Does not bowl'];
const CUSTOM_TYPES = ['text', 'textarea', 'number', 'email', 'tel', 'select', 'date'];

// locked: the auction cannot work without it, so it stays on and required
const DEFAULT_FIELDS = [
  { key: 'photo', label: 'Photo', type: 'photo', required: true, enabled: true, builtin: true, locked: false },
  { key: 'name', label: 'Full name', type: 'text', required: true, enabled: true, builtin: true, locked: true },
  { key: 'motherName', label: "Mother's name", type: 'text', required: true, enabled: true, builtin: true, locked: false },
  { key: 'mobile', label: 'Mobile number', type: 'tel', required: true, enabled: true, builtin: true, locked: true, placeholder: '10 digit number', help: 'Your number is seen only by the organisers. It is never shown on the auction screen.' },
  { key: 'email', label: 'Email', type: 'email', required: false, enabled: true, builtin: true, locked: false },
  { key: 'role', label: 'Playing role', type: 'select', required: true, enabled: true, builtin: true, locked: true, options: ROLES, fixedOptions: true },
  { key: 'battingStyle', label: 'Batting', type: 'select', required: false, enabled: true, builtin: true, locked: false, options: BATTING, fixedOptions: true },
  { key: 'bowlingStyle', label: 'Bowling', type: 'select', required: false, enabled: true, builtin: true, locked: false, options: BOWLING },
  { key: 'age', label: 'Age', type: 'number', required: false, enabled: true, builtin: true, locked: false },
  { key: 'jerseyNumber', label: 'Jersey number', type: 'number', required: false, enabled: true, builtin: true, locked: false, placeholder: 'Optional' },
  { key: 'nationality', label: 'Nationality', type: 'text', required: false, enabled: true, builtin: true, locked: false, defaultValue: 'Indian' },
];

const text = (v, max) => String(v ?? '').trim().slice(0, max);
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const cleanOptions = (list) => {
  const out = [];
  (Array.isArray(list) ? list : String(list || '').split('\n')).forEach(o => {
    const t = text(o, 40);
    if (t && !out.includes(t)) out.push(t);
  });
  return out.slice(0, 25);
};

function fromBuiltin(d, s) {
  const f = { ...d };
  f.label = text(s.label, 60) || d.label;
  if (!d.locked) { f.required = bool(s.required, d.required); f.enabled = bool(s.enabled, d.enabled); }
  if (s.placeholder !== undefined) f.placeholder = text(s.placeholder, 80);
  if (s.help !== undefined) f.help = text(s.help, 200);
  if (!d.fixedOptions && d.type === 'select') {
    const o = cleanOptions(s.options);
    if (o.length) f.options = o;
  }
  if (f.enabled === false) f.required = false;
  return f;
}

function fromCustom(s) {
  const type = CUSTOM_TYPES.includes(s.type) ? s.type : 'text';
  const f = {
    key: s.key, label: text(s.label, 60) || 'Extra detail', type, builtin: false, locked: false,
    required: bool(s.required, false), enabled: bool(s.enabled, true),
    placeholder: text(s.placeholder, 80), help: text(s.help, 200),
  };
  if (type === 'select') { f.options = cleanOptions(s.options); if (!f.options.length) f.options = ['Yes', 'No']; }
  if (!f.enabled) f.required = false;
  return f;
}

// saved list (or nothing) -> complete, clean list in the saved order
function mergeFields(saved) {
  const defaults = new Map(DEFAULT_FIELDS.map(f => [f.key, f]));
  const out = [];
  const seen = new Set();
  for (const s of Array.isArray(saved) ? saved : []) {
    if (!s || typeof s.key !== 'string' || seen.has(s.key)) continue;
    const d = defaults.get(s.key);
    if (d) out.push(fromBuiltin(d, s));
    else if (/^c_[a-z0-9]{4,14}$/.test(s.key)) out.push(fromCustom(s));
    else continue;
    seen.add(s.key);
  }
  for (const d of DEFAULT_FIELDS) if (!seen.has(d.key)) out.push({ ...d });   // built-ins can never go missing
  return out;
}

const publicFields = (fields) => fields.filter(f => f.enabled).map(f => ({
  key: f.key, label: f.label, type: f.type, required: !!f.required, builtin: f.builtin,
  options: f.options || undefined, placeholder: f.placeholder || '', help: f.help || '', defaultValue: f.defaultValue || '',
}));

module.exports = { ROLES, BATTING, BOWLING, CUSTOM_TYPES, DEFAULT_FIELDS, mergeFields, publicFields };