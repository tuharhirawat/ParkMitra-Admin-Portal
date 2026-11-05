// Script to check WCAG AA contrast for the new tokens
function hexToRgb(hex) {
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  const num = parseInt(c, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(rgb) {
  const [r, g, b] = rgb.map(v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hex1, hex2) {
  const lum1 = relativeLuminance(hexToRgb(hex1));
  const lum2 = relativeLuminance(hexToRgb(hex2));
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);
  return (brightest + 0.05) / (darkest + 0.05);
}

const sets = [
  {
    name: 'Teal Dark',
    bg: '#0E1114',
    surface: '#151A1F',
    surface2: '#1C2228',
    text: '#E8ECEF',
    textMuted: '#9AA5AF',
    textSubtle: '#75808A',
    accent: '#14B8A6',
    onAccent: '#04201C',
    accentHover: '#2DD4BF',
    accentText: '#5EEAD4',
    success: '#4ADE80',
    warning: '#F5B83D',
    info: '#7DB8F7',
    danger: '#F87171',
    border: '#263039',
    borderStrong: '#34414C'
  },
  {
    name: 'Teal Light',
    bg: '#F4F5F5',
    surface: '#FFFFFF',
    surface2: '#F8F9F9',
    text: '#14181B',
    textMuted: '#566067',
    textSubtle: '#6B7680',
    accent: '#0F766E',
    onAccent: '#FFFFFF',
    accentHover: '#115E59',
    accentText: '#0F766E',
    success: '#15803D',
    warning: '#A16207',
    info: '#1D4ED8',
    danger: '#B91C1C',
    border: '#E3E6E8',
    borderStrong: '#CBD1D5'
  },
  {
    name: 'Amber Dark',
    bg: '#0E1114',
    surface: '#151A1F',
    surface2: '#1C2228',
    text: '#E8ECEF',
    textMuted: '#9AA5AF',
    textSubtle: '#75808A',
    accent: '#F2B33D',
    onAccent: '#1A1203',
    accentHover: '#F7C566',
    accentText: '#F5C461',
    success: '#4ADE80',
    warning: '#F5B83D',
    info: '#7DB8F7',
    danger: '#F87171',
    border: '#263039',
    borderStrong: '#34414C'
  },
  {
    name: 'Amber Light',
    bg: '#F4F5F5',
    surface: '#FFFFFF',
    surface2: '#F8F9F9',
    text: '#14181B',
    textMuted: '#566067',
    textSubtle: '#6B7680',
    accent: '#B45309',
    onAccent: '#FFFFFF',
    accentHover: '#92400E',
    accentText: '#92400E',
    success: '#15803D',
    warning: '#A16207',
    info: '#1D4ED8',
    danger: '#B91C1C',
    border: '#E3E6E8',
    borderStrong: '#CBD1D5'
  },
  {
    name: 'Sidebar (Dark Obsidian)',
    bg: '#0C0F12',
    surface: '#171C21',
    surface2: '#171C21',
    text: '#F1F4F5',
    textMuted: '#9AA5AF',
    textSubtle: '#75808A',
    border: '#20272D',
    borderStrong: '#263039'
  }
];

let failed = 0;

for (const s of sets) {
  console.log(`\n=== Testing ${s.name} ===`);
  const surfaces = [s.bg, s.surface, s.surface2];
  const surfaceNames = ['bg', 'surface', 'surface2'];

  for (let i = 0; i < surfaces.length; i++) {
    const surf = surfaces[i];
    const sName = surfaceNames[i];

    // Primary text: must be >= 4.5:1
    const crText = contrastRatio(s.text, surf);
    console.log(`text (${s.text}) on ${sName} (${surf}): ${crText.toFixed(2)} : 1 ${crText >= 4.5 ? '✓ PASS' : '✗ FAIL'}`);
    if (crText < 4.5) failed++;

    // Muted text: must be >= 4.5:1
    const crMuted = contrastRatio(s.textMuted, surf);
    console.log(`text-muted (${s.textMuted}) on ${sName} (${surf}): ${crMuted.toFixed(2)} : 1 ${crMuted >= 4.5 ? '✓ PASS' : '✗ FAIL'}`);
    if (crMuted < 4.5) failed++;

    // Subtle text: large/subtle >= 3.0:1 (or 4.5:1 if body)
    const crSubtle = contrastRatio(s.textSubtle, surf);
    console.log(`text-subtle (${s.textSubtle}) on ${sName} (${surf}): ${crSubtle.toFixed(2)} : 1 ${crSubtle >= 3.0 ? '✓ PASS (3:1)' : '✗ FAIL'}`);
    if (crSubtle < 3.0) failed++;

    // Accent text (if applicable)
    if (s.accentText) {
      const crAccentText = contrastRatio(s.accentText, surf);
      console.log(`accent-text (${s.accentText}) on ${sName} (${surf}): ${crAccentText.toFixed(2)} : 1 ${crAccentText >= 4.5 ? '✓ PASS (4.5:1)' : crAccentText >= 3.0 ? '✓ PASS (3:1)' : '✗ FAIL'}`);
      if (crAccentText < 4.5) console.log(`   (Note: if body text, needs 4.5:1. Current is ${crAccentText.toFixed(2)}:1)`);
    }

    // Semantic status text on surface
    if (s.success) {
      const crSuccess = contrastRatio(s.success, surf);
      const crWarning = contrastRatio(s.warning, surf);
      const crInfo = contrastRatio(s.info, surf);
      const crDanger = contrastRatio(s.danger, surf);
      console.log(`Status on ${sName}: Success=${crSuccess.toFixed(2)}, Warning=${crWarning.toFixed(2)}, Info=${crInfo.toFixed(2)}, Danger=${crDanger.toFixed(2)}`);
    }
  }

  // Button on-accent on accent
  if (s.accent && s.onAccent) {
    const crButton = contrastRatio(s.onAccent, s.accent);
    console.log(`Button onAccent (${s.onAccent}) on accent (${s.accent}): ${crButton.toFixed(2)} : 1 ${crButton >= 4.5 ? '✓ PASS' : '✗ FAIL'}`);
    if (crButton < 4.5) failed++;
  }
}

console.log(`\nTotal failures: ${failed}`);
