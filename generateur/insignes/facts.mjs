/* © Baromatch, tous droits réservés. Copie produite par generateur/outils/insignes/exporter.mjs (voir provenance.json) : ne pas modifier à la main. */
const SOURCE = /^(https:\/\/\S+)(.*)$/;
const LABEL = { city: 'ville', founded: 'fondation', stadium: 'coordonnées du stade' };
const PART = /(?:^|[(;])\s*(ville|fondation|coordonnées du stade)\s*:\s*«([^«»]*)»/g;
const AXIS = (hemispheres) => `(\\d{1,3})\\s*°\\s*(\\d{1,2})\\s*[′']\\s*(?:(\\d{1,2})\\s*[″"]\\s*)?([${hemispheres}])`;
const COORDINATES = new RegExp(`^\\s*${AXIS('NS')}\\s*,?\\s*${AXIS('EWO')}\\s*$`);
function words(text) {
    return ` ${text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .join(' ')} `;
}
export function coordinatesLabel({ lat, lon }, say) {
    const dm = (value, pos, neg) => {
        const abs = Math.abs(value);
        let deg = Math.floor(abs);
        let min = Math.round((abs - deg) * 60);
        if (min === 60) {
            deg += 1;
            min = 0;
        }
        return `${deg}°${String(min).padStart(2, '0')}′${value >= 0 ? pos : neg}`;
    };
    return `${dm(lat, 'N', 'S')} · ${dm(lon, 'E', say ? say('west', {}) : 'O')}`;
}
function axisToMinute(degrees, minutes, seconds, hemisphere, most) {
    let deg = Number(degrees);
    const sec = Number(seconds ?? 0);
    if (Number(minutes) >= 60 || sec >= 60 || deg * 3600 + Number(minutes) * 60 + sec > most * 3600)
        return null;
    let min = Math.floor((Number(minutes) * 60 + sec + 30) / 60);
    if (min === 60) {
        deg += 1;
        min = 0;
    }
    return `${deg}°${String(min).padStart(2, '0')}′${hemisphere === 'W' ? 'O' : hemisphere}`;
}
function quotedCoordinates(quote) {
    const read = COORDINATES.exec(quote);
    if (!read)
        return null;
    const lat = axisToMinute(read[1], read[2], read[3], read[4], 90);
    const lon = axisToMinute(read[5], read[6], read[7], read[8], 180);
    return lat && lon ? `${lat} · ${lon}` : null;
}
function noteSays(note, spec, kind) {
    for (const [, label, quote] of note.matchAll(PART)) {
        if (label !== LABEL[kind])
            continue;
        if (kind === 'city' && spec.city && words(spec.city).trim() && words(quote).includes(words(spec.city)))
            return true;
        if (kind === 'founded' && spec.founded !== undefined && words(quote).includes(` ${spec.founded} `))
            return true;
        if (kind === 'stadium' && spec.geography && quotedCoordinates(quote) === coordinatesLabel(spec.geography))
            return true;
    }
    return false;
}
export function sourceOf(spec, kind) {
    for (const entry of spec.sources ?? []) {
        const read = SOURCE.exec(entry);
        if (read && noteSays(read[2], spec, kind))
            return read[1];
    }
    return undefined;
}
