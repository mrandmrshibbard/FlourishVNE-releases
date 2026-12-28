
const STAR_POINTS = '0,-30 7.05,-9.71 28.53,-9.27 11.41,3.71 17.63,24.27 0,12 -17.63,24.27 -11.41,3.71 -28.53,-9.27 -7.05,-9.71';

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900" preserveAspectRatio="none">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4f2"/><stop offset="1" stop-color="#d9f0fb"/></linearGradient></defs>
<rect width="1600" height="900" fill="url(#sky)"/>
<circle cx="1390" cy="150" r="80" fill="#ffd54a"/>
<g fill="#ffffff" opacity="0.92"><ellipse cx="300" cy="140" rx="110" ry="40"/><ellipse cx="385" cy="118" rx="80" ry="45"/><ellipse cx="900" cy="205" rx="120" ry="38"/><ellipse cx="985" cy="182" rx="70" ry="40"/></g>
<ellipse cx="420" cy="770" rx="760" ry="300" fill="#8ccf6a"/>
<ellipse cx="1300" cy="810" rx="700" ry="320" fill="#6fbf54"/>
<rect x="0" y="720" width="1600" height="180" fill="#5aa845"/>
<polygon points="590,900 640,730 700,730 780,900" fill="#e8d3a2"/>
<rect x="610" y="300" width="50" height="100" fill="#8b5a3c"/>
<rect x="380" y="430" width="360" height="300" fill="#f2a65a"/>
<polygon points="350,440 560,280 770,440" fill="#c4473a"/>
<rect x="420" y="500" width="110" height="90" fill="#bfe3f5" stroke="#ffffff" stroke-width="8"/>
<line x1="475" y1="500" x2="475" y2="590" stroke="#ffffff" stroke-width="6"/><line x1="420" y1="545" x2="530" y2="545" stroke="#ffffff" stroke-width="6"/>
<rect x="610" y="590" width="80" height="140" fill="#7a4a2c"/><circle cx="675" cy="665" r="6" fill="#ffd54a"/>
<rect x="1170" y="480" width="60" height="260" fill="#8b5a3c"/>
<circle cx="1200" cy="420" r="150" fill="#3f9b3a"/>
<circle cx="1105" cy="475" r="90" fill="#46a840"/><circle cx="1295" cy="475" r="90" fill="#46a840"/>
<g fill="#e5483b"><circle cx="1130" cy="395" r="18"/><circle cx="1270" cy="350" r="18"/><circle cx="1215" cy="510" r="18"/><circle cx="1085" cy="505" r="16"/><circle cx="1170" cy="300" r="16"/></g>
<g fill="#ffffff"><rect x="820" y="705" width="16" height="85"/><rect x="860" y="705" width="16" height="85"/><rect x="900" y="705" width="16" height="85"/><rect x="940" y="705" width="16" height="85"/><rect x="980" y="705" width="16" height="85"/><rect x="1020" y="705" width="16" height="85"/><rect x="812" y="730" width="232" height="12"/><rect x="812" y="765" width="232" height="12"/></g>
<g><circle cx="180" cy="820" r="12" fill="#f7a8d0"/><circle cx="420" cy="845" r="12" fill="#ffd54a"/><circle cx="1120" cy="840" r="12" fill="#f7a8d0"/><circle cx="1380" cy="790" r="12" fill="#ffffff"/><circle cx="1480" cy="860" r="12" fill="#ffd54a"/><circle cx="80" cy="760" r="12" fill="#ffffff"/></g>
<g transform="translate(1250 430)"><polygon points="${STAR_POINTS}" fill="#ffe14d" stroke="#d9a400" stroke-width="3"/></g>
<g transform="translate(900 830) rotate(-15)"><circle r="22" fill="none" stroke="#e7b416" stroke-width="10"/><g fill="#e7b416"><rect x="18" y="-6" width="70" height="12"/><rect x="70" y="4" width="10" height="18"/><rect x="54" y="4" width="10" height="14"/></g></g>
<g transform="translate(300 770)"><rect x="-10" y="0" width="20" height="30" fill="#f5f0e1"/><path d="M-36,4 A36,30 0 0 1 36,4 Z" fill="#e5483b"/><circle cx="-14" cy="-10" r="5" fill="#ffffff"/><circle cx="10" cy="-14" r="6" fill="#ffffff"/><circle cx="20" cy="-2" r="4" fill="#ffffff"/></g>
</svg>`;

export const STARTER_PICTURE_URL = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SVG)
    .replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/'/g, '%27');

export const STARTER_HIDDEN_SPOTS: { name: string; shape: 'circle' | 'rect'; x: number; y: number; w: number; h: number }[] = [
    { name: '⭐', shape: 'circle', x: 75.6, y: 43.3, w: 5, h: 8.9 },
    { name: '🔑', shape: 'rect', x: 54, y: 86.4, w: 8.2, h: 9.6 },
    { name: '🍄', shape: 'circle', x: 15.9, y: 81.3, w: 5.6, h: 8.9 },
];

export function spotsOnStarter(spots: { x: number; y: number; w: number; h: number }[] | undefined): boolean {
    const near = (a: number, b: number) => Math.abs(a - b) < 0.05;
    return (spots || []).some(h => STARTER_HIDDEN_SPOTS.some(s => near(s.x, h.x) && near(s.y, h.y) && near(s.w, h.w) && near(s.h, h.h)));
}

export function stagePicture(resolved: string | null | undefined, starter: boolean | undefined): string | null {
    return resolved || (starter ? STARTER_PICTURE_URL : null);
}

const CHANGED_SVG = SVG
    .replace('<circle cx="1390" cy="150" r="80" fill="#ffd54a"/>', '<circle cx="1390" cy="150" r="80" fill="#ff8a3d"/>')
    .replace('<rect x="610" y="590" width="80" height="140" fill="#7a4a2c"/>', '<rect x="610" y="590" width="80" height="140" fill="#2f6fb0"/>')
    .replace('<rect x="610" y="300" width="50" height="100" fill="#8b5a3c"/>', '');
export const STARTER_CHANGED_URL = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(CHANGED_SVG)
    .replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/'/g, '%27');
export const STARTER_DIFF_SPOTS: { name: string; shape: 'circle' | 'rect'; x: number; y: number; w: number; h: number }[] = [
    { name: '☀️', shape: 'circle', x: 81.4, y: 7, w: 11, h: 19.5 },
    { name: '🚪', shape: 'rect', x: 37.5, y: 64.5, w: 6.2, h: 17.5 },
    { name: '🏠', shape: 'rect', x: 37, y: 32, w: 5.5, h: 13 },
];
