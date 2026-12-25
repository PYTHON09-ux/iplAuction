import './layouts.css';

export const THEMES = {
  classic: { name: 'Classic Gold', layout: 'classic', wipe: 'slash',   gold: '#e8b84a', accent: '#3b82f6', pn1: '#0f2a6b', pn2: '#08122e', bg: '#060a14', surface: '#0d1424', surface2: '#141d33' },
  royal:   { name: 'Royal Purple', layout: 'showcase', wipe: 'iris',    gold: '#f4c95d', accent: '#8b5cf6', pn1: '#3b1785', pn2: '#170a38', bg: '#0b0616', surface: '#150d29', surface2: '#1f153a' },
  fire:    { name: 'Power Play', layout: 'strips',   wipe: 'shutter', gold: '#ffb020', accent: '#ef4444', pn1: '#8f1720', pn2: '#2a070b', bg: '#120506', surface: '#1f0b0d', surface2: '#2d1215' },
  emerald: { name: 'Pitch Green', layout: 'strips',  wipe: 'slash',   gold: '#bef264', accent: '#10b981', pn1: '#05603f', pn2: '#03231a', bg: '#03100c', surface: '#0a1c16', surface2: '#102a21' },
  ice:     { name: 'Night Lights', layout: 'showcase', wipe: 'iris',    gold: '#67e8f9', accent: '#0ea5e9', pn1: '#075985', pn2: '#06202f', bg: '#030d14', surface: '#0a1923', surface2: '#112532' },
};

export const getTheme = (id) => THEMES[id] || THEMES.classic;

/* CSS variables for the viewer. Backgrounds change in dark mode only. */
export function themeVars(id, mode = 'dark') {
  const t = getTheme(id);
  const vars = {
    '--gold': t.gold, '--bid': t.gold, '--accent': t.accent, '--pn1': t.pn1, '--pn2': t.pn2,
    '--bc-glow1': `${t.accent}4d`, '--bc-glow2': `${t.gold}29`,
  };
  if (mode === 'light') {
    const deep = `color-mix(in srgb, ${t.accent} 80%, #000)`;
    return { ...vars, '--gold': deep, '--bid': deep };
  }
  return { ...vars, '--bg': t.bg, '--bc-bg': t.bg, '--surface': t.surface, '--surface2': t.surface2 };
}
