/* Baromatch — le navigateur d’une autre appli. Instagram, Messenger ou TikTok ouvrent les liens chez eux : ce qui s’y garde ne se
   retrouve ni dans Safari ni dans Chrome. La page le dit AVANT que la place soit gardée, et tend la sortie quand il y en a une ; après,
   elle n’envoie plus personne ailleurs. Une devinette sur le nom du navigateur ne ferme jamais rien : elle ne fait qu’ajouter une ligne. */

const APPLIS = [
  [/Instagram/, "Instagram", (adresse) => `instagram://extbrowser/?url=${encodeURIComponent(adresse)}`],
  [/Barcelona/, "Threads", (adresse) => `barcelona://extbrowser/?url=${encodeURIComponent(adresse)}`],
  [/MessengerForiOS|FB_IAB\/(?:MESSENGER|Orca)/, "Messenger", (adresse) => `fb-messenger://extbrowser/?url=${encodeURIComponent(adresse)}`],
  [/FBAN|FBAV|FB_IAB|MetaIAB/, "Facebook", (adresse) => adresse.replace(/^https:/, "x-safari-https:")],
  [/musical_ly|BytedanceWebview|\btrill_/, "TikTok", null],
  [/Snapchat/, "Snapchat", null],
  [/\bLine\//, "Line", (adresse) => adresse.replace(/^https:/, "x-safari-https:")],
];

/** null dans un navigateur ordinaire ; sinon { nom, lien } : l’appli qui a ouvert la page, et de quoi en sortir (ou null). */
export function navigateurDUneAppli({ agent = navigator.userAgent, fenetre = window, adresse }) {
  const telegram = "TelegramWebview" in fenetre || "TelegramWebviewProxy" in fenetre;
  const trouvee = telegram ? [null, "Telegram", (vers) => vers.replace(/^https:/, "x-safari-https:")] : APPLIS.find(([signe]) => signe.test(agent));
  if (!trouvee) return null;
  const [, nom, surIphone] = trouvee;
  if (/Android/i.test(agent)) return { nom, lien: `intent://${adresse.replace(/^https:\/\//, "")}#Intent;scheme=https;end` };
  return { nom, lien: surIphone?.(adresse) ?? null };
}
