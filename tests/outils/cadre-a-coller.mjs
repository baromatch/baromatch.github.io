// Ce qui doit être vrai de la page que d’autres sites montrent dans un cadre, et de la ligne qu’ils collent, quel que soit le dessin choisi.
// Rend la liste des fautes : vide, tout est vrai.
import { gzipSync } from 'node:zlib';

export const POIDS_MAX = 10 * 1024;
const NOTRE_SITE = 'https://baromatch.fr/';

// La page du cadre : légère, sans script ni cookie, rien chargé d’ailleurs, hors des moteurs, ses liens s’ouvrent hors du cadre.
export const fautesDuCadre = (html) => {
  const fautes = [];
  const poids = gzipSync(html).length;
  if (poids >= POIDS_MAX) fautes.push(`trop lourde : ${poids} octets`);
  if (/<script\b/i.test(html)) fautes.push('un script');
  if (/\son[a-z]+\s*=\s*["']/i.test(html)) fautes.push('un geste écrit en script');
  if (/http-equiv\s*=\s*["']?set-cookie/i.test(html)) fautes.push('un cookie');
  if (/<(?:img|link|iframe|source|video|audio|embed|object)\b[^>]*\b(?:src|srcset|href|data)\s*=\s*["'](?!data:)/i.test(html.replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi, ''))) fautes.push('un fichier chargé à part');
  if (/@import\b|url\(\s*["']?(?!data:|#)/i.test(html)) fautes.push('un style ou une police chargés à part');
  if (!/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) fautes.push('ouverte aux moteurs de recherche');
  if (!/<html\b[^>]*\blang=["']fr["']/i.test(html)) fautes.push('sa langue n’est pas dite');
  if (!/heure de Paris/i.test(html.replace(/&nbsp;|\u00a0/g, ' '))) fautes.push('« heure de Paris » n’est pas écrit');
  for (const [balise] of html.matchAll(/<a\b[^>]*>/gi)) {
    if (!/\btarget=["']_blank["']/i.test(balise) || !/\brel=["'][^"']*noopener/i.test(balise)) fautes.push(`un lien qui s’ouvre dans le cadre : ${balise}`);
  }
  return fautes;
};

// La ligne à coller : une seule ligne, un cadre qui se nomme et n’attend pas, un vrai lien à côté, qui porte notre nom et pas une phrase de recherche.
export const fautesDeLaLigne = (ligne) => {
  const fautes = [];
  if (/[\r\n]/.test(ligne.trim())) fautes.push('plus d’une ligne');
  if (/<script\b/i.test(ligne)) fautes.push('un script');
  const cadre = ligne.match(/<iframe\b[^>]*>/i)?.[0];
  if (!cadre) return [...fautes, 'pas de cadre'];
  if (!cadre.includes(`src="${NOTRE_SITE}`)) fautes.push('le cadre ne vient pas de baromatch.fr');
  if (!/\btitle="[^"]{10,}"/.test(cadre)) fautes.push('le cadre n’a pas de nom pour un lecteur d’écran');
  if (!/\bloading="lazy"/.test(cadre)) fautes.push('le cadre se charge avant d’être vu');
  const liens = [...ligne.replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '').matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
  if (liens.length !== 1) return [...fautes, `${liens.length} lien à côté du cadre, il en faut un`];
  const [, attributs, texte] = liens[0];
  if (!attributs.includes(`href="${NOTRE_SITE}`)) fautes.push('le lien ne mène pas à baromatch.fr');
  // Google tient pour artificiels les liens posés par un module, et demande nofollow (« A reminder about widget links », 8 septembre 2016).
  if (!/\brel="[^"]*\bnofollow\b/.test(attributs)) fautes.push('le lien du module n’est pas en nofollow');
  if (texte.trim() !== 'Baromatch') fautes.push(`le lien ne porte pas notre seul nom : « ${texte} »`);
  if (/display:\s*none|visibility:\s*hidden|\bhidden\b/i.test(ligne)) fautes.push('quelque chose de caché');
  return fautes;
};
