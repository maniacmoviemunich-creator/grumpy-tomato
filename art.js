/* Plastische Illustrationen: SVG mit Verläufen, Glanzlichtern und weichen Schatten. */
(function () {
  'use strict';

  const stops = (list) => list.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
  const radial = (id, cx, cy, r, list) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(list)}</radialGradient>`;
  const linear = (id, list, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;

  const defs = [
    radial('g-pig', '36%', '26%', '78%', [[0, '#FFE3E8'], [0.32, '#FDB8C7'], [0.72, '#EC849E'], [1, '#B84E6C']]),
    radial('g-pig-dark', '40%', '25%', '85%', [[0, '#F39AB0'], [0.6, '#CF6682'], [1, '#93354F']]),
    linear('g-pig-leg', [[0, '#A9425F'], [0.35, '#E27F99'], [0.8, '#F39CB1'], [1, '#CC6580']]),
    radial('g-snout', '38%', '28%', '80%', [[0, '#FFEBEF'], [0.45, '#FFC1CE'], [1, '#E57F9A']]),
    radial('g-gold', '36%', '26%', '78%', [[0, '#FFF8CF'], [0.32, '#FFDC62'], [0.72, '#E0A21B'], [1, '#8E5B04']]),
    radial('g-gold-dark', '40%', '25%', '85%', [[0, '#F7C43C'], [0.6, '#BD8310'], [1, '#6F4703']]),
    linear('g-gold-leg', [[0, '#7D5203'], [0.35, '#D69A18'], [0.8, '#F4BE35'], [1, '#B87F0E']]),
    radial('g-gold-snout', '38%', '28%', '80%', [[0, '#FFFBE0'], [0.45, '#FFE58A'], [1, '#D89B17']]),
    radial('g-hole', '50%', '70%', '70%', [[0, '#B9516C'], [1, '#55182A']]),
    radial('g-eye', '38%', '30%', '75%', [[0, '#6B4350'], [0.55, '#2A141C'], [1, '#0C0508']]),
    radial('g-gloss', '50%', '50%', '50%', [[0, '#FFFFFF', 0.85], [0.55, '#FFFFFF', 0.3], [1, '#FFFFFF', 0]]),
    radial('g-shadow', '50%', '50%', '50%', [[0, '#2A0C08', 0.42], [0.6, '#2A0C08', 0.18], [1, '#2A0C08', 0]]),
    radial('g-blush', '50%', '50%', '50%', [[0, '#F2315A', 0.6], [1, '#F2315A', 0]]),
    radial('g-tom', '35%', '28%', '78%', [[0, '#FFA283'], [0.3, '#F8533C'], [0.7, '#D5271B'], [1, '#830C08']]),
    linear('g-leaf', [[0, '#9BDB7E'], [0.5, '#4E9E45'], [1, '#235C28']], 0.6, 1),
    linear('g-crown', [[0, '#FFF3A8'], [0.45, '#F8C21F'], [1, '#A86F03']], 0.4, 1),
    radial('g-red', '35%', '28%', '80%', [[0, '#FF8A78'], [0.5, '#D92B1D'], [1, '#7D0D07']]),
    radial('g-petal', '40%', '30%', '75%', [[0, '#FFFFFF'], [0.65, '#F4F0FA'], [1, '#BEB4D2']]),
    linear('g-lens', [[0, '#5E6070'], [0.45, '#1C1C24'], [1, '#050507']], 0.5, 1),
    radial('g-drop', '35%', '30%', '75%', [[0, '#E4F6FF'], [0.5, '#6FC0F2'], [1, '#2776B5']]),
    linear('g-coin', [[0, '#FFF0A6'], [0.5, '#E8B52C'], [1, '#9A6A08']], 0.7, 1),
    linear('g-silver', [[0, '#FFFFFF'], [0.55, '#CDD2DA'], [1, '#8C93A0']], 0.7, 1),
  ].join('');

  // Im Dokument statt in styles.css, damit url(#…) überall zuverlässig greift.
  const css = `
    .pb{fill:url(#g-pig)}.pd{fill:url(#g-pig-dark)}.pl{fill:url(#g-pig-leg)}.pn{fill:url(#g-snout)}
    .l6 .pb{fill:url(#g-gold)}.l6 .pd{fill:url(#g-gold-dark)}.l6 .pl{fill:url(#g-gold-leg)}.l6 .pn{fill:url(#g-gold-snout)}
    .tail-a{stroke:#BB5472}.tail-b{stroke:#F8AABD}.l6 .tail-a{stroke:#9C680A}.l6 .tail-b{stroke:#FFD45A}
    .rim{stroke:#FFCBD6}.l6 .rim{stroke:#FFF0AA}
  `;

  document.body.insertAdjacentHTML('afterbegin',
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><style>${css}</style><defs>${defs}</defs></svg>`);

  const leg = (x, y, h) => `<rect class="pl" x="${x}" y="${y}" width="36" height="${h}" rx="16"/><ellipse cx="${x + 18}" cy="${y + h - 5}" rx="14" ry="5" fill="#5E1C30" opacity=".28"/>`;
  const eye = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="10.5" fill="url(#g-eye)"/><circle cx="${x + 3}" cy="${y - 4}" r="3.4" fill="#fff"/><circle cx="${x - 3}" cy="${y + 4}" r="1.5" fill="#fff" opacity=".8"/>`;

  function pig(label) {
    return `<svg class="pig happy" viewBox="0 0 340 270" width="100%" role="img" aria-label="${label}">
      <ellipse cx="168" cy="244" rx="150" ry="21" fill="url(#g-shadow)"/>
      <path class="tail-a" d="M56 144 C14 148 8 104 36 104 C62 106 46 138 22 118" fill="none" stroke-width="12" stroke-linecap="round"/>
      <path class="tail-b" d="M55 141 C16 145 11 106 36 106" fill="none" stroke-width="4" stroke-linecap="round"/>
      ${leg(104, 186, 50)}${leg(218, 184, 50)}
      ${leg(68, 188, 56)}${leg(180, 190, 56)}
      <path class="pd" d="M188 90 C170 46 190 28 220 50 C236 62 230 80 214 94 Z"/>
      <ellipse class="pb" cx="164" cy="138" rx="118" ry="88"/>
      <path class="rim" d="M80 194 C118 228 204 232 246 206" fill="none" stroke-width="4" stroke-linecap="round" opacity=".55"/>
      <ellipse cx="112" cy="98" rx="56" ry="32" fill="url(#g-gloss)" transform="rotate(-28 112 98)"/>
      <ellipse cx="234" cy="162" rx="44" ry="29" fill="url(#g-shadow)"/>
      <path class="pd" d="M244 80 C260 36 296 34 298 66 C300 88 284 104 262 106 Z"/>
      <path class="pb" d="M246 76 C262 40 292 38 293 66 C292 84 278 98 262 101 Z"/>
      <path class="pd" d="M258 78 C268 56 284 52 284 69 C283 81 274 89 264 93 Z"/>
      <rect x="116" y="59" width="72" height="16" rx="8" fill="#8E3850" opacity=".75"/>
      <rect x="120" y="62" width="64" height="9" rx="4.5" fill="#26080F"/>
      <path d="M124 76 H180" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>
      <ellipse class="pd" cx="235" cy="154" rx="37" ry="29"/>
      <ellipse class="pn" cx="241" cy="149" rx="35" ry="27"/>
      <ellipse cx="233" cy="133" rx="18" ry="7" fill="url(#g-gloss)"/>
      <ellipse cx="229" cy="150" rx="6" ry="9.5" fill="url(#g-hole)"/><ellipse cx="253" cy="150" rx="6" ry="9.5" fill="url(#g-hole)"/>
      ${eye(212, 108)}${eye(260, 107)}
      <g fill="none" stroke="#3A1420" stroke-width="5.5" stroke-linecap="round">
        <path class="mood m-happy" d="M218 185 Q237 202 256 185"/>
        <path class="mood m-grumpy" d="M221 193 Q237 182 253 192"/>
        <path class="mood m-strained" d="M217 191 q9.5 -9 19 0 t19 0"/>
        <path class="mood m-brow" d="M198 89 L224 99 M273 88 L249 98"/>
      </g>
      <g class="mood m-strained"><path d="M310 78 C320 96 325 104 318 111 C311 117 301 113 301 104 C301 98 306 90 310 78 Z" fill="url(#g-drop)"/><circle cx="307" cy="101" r="2.5" fill="#fff"/></g>
      <g class="acc a1">
        <circle cx="192" cy="140" r="15" fill="url(#g-blush)"/>
        <ellipse cx="97" cy="82" rx="24" ry="17" fill="url(#g-shadow)"/>
        <g fill="url(#g-petal)"><circle cx="90" cy="58" r="11.5"/><circle cx="105" cy="69" r="11.5"/><circle cx="99" cy="87" r="11.5"/><circle cx="80" cy="87" r="11.5"/><circle cx="75" cy="69" r="11.5"/></g>
        <circle cx="90" cy="73" r="10" fill="url(#g-gold)"/><circle cx="87" cy="69" r="2.6" fill="#fff" opacity=".85"/>
      </g>
      <g class="acc a3">
        <ellipse cx="238" cy="222" rx="38" ry="15" fill="url(#g-shadow)"/>
        <path d="M236 214 C220 198 205 193 205 205 V224 C205 236 222 230 236 214 Z" fill="url(#g-red)"/>
        <path d="M236 214 C252 198 267 193 267 205 V224 C267 236 250 230 236 214 Z" fill="url(#g-red)"/>
        <ellipse cx="236" cy="214" rx="9.5" ry="11" fill="url(#g-red)" stroke="#6E0A05" stroke-width="1"/>
        <path d="M210 205 q7 -3 14 3 M247 207 q7 -6 14 -4" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".5"/>
      </g>
      <g class="acc a4">
        <ellipse cx="236" cy="68" rx="40" ry="11" fill="url(#g-shadow)"/>
        <path d="M205 62 L195 24 L218 41 L235 8 L252 41 L275 24 L265 62 Q235 77 205 62 Z" fill="url(#g-crown)" stroke="#9A6503" stroke-width="2" stroke-linejoin="round"/>
        <path d="M207 54 Q235 68 263 54" stroke="#FFF1A6" stroke-width="3" fill="none" stroke-linecap="round"/>
        <g fill="url(#g-crown)"><circle cx="195" cy="22" r="5.5"/><circle cx="235" cy="7" r="6"/><circle cx="275" cy="22" r="5.5"/></g>
        <circle cx="235" cy="50" r="6.5" fill="url(#g-red)"/><circle cx="233" cy="48" r="1.8" fill="#fff"/>
      </g>
      <g class="acc a5">
        <path d="M190 107 L160 97" stroke="#111117" stroke-width="6" stroke-linecap="round"/>
        <path d="M232 106 Q238 101 245 106" stroke="#111117" stroke-width="6" fill="none"/>
        <rect x="188" y="94" width="46" height="31" rx="14" fill="url(#g-lens)" stroke="#0B0B0F" stroke-width="3"/>
        <rect x="243" y="93" width="39" height="31" rx="14" fill="url(#g-lens)" stroke="#0B0B0F" stroke-width="3"/>
        <path d="M196 103 L209 99 M251 102 L262 98" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>
      </g>
    </svg>`;
  }

  const faces = [
    // grummelig
    `<path d="M27 51 L43 58 M73 51 L57 58" stroke="#3A0705" stroke-width="5" stroke-linecap="round"/>
     <circle cx="37" cy="63" r="5.5" fill="url(#g-eye)"/><circle cx="63" cy="63" r="5.5" fill="url(#g-eye)"/>
     <circle cx="39" cy="61" r="1.8" fill="#fff"/><circle cx="65" cy="61" r="1.8" fill="#fff"/>
     <path d="M40 80 Q50 71 60 80" stroke="#3A0705" stroke-width="4.5" fill="none" stroke-linecap="round"/>`,
    // erstaunt
    `<circle cx="36" cy="59" r="7" fill="url(#g-eye)"/><circle cx="64" cy="59" r="7" fill="url(#g-eye)"/>
     <circle cx="38.5" cy="56.5" r="2.4" fill="#fff"/><circle cx="66.5" cy="56.5" r="2.4" fill="#fff"/>
     <ellipse cx="50" cy="77" rx="6.5" ry="8" fill="url(#g-eye)"/>`,
    // fröhlich
    `<path d="M29 61 Q37 51 45 61 M55 61 Q63 51 71 61" stroke="#3A0705" stroke-width="4.5" fill="none" stroke-linecap="round"/>
     <path d="M36 71 Q50 88 64 71 Z" fill="#3A0705" stroke="#3A0705" stroke-width="3" stroke-linejoin="round"/>`,
  ];

  const leaf = 'M50 28 C45 21 40 14 32 11 C41 11 46 15 48 19 C49 12 53 7 60 4 C56 10 55 15 55 20 C62 16 71 15 80 20 C71 21 65 24 60 28 C67 30 71 36 72 43 C65 36 58 33 52 32 C47 36 40 40 31 41 C36 35 40 31 45 29 C38 26 30 25 21 28 C29 20 42 20 50 28 Z';

  function tomato(face) {
    return `<svg viewBox="0 0 100 106" width="100%" aria-hidden="true" focusable="false">
      <ellipse cx="50" cy="96" rx="46" ry="9" fill="url(#g-shadow)"/>
      <path d="M50 24 C67 14 95 27 95 57 C95 84 73 96 50 93 C27 96 5 84 5 57 C5 27 33 14 50 24 Z" fill="url(#g-tom)"/>
      <path d="M47 28 C30 40 25 70 39 91 M54 28 C71 40 76 70 61 91" stroke="#7A0804" stroke-width="3.5" fill="none" opacity=".17" stroke-linecap="round"/>
      <path d="M83 73 C76 85 64 90 54 90" stroke="#FFA68C" stroke-width="2.6" fill="none" opacity=".65" stroke-linecap="round"/>
      <ellipse cx="30" cy="44" rx="18" ry="12" fill="url(#g-gloss)" transform="rotate(-35 30 44)"/>
      <circle cx="24" cy="43" r="2.6" fill="#fff" opacity=".9"/>
      <path d="${leaf}" fill="#5C0A05" opacity=".35" transform="translate(1.5 3.5)"/>
      <path d="${leaf}" fill="url(#g-leaf)"/>
      <path d="M50 27 C49 19 52 13 58 9" stroke="#2C6330" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M49 24 C49 18 52 14 56 11" stroke="#A5E08A" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      ${faces[face % faces.length]}
    </svg>`;
  }

  // Vereinfachte 1-Euro-Münze: goldener Ring, silberner Kern, sichtbare Kante.
  function coin() {
    return `<svg viewBox="0 0 64 66" width="100%" aria-hidden="true" focusable="false">
      <circle cx="32" cy="35" r="29" fill="#8A5C05"/><circle cx="32" cy="31" r="29" fill="url(#g-coin)"/>
      <circle cx="32" cy="31" r="20" fill="url(#g-silver)" stroke="#9A7210" stroke-width="1"/>
      <text x="32" y="39" text-anchor="middle" font-size="22" font-weight="800" fill="#59606C" font-family="Inter, system-ui, sans-serif">1€</text>
      <path d="M12 22 Q20 8 36 6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
    </svg>`;
  }

  window.GTArt = { pig, tomato, coin };
})();
