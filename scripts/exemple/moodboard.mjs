/** Planches d'ambiance des inspirations : une scène stylisée de la pièce, la palette et les matières. */

/** Teinte de l'échantillon de chaque matière. */
const MATERIAL_COLORS = {
  'Parquet chêne massif': '#d8b98c', 'Lin lavé': '#e6dccb', Jute: '#c9ad7f', Rotin: '#b98d5a',
  'Placage noyer': '#6f5a45', Terrazzo: '#d9d4cb', 'Laiton brossé': '#c8a45c', 'Verre fumé': '#6b6b6b',
  Cannage: '#d6b98b', Lin: '#eee7dc', 'Peinture terracotta mate': '#c7704b', Chêne: '#cfa877',
  Zellige: '#9db5a0', 'Chêne huilé': '#c9a67a', 'Robinetterie noir mat': '#1f2328', 'Terrazzo au sol': '#d9dcd8',
  'Peinture vert profond': '#2f4f46', 'Acier noir': '#2c3035', Feutre: '#8b949c',
  'Bois exotique': '#b98d62', Teck: '#a0774f', 'Graviers clairs': '#e4ddd0', 'Terre cuite': '#c7704b',
  'Enduit gratté fin': '#f1ede4', 'Aluminium anthracite': '#3d4349', 'Tuiles terre cuite': '#9c5a3c', Pierre: '#c8c2b5',
  'Mélaminé blanc': '#ffffff', Céramique: '#e8ecee', Osier: '#c8a679',
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** Scène dessinée (600 × 640), selon la pièce. p = palette. */
const SCENES = {
  salon: (p) => `
    <rect width="600" height="430" fill="${p[0]}"/>
    <rect x="60" y="70" width="190" height="250" rx="95" fill="#ffffff" opacity="0.7"/>
    <rect y="430" width="600" height="210" fill="${p[1]}"/>
    ${Array.from({ length: 12 }, (_, i) => `<line x1="${i * 55}" y1="430" x2="${i * 55 - 60}" y2="640" stroke="#000" opacity="0.06"/>`).join('')}
    <ellipse cx="300" cy="560" rx="240" ry="50" fill="#d9c7a5"/>
    <rect x="90" y="330" width="420" height="120" rx="30" fill="${p[2]}"/>
    <rect x="90" y="290" width="420" height="80" rx="30" fill="${p[2]}" opacity="0.85"/>
    <rect x="140" y="310" width="90" height="60" rx="18" fill="${p[0]}"/><rect x="380" y="310" width="90" height="60" rx="18" fill="${p[4]}"/>
    <rect x="230" y="500" width="140" height="18" rx="9" fill="${p[3]}"/>
    <line x1="520" y1="160" x2="520" y2="450" stroke="${p[3]}" stroke-width="6"/><path d="M480 160 h80 l-15 -50 h-50z" fill="${p[4]}"/>
    <circle cx="60" cy="430" r="45" fill="${p[3]}" opacity="0.8"/>`,
  cuisine: (p) => `
    <rect width="600" height="640" fill="${p[0]}"/>
    <rect x="30" y="60" width="540" height="150" fill="${p[1]}"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${40 + i * 132}" y="70" width="122" height="130" fill="${p[1]}" stroke="#000" stroke-opacity="0.15"/>`).join('')}
    <rect x="30" y="300" width="540" height="22" fill="${p[2]}"/>
    <rect x="30" y="322" width="540" height="140" fill="${p[1]}"/>
    <rect x="80" y="420" width="440" height="34" fill="${p[2]}"/>
    ${Array.from({ length: 60 }, (_, i) => `<circle cx="${85 + ((i * 37) % 430)}" cy="${425 + ((i * 13) % 24)}" r="${1 + (i % 3)}" fill="${['#b58b5c', '#8f9b94', '#d48c6a'][i % 3]}"/>`).join('')}
    <rect x="100" y="454" width="400" height="150" fill="${p[1]}"/>
    ${[160, 300, 440].map((x) => `<line x1="${x}" y1="0" x2="${x}" y2="250" stroke="${p[3]}" stroke-width="2"/><ellipse cx="${x}" cy="275" rx="38" ry="30" fill="#6b6b6b" opacity="0.55"/>`).join('')}
    <path d="M300 420 v-50 h30" stroke="${p[3]}" stroke-width="7" fill="none"/>`,
  chambre: (p) => `
    <rect width="600" height="440" fill="${p[0]}"/>
    <rect x="110" y="0" width="380" height="440" fill="${p[1]}"/>
    <rect y="440" width="600" height="200" fill="${p[2]}"/>
    <path d="M140 300 a160 160 0 0 1 320 0 v40 h-320z" fill="${p[3]}" opacity="0.9"/>
    ${Array.from({ length: 9 }, (_, i) => `<line x1="${170 + i * 32}" y1="200" x2="${170 + i * 32}" y2="340" stroke="${p[2]}" stroke-opacity="0.6"/>`).join('')}
    <rect x="120" y="340" width="360" height="160" rx="14" fill="#ffffff"/>
    <rect x="120" y="400" width="360" height="100" rx="10" fill="${p[0]}"/>
    <rect x="150" y="315" width="120" height="50" rx="16" fill="#ffffff" stroke="#e8e2da"/><rect x="330" y="315" width="120" height="50" rx="16" fill="#ffffff" stroke="#e8e2da"/>
    <rect x="40" y="420" width="70" height="80" fill="${p[3]}"/><rect x="490" y="420" width="70" height="80" fill="${p[3]}"/>
    <circle cx="75" cy="390" r="24" fill="${p[4]}"/><circle cx="525" cy="390" r="24" fill="${p[4]}"/>`,
  'salle-de-bain': (p) => `
    <rect width="600" height="640" fill="${p[0]}"/>
    ${Array.from({ length: 7 }, (_, r) => Array.from({ length: 6 }, (_, c) => `<rect x="${330 + c * 45}" y="${40 + r * 45}" width="43" height="43" fill="${p[1]}" opacity="${0.75 + ((r * 7 + c * 3) % 5) * 0.06}"/>`).join('')).join('')}
    <rect x="320" y="30" width="12" height="350" fill="#ffffff" opacity="0.6"/>
    <line x1="470" y1="70" x2="470" y2="330" stroke="${p[3]}" stroke-width="8"/><circle cx="470" cy="70" r="40" fill="${p[3]}"/>
    <rect x="40" y="330" width="230" height="110" fill="${p[4]}"/><ellipse cx="155" cy="325" rx="80" ry="14" fill="#ffffff"/>
    <rect x="80" y="90" width="150" height="190" rx="75" fill="#dfe7e4" stroke="${p[3]}" stroke-width="4"/>
    <rect y="470" width="600" height="170" fill="#d9dcd8"/>
    ${Array.from({ length: 80 }, (_, i) => `<circle cx="${(i * 53) % 600}" cy="${480 + ((i * 29) % 150)}" r="${1 + (i % 3)}" fill="${['#9db5a0', '#8b949c', '#c9a67a'][i % 3]}"/>`).join('')}`,
  bureau: (p) => `
    <rect width="600" height="640" fill="${p[1]}"/>
    ${[0, 1, 2].map((c) => [0, 1, 2, 3].map((r) => `<rect x="${40 + c * 120}" y="${40 + r * 95}" width="110" height="88" fill="${p[0]}" opacity="0.12"/>${Array.from({ length: 6 }, (_, b) => `<rect x="${48 + c * 120 + b * 14}" y="${62 + r * 95 + (b % 2) * 8}" width="11" height="${62 - (b % 2) * 8}" fill="${[p[2], p[3], '#c7704b', '#e2b763'][(b + r + c) % 4]}"/>`).join('')}`).join('')).join('')}
    <rect x="400" y="60" width="170" height="230" fill="#dfeaf0"/><rect x="400" y="60" width="170" height="230" fill="none" stroke="${p[4]}" stroke-width="8"/>
    <rect y="470" width="600" height="170" fill="${p[2]}"/>
    <rect x="300" y="400" width="280" height="22" fill="${p[2]}"/><rect x="310" y="422" width="10" height="140" fill="${p[4]}"/><rect x="560" y="422" width="10" height="140" fill="${p[4]}"/>
    <path d="M340 400 l30 -70 l40 20" stroke="${p[4]}" stroke-width="5" fill="none"/><path d="M400 340 l30 10 l-10 25z" fill="${p[4]}"/>
    <rect x="420" y="350" width="110" height="50" rx="4" fill="#1f2328"/>`,
  jardin: (p) => `
    <rect width="600" height="380" fill="#dfeef5"/>
    <circle cx="500" cy="90" r="45" fill="${p[4]}" opacity="0.8"/>
    <rect y="300" width="600" height="340" fill="${p[2]}" opacity="0.7"/>
    <polygon points="0,420 600,380 600,640 0,640" fill="${p[3]}"/>
    ${Array.from({ length: 14 }, (_, i) => `<line x1="0" y1="${430 + i * 16}" x2="600" y2="${392 + i * 18}" stroke="#7a5b3d" stroke-opacity="0.35"/>`).join('')}
    <rect x="220" y="440" width="200" height="16" fill="#8a6a49"/><rect x="235" y="456" width="10" height="70" fill="#8a6a49"/><rect x="395" y="456" width="10" height="70" fill="#8a6a49"/>
    <path d="M0 120 Q300 200 600 110" stroke="#5c6670" fill="none"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${25 + i * 50}" cy="${130 + Math.sin(i / 1.9) * 25 + 22}" r="7" fill="${p[4]}"/>`).join('')}
    <rect x="70" y="420" width="70" height="70" fill="#c7704b"/><line x1="105" y1="420" x2="105" y2="300" stroke="#6d4c3d" stroke-width="7"/>
    <ellipse cx="105" cy="270" rx="75" ry="55" fill="${p[1]}"/><ellipse cx="80" cy="250" rx="40" ry="30" fill="${p[2]}" opacity="0.6"/>
    ${Array.from({ length: 8 }, (_, i) => `<path d="M${470 + i * 14} 420 q${-10 + i * 3} -60 ${-20 + i * 6} -90" stroke="${p[1]}" stroke-width="3" fill="none"/>`).join('')}`,
  facade: (p) => `
    <rect width="600" height="640" fill="#dfeef5"/>
    <rect y="500" width="600" height="140" fill="${p[4]}" opacity="0.8"/>
    <polygon points="40,250 300,110 560,250" fill="${p[2]}"/>
    <rect x="70" y="250" width="460" height="250" fill="${p[0]}"/>
    <rect x="110" y="300" width="120" height="200" fill="${p[1]}"/><rect x="118" y="308" width="104" height="184" fill="#9fc3d6"/>
    <rect x="270" y="320" width="70" height="180" fill="${p[1]}"/>
    <rect x="380" y="300" width="110" height="110" fill="${p[1]}"/><rect x="388" y="308" width="94" height="94" fill="#9fc3d6"/>
    <rect x="0" y="520" width="600" height="14" fill="${p[3]}"/><rect x="180" y="470" width="300" height="60" fill="${p[1]}" opacity="0.85"/>
    ${Array.from({ length: 10 }, (_, i) => `<line x1="${190 + i * 30}" y1="472" x2="${190 + i * 30}" y2="528" stroke="${p[0]}" stroke-opacity="0.4"/>`).join('')}`,
  buanderie: (p) => `
    <rect width="600" height="640" fill="${p[0]}"/>
    <rect x="40" y="60" width="520" height="120" fill="#ffffff" stroke="${p[2]}"/>
    <rect x="40" y="320" width="520" height="20" fill="${p[3]}"/>
    ${[60, 210].map((x) => `<rect x="${x}" y="340" width="140" height="200" fill="#ffffff" stroke="${p[2]}"/><circle cx="${x + 70}" cy="440" r="48" fill="${p[1]}" stroke="${p[2]}" stroke-width="6"/>`).join('')}
    <rect x="380" y="340" width="170" height="200" fill="#ffffff" stroke="${p[2]}"/><rect x="400" y="300" width="120" height="30" fill="#ffffff" stroke="${p[2]}"/>
    ${[80, 200, 320].map((x) => `<path d="M${x} 250 h80 l-10 60 h-60z" fill="#c8a679"/>`).join('')}
    <rect y="540" width="600" height="100" fill="${p[1]}"/>`,
}

export function moodboardSvg(insp) {
  const p = insp.palette
  const scene = SCENES[insp.file](p)
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" font-family="Inter, 'Segoe UI', Arial, sans-serif">`]
  out.push(`<rect width="1200" height="800" fill="#faf8f4"/>`)
  out.push(`<defs><clipPath id="c"><rect x="40" y="80" width="600" height="640" rx="18"/></clipPath></defs>`)
  out.push(`<g clip-path="url(#c)"><g transform="translate(40 80)">${scene}</g></g>`)
  out.push(`<text x="40" y="52" font-size="16" letter-spacing="3" fill="#8b949c" font-weight="600">${esc(insp.room.toUpperCase())} · INSPIRATION</text>`)
  const title = insp.name
  const words = title.split(' ')
  const lines = []
  let cur = ''
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 24) {
      lines.push(cur.trim())
      cur = w
    } else cur += ' ' + w
  }
  lines.push(cur.trim())
  lines.forEach((l, i) => out.push(`<text x="690" y="${130 + i * 44}" font-size="36" font-weight="700" fill="#1f2328">${esc(l)}</text>`))
  let y = 150 + lines.length * 44
  out.push(`<text x="690" y="${y}" font-size="15" letter-spacing="2" fill="#8b949c" font-weight="600">PALETTE</text>`)
  y += 20
  p.forEach((c, i) => {
    out.push(`<rect x="${690 + i * 96}" y="${y}" width="84" height="84" rx="42" fill="${c}" stroke="#00000015"/>`)
    out.push(`<text x="${732 + i * 96}" y="${y + 108}" font-size="12" text-anchor="middle" fill="#5c6670">${c.toUpperCase()}</text>`)
  })
  y += 160
  out.push(`<text x="690" y="${y}" font-size="15" letter-spacing="2" fill="#8b949c" font-weight="600">MATIÈRES</text>`)
  insp.materials.forEach((m, i) => {
    const yy = y + 26 + i * 52
    out.push(`<rect x="690" y="${yy}" width="40" height="40" rx="8" fill="${MATERIAL_COLORS[m] ?? p[(i + 1) % p.length]}" stroke="#00000020"/>`)
    out.push(`<text x="746" y="${yy + 26}" font-size="20" fill="#1f2328">${esc(m)}</text>`)
  })
  out.push(`<text x="690" y="760" font-size="13" fill="#8b949c">Projet exemple · Maison Les Tilleuls</text>`)
  out.push('</svg>')
  return out.join('\n')
}
