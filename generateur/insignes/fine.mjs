/* © Baromatch, tous droits réservés. Copie produite par generateur/outils/insignes/exporter.mjs (voir provenance.json) : ne pas modifier à la main. */
import { withAlpha } from "./colour.mjs";
import { C, COASTER, EDGE, atLeastPx, seeded } from "./coaster.mjs";
import { node, num } from "./svg.mjs";
export const FINE = {
    lip: '#A89A7C',
    lipPx: 0.75,
    lipLarge: 1.6,
    lightTop: 0.05,
    lightBottom: 0.06,
    tinyBand: 66,
    tinyCap: 50,
    tinyCodeWidth: 146,
};
export function pixelSnap(size) {
    const unit = 200 / size;
    return (units) => Math.round(units / unit) * unit;
}
export function snappedCap(cap, size) {
    const unit = 200 / size;
    return Math.max(1, Math.round(cap / unit)) * unit;
}
export function deckledDisc(r, seed) {
    const rnd = seeded(`${seed}:deckle`);
    const points = 180;
    const phase = rnd() * Math.PI * 2;
    const phase2 = rnd() * Math.PI * 2;
    const parts = [];
    for (let i = 0; i < points; i += 1) {
        const a = (i / points) * 2 * Math.PI;
        const wobble = 0.32 * Math.sin(3 * a + phase) + 0.18 * Math.sin(7 * a + phase2);
        const fibre = (rnd() * 2 - 1) * 0.26;
        const rr = r + wobble + fibre;
        parts.push(`${num(C + rr * Math.sin(a))} ${num(C - rr * Math.cos(a))}`);
    }
    return `M${parts.join('L')}Z`;
}
function arc(r, from, to) {
    const p = (deg) => {
        const a = (deg * Math.PI) / 180;
        return `${num(C + r * Math.sin(a))} ${num(C - r * Math.cos(a))}`;
    };
    const large = to - from > 180 ? 1 : 0;
    return `M${p(from)}A${num(r)} ${num(r)} 0 ${large} 1 ${p(to)}`;
}
export function fineCardboard({ tier, size, surface, slug, board = COASTER.paper }) {
    const out = [];
    const large = tier === 'large';
    const px = (units, minPx) => atLeastPx(units, size, minPx);
    if (surface === 'night' && large) {
        out.push(node('circle', { cx: C, cy: num(C + px(4, 2)), r: num(EDGE + 1.5), fill: withAlpha('#000000', 0.22) }));
        out.push(node('circle', { cx: C, cy: num(C + px(1.8, 1)), r: num(EDGE + 0.4), fill: withAlpha('#000000', 0.4) }));
    }
    if (large) {
        out.push(node('circle', { cx: C, cy: num(C + px(FINE.lipLarge, 1.1)), r: EDGE, fill: FINE.lip }));
    }
    out.push(large ? node('path', { d: deckledDisc(EDGE, slug), fill: board }) : node('circle', { cx: C, cy: C, r: EDGE, fill: board }));
    if (surface === 'light') {
        const w = atLeastPx(1, size);
        out.push(node('circle', { cx: C, cy: C, r: num(EDGE - w / 2), fill: 'none', stroke: withAlpha(COASTER.ink, 0.6), strokeWidth: num(w) }));
    }
    if (large) {
        const w = px(0.9, 0.6);
        const shift = px(0.45, 0.4);
        out.push(node('circle', { cx: C, cy: num(C - shift), r: 92.4, fill: 'none', stroke: COASTER.ink, strokeOpacity: 0.16, strokeWidth: num(w) }));
        out.push(node('circle', { cx: C, cy: num(C + shift), r: 92.4, fill: 'none', stroke: COASTER.white, strokeOpacity: 0.55, strokeWidth: num(w) }));
        const lit = px(0.8, 0.7);
        out.push(node('path', { d: arc(EDGE - lit / 2, -70, 70), fill: 'none', stroke: COASTER.white, strokeOpacity: 0.5, strokeWidth: num(lit), strokeLinecap: 'round' }));
        return out;
    }
    if (tier === 'small') {
        const w = atLeastPx(2, size);
        out.push(node('circle', { cx: C, cy: C, r: num(92 - (w - 2) / 2), fill: 'none', stroke: COASTER.rimDark, strokeWidth: num(w) }));
    }
    const edge = atLeastPx(0, size, 1);
    out.push(node('path', { d: arc(EDGE - edge / 2, -62, 62), fill: 'none', stroke: COASTER.white, strokeOpacity: 0.75, strokeWidth: num(edge) }));
    out.push(node('path', { d: arc(EDGE - edge / 2, 118, 242), fill: 'none', stroke: FINE.lip, strokeWidth: num(edge) }));
    return out;
}
export function roomLight(id) {
    return [
        node('defs', undefined, [
            node('linearGradient', { id, x1: '0.15', y1: '0', x2: '0.85', y2: '1' }, [
                node('stop', { offset: '0', stopColor: COASTER.white, stopOpacity: FINE.lightTop }),
                node('stop', { offset: '0.45', stopColor: COASTER.white, stopOpacity: 0 }),
                node('stop', { offset: '0.6', stopColor: COASTER.ink, stopOpacity: 0 }),
                node('stop', { offset: '1', stopColor: COASTER.ink, stopOpacity: FINE.lightBottom }),
            ]),
        ]),
        node('circle', { cx: C, cy: C, r: EDGE, fill: `url(#${id})` }),
    ];
}
export function labelRules(box, length, gap, weight, fill, opacity) {
    const y = num(box.y + box.height / 2 - weight / 2);
    return [
        node('rect', { x: num(box.x - gap - length), y, width: num(length), height: num(weight), fill, fillOpacity: opacity }),
        node('rect', { x: num(box.x + box.width + gap), y, width: num(length), height: num(weight), fill, fillOpacity: opacity }),
    ];
}
export function starPath(x, y, r) {
    const pts = [];
    for (let i = 0; i < 10; i += 1) {
        const a = (i * Math.PI) / 5;
        const rr = i % 2 === 0 ? r : r * 0.4;
        pts.push(`${num(x + rr * Math.sin(a))} ${num(y - rr * Math.cos(a))}`);
    }
    return `M${pts.join('L')}Z`;
}
export function titleStars(count, top, colour) {
    const n = Math.max(0, Math.min(5, Math.floor(count)));
    if (!n)
        return [];
    const r = 6.2;
    const step = 14.5;
    const y = top - 12;
    const x0 = C - ((n - 1) * step) / 2;
    const d = Array.from({ length: n }, (_, i) => starPath(x0 + i * step, y, r)).join('');
    return [node('path', { d, fill: colour, stroke: COASTER.ink, strokeOpacity: 0.85, strokeWidth: 0.9, strokeLinejoin: 'round' })];
}
