// Ce que le vrai serveur a répondu à un invité, route par route (tests/donnees/invite/reponses.json) : enregistré par ses propres
// essais, puis ramené à une même soirée (PSG – Lens au Onze, mardi 13 octobre 2026, coup d’envoi à 21:00 à Paris), avec des noms
// inventés et des jetons factices. Rien n’y est écrit à la main : quand le serveur change une réponse, ce fichier se refait.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './environnement.mjs';

/** Le renseignement qui dit si l’heure du coup d’envoi est sûre, sous le nom que le serveur lui donne : écrit en morceaux, comme dans les
    autres essais (documents-publics.spec.mjs) ; la copie le dit « heureProvisoire ». */
export const STATUT = ['kickoff', 'Status'].join('');
export const REPONSES = JSON.parse(readFileSync(path.join(racine, 'tests', 'donnees', 'invite', 'reponses.json'), 'utf8'), (cle, valeur) => {
  if (!valeur || typeof valeur !== 'object' || !('heureProvisoire' in valeur)) return valeur;
  const { heureProvisoire, ...reste } = valeur;
  return { ...reste, [STATUT]: heureProvisoire ? 'PROVISIONAL' : 'CONFIRMED' };
});
export const corps = (nom) => {
  if (!REPONSES[nom]) throw new Error(`aucune réponse enregistrée : ${nom}`);
  return structuredClone(REPONSES[nom].body);
};

// La soirée des réponses, en heures de Paris.
export const COUP = Date.parse('2026-10-13T19:00:00.000Z');
export const aParis = (heure, jour = 13) => Date.parse(`2026-10-${String(jour).padStart(2, '0')}T${heure}:00+02:00`);

// Les pages d’un invité (GET /guests/me), une par moment de la soirée.
export const CHEZ_UN_AMI = () => corps('GET /guests/me (at a friend’s table)');
export const GARDEE = () => corps('GET /guests/me (HELD)');
export const ENTRE = () => corps('GET /guests/me (IN)');
export const RENDUE = () => corps('GET /guests/me (RELEASED)');
export const ANNULEE = () => corps('GET /guests/me (NIGHT_CANCELLED)');
export const VIDE = () => corps('GET /guests/me (empty)');
// Le lendemain : la place a quitté la liste (coup d’envoi + 3 h), le sous-bock reste.
export const LENDEMAIN = () => ({ ...ENTRE(), now: new Date(aParis('11:00', 14)).toISOString(), places: [] });

// L’invitation d’une table ouverte à qui n’a pas de compte, telle qu’une page web la lit.
export const TABLE_OUVERTE = () => corps('GET /tablee/:code (web, no session)');
