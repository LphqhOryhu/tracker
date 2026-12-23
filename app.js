'use strict';

// ---------- Données ----------
const CLE = 'suivi-volley-v1';
const DEMO = new URLSearchParams(location.search).has('demo');
const JOUR = 864e5;

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const date = (s) => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j); };
const aujourdhui = () => iso(new Date());
const fr = (s, long) => date(s).toLocaleDateString('fr-FR', long
  ? { weekday: 'long', day: 'numeric', month: 'long' }
  : { day: 'numeric', month: 'short', year: '2-digit' });
const nb = (v, dec = 1) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: dec });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tri = (l) => [...l].sort((a, b) => a.d.localeCompare(b.d));

const defaut = () => ({
  profil: { taille: 193, objectif: 105, debut: '2027-01-03' },
  poids: [], tours: [], bilan: [], seance: [], fitbit: [], jeu: [], prep: {},
  courses: { mois: null, frais: null, coche: {} },
  file: [], // saisies pas encore envoyées à la base
});

function charger() {
  if (DEMO) return demo();
  try { return Object.assign(defaut(), JSON.parse(localStorage.getItem(CLE)) || {}); }
  catch { return defaut(); }
}
function sauver() { if (!DEMO) localStorage.setItem(CLE, JSON.stringify(etat)); }

function demo() {
  const e = defaut();
  const debut = new Date(Date.now() - 84 * JOUR);
  e.profil.debut = iso(debut);
  for (let j = 0; j <= 84; j++) {
    const d = iso(new Date(debut.getTime() + j * JOUR));
    const js = date(d).getDay();
    if ([0, 2, 4].includes(js)) e.poids.push({ d, v: Math.round((116.4 - j * 0.07 + Math.sin(j * 1.7) * 0.6) * 10) / 10 });
    if (j % 14 === 0) e.tours.push({ d, taille: 112 - j * 0.075, hanches: 114 - j * 0.05, cou: 42 - j * 0.008, poitrine: 116 - j * 0.03, cuisse: 68 - j * 0.02, bras: 38 });
    if (j % 28 === 0) e.bilan.push({ d, pompes: 12 + j / 7, gainage: 45 + j, squats: 28 + j / 6, debout: 252, sautSans: 285 + j / 14, sautAvec: 292 + j / 10, fc: 68 - j / 20, pas: 6200 + j * 25, sommeil: 7 });
    if ([1, 4, 5].includes(js)) e.seance.push({ d, type: js === 5 ? 'Bourg-Achard matchs' : 'Volley ASPTT', confiance: Math.min(10, Math.round(4 + j / 20 + Math.sin(j))) });
  }
  for (const l of [e.tours, e.bilan]) for (const x of l) for (const k in x) if (typeof x[k] === 'number') x[k] = Math.round(x[k] * 10) / 10;
  return e;
}

let etat = charger();

// ---------- Définitions ----------
const TYPES = {
  poids: { nom: 'Poids', champs: [{ k: 'v', l: 'Poids', u: 'kg', pas: 0.1 }] },
  tours: {
    nom: 'Tours', champs: [
      { k: 'taille', l: 'Taille (nombril)', u: 'cm', pas: 0.5 }, { k: 'hanches', l: 'Hanches', u: 'cm', pas: 0.5 },
      { k: 'cou', l: 'Cou', u: 'cm', pas: 0.5 }, { k: 'poitrine', l: 'Poitrine', u: 'cm', pas: 0.5 },
      { k: 'cuisse', l: 'Cuisse', u: 'cm', pas: 0.5 }, { k: 'bras', l: 'Bras', u: 'cm', pas: 0.5 },
    ],
  },
  bilan: {
    nom: 'Bilan', champs: [
      { k: 'pompes', l: 'Pompes max', u: '', pas: 1 }, { k: 'gainage', l: 'Gainage max', u: 's', pas: 1 },
      { k: 'squats', l: 'Squats en 60 s', u: '', pas: 1 }, { k: 'debout', l: 'Hauteur debout', u: 'cm', pas: 1 },
      { k: 'sautSans', l: 'Saut sans élan', u: 'cm', pas: 1 }, { k: 'sautAvec', l: 'Saut avec élan', u: 'cm', pas: 1 },
      { k: 'fc', l: 'FC au repos', u: 'bpm', pas: 1 }, { k: 'pas', l: 'Pas par jour', u: '', pas: 100 },
      { k: 'sommeil', l: 'Sommeil', u: 'h', pas: 0.1 },
    ],
  },
  seance: { nom: 'Séance', champs: [] },
};
const SEANCES = ['Volley ASPTT', 'Bourg-Achard entraînement', 'Bourg-Achard matchs', 'Renfo maison', 'Autre'];

// Indexé par Date.getDay() : 0 = dimanche.
const SEMAINE = [
  { j: 'Dimanche', t: 'Renfo maison', h: '30 min le matin', s: 'Renfo maison' },
  { j: 'Lundi', t: 'Volley ASPTT', h: '20h-21h30', s: 'Volley ASPTT' },
  { j: 'Mardi', t: 'Renfo maison', h: '30 min vers 17h', s: 'Renfo maison' },
  { j: 'Mercredi', t: 'Bourg-Achard (entraînement) ou repos', h: '20h-23h, une semaine sur deux', s: 'Bourg-Achard entraînement' },
  { j: 'Jeudi', t: 'Volley ASPTT', h: '20h-21h30', s: 'Volley ASPTT' },
  { j: 'Vendredi', t: 'Matchs à Bourg-Achard', h: '20h-22h30', s: 'Bourg-Achard matchs' },
  { j: 'Samedi', t: 'Repos ou balade', h: '45 min', s: 'Autre' },
];

const PREP = [
  ['aria', 'Commander le pèse-personne Aria Air'],
  ['balance', 'Commander la balance de cuisine'],
  ['metre', 'Acheter un mètre ruban'],
  ['semelles', 'Acheter les semelles gel Decathlon'],
  ['alim', 'Noter mon alimentation 3 jours (28-30 déc.)'],
  ['mesures', 'Pesées et tours de départ (1er-3 janv.)'],
  ['photos', 'Photos face, profil et dos'],
  ['tests', 'Tests pompes, gainage, squats (3 janv.)'],
  ['saut', 'Mesures de saut et vidéo d\'attaque (4 janv.)'],
];

// ---------- Calculs ----------
function navy(t) {
  if (!t.taille || !t.cou || t.taille <= t.cou) return null;
  return 495 / (1.0324 - 0.19077 * Math.log10(t.taille - t.cou) + 0.15456 * Math.log10(etat.profil.taille)) - 450;
}

// Moyenne glissante : pour chaque pesée, moyenne des pesées des 7 derniers jours.
function moyenne7() {
  const p = tri(etat.poids);
  return p.map((x) => {
    const t = date(x.d).getTime();
    const f = p.filter((y) => { const u = date(y.d).getTime(); return u <= t && u > t - 7 * JOUR; });
    return { d: x.d, v: f.reduce((s, y) => s + y.v, 0) / f.length };
  });
}

const champ = (src, f) => () => tri(etat[src]).map((x) => ({ d: x.d, v: typeof f === 'string' ? x[f] : f(x) })).filter((p) => p.v != null && !Number.isNaN(p.v));

const fitbitOuBilan = (k) => () => (etat.fitbit.some((x) => x[k] != null) ? champ('fitbit', k)() : champ('bilan', k)());

const METRIQUES = {
  poids: { l: 'Poids', u: 'kg', serie: moyenne7 },
  taille: { l: 'Tour de taille', u: 'cm', serie: champ('tours', 'taille') },
  hanches: { l: 'Tour de hanches', u: 'cm', serie: champ('tours', 'hanches') },
  gras: { l: 'Masse grasse (US Navy)', u: '%', serie: champ('tours', navy) },
  detente: { l: 'Détente avec élan', u: 'cm', serie: champ('bilan', (b) => (b.sautAvec && b.debout ? b.sautAvec - b.debout : null)) },
  pompes: { l: 'Pompes max', u: '', serie: champ('bilan', 'pompes') },
  gainage: { l: 'Gainage max', u: 's', serie: champ('bilan', 'gainage') },
  squats: { l: 'Squats en 60 s', u: '', serie: champ('bilan', 'squats') },
  confiance: { l: 'Confiance en attaque', u: '/10', serie: champ('seance', 'confiance') },
  fc: { l: 'FC au repos', u: 'bpm', serie: fitbitOuBilan('fc') },
  pas: { l: 'Pas par jour', u: '', serie: fitbitOuBilan('pas') },
  sommeil: { l: 'Sommeil', u: 'h', serie: fitbitOuBilan('sommeil') },
};

// ---------- Synchronisation (Supabase) ----------
// L'app lit et écrit toujours en local. Chaque modification est mise en file,
// envoyée à la base dès qu'il y a du réseau, puis la base fait référence.
const SB_URL = 'https://aotgvgwnzpnmyqfqqyep.supabase.co';
const SB_CLE = 'sb_publishable_S31o6f5WmYSWZ31vd0c7pg_2WvTMLvd'; // clé publique, protégée par les règles RLS
const REGLAGES_D = '2000-01-01';
const LISTES = ['poids', 'tours', 'bilan', 'seance', 'fitbit', 'jeu']; // les types stockés sous forme de liste datée
const sb = !DEMO && window.supabase ? window.supabase.createClient(SB_URL, SB_CLE) : null;
let session = null, enCours = false, sync = { etat: 'local', msg: '' };

function empiler(t, d, donnees) {
  etat.file = etat.file.filter((o) => !(o.type === t && o.d === d));
  etat.file.push({ type: t, d, donnees: donnees || {}, supprime: !donnees });
}
const empilerReglages = () => empiler('reglages', REGLAGES_D, { profil: etat.profil, prep: etat.prep, courses: etat.courses });
const lireReglages = (r) => { etat.profil = r.profil; etat.prep = r.prep || {}; etat.courses = Object.assign(defaut().courses, r.courses); };
function empilerTout(supprimer) {
  for (const t of LISTES) for (const x of etat[t]) empiler(t, x.d, supprimer ? null : x);
}

function rejouer(o) {
  if (o.type === 'reglages') { lireReglages(o.donnees); return; }
  etat[o.type] = etat[o.type].filter((x) => x.d !== o.d);
  if (!o.supprime) etat[o.type].push(Object.assign({}, o.donnees, { d: o.d }));
}

function appliquer(lignes) {
  for (const t of LISTES) {
    etat[t] = lignes.filter((r) => r.type === t && !r.supprime).map((r) => Object.assign({}, r.donnees, { d: r.d }));
  }
  const reg = lignes.find((r) => r.type === 'reglages' && !r.supprime);
  if (reg && reg.donnees.profil) lireReglages(reg.donnees);
  for (const o of etat.file) rejouer(o); // les saisies faites pendant l'échange restent prioritaires
}

const saisieEnCours = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement && document.activeElement.tagName);

async function synchroniser() {
  if (!sb || !session || enCours) return;
  enCours = true; majBadge();
  let relance = false;
  try {
    const envoi = [...etat.file];
    if (envoi.length) {
      const maj = new Date().toISOString();
      const { error } = await sb.from('entrees').upsert(
        envoi.map((o) => ({ user_id: session.user.id, type: o.type, d: o.d, donnees: o.donnees, supprime: o.supprime, maj })),
        { onConflict: 'user_id,type,d' });
      if (error) throw error;
      etat.file = etat.file.filter((o) => !envoi.includes(o));
      sauver();
    }
    const lignes = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await sb.from('entrees').select('type,d,donnees,supprime').order('d').order('type').range(i, i + 999);
      if (error) throw error;
      lignes.push(...data);
      if (data.length < 1000) break;
    }
    const enLocal = LISTES.reduce((n, t) => n + etat[t].length, 0);
    if (!lignes.length && enLocal && !etat.file.length) {
      // Première connexion avec des saisies déjà faites sur ce téléphone : on les envoie.
      empilerTout(); empilerReglages(); sauver();
    } else {
      const avant = JSON.stringify(etat);
      appliquer(lignes); cloturer(); sauver();
      if (JSON.stringify(etat) !== avant && !saisieEnCours()) rendre(false);
    }
    sync = { etat: 'ok', msg: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) };
    relance = etat.file.length > 0;
  } catch (e) {
    sync = { etat: navigator.onLine ? 'erreur' : 'attente', msg: (e && e.message) || String(e) };
  } finally {
    enCours = false; majBadge();
    if (relance) setTimeout(synchroniser, 0);
  }
}

function texteSync() {
  const n = etat.file.length;
  if (!session) return '';
  if (enCours) return 'Synchronisation en cours…';
  if (sync.etat === 'erreur') return `Erreur de synchronisation : ${sync.msg}`;
  if (n) return `${n} saisie${n > 1 ? 's' : ''} en attente d'envoi`;
  return sync.etat === 'ok' ? `Dernière synchronisation à ${sync.msg}` : '';
}

function majBadge() {
  const n = etat.file.length;
  document.getElementById('badge').textContent = DEMO ? 'Données de démonstration'
    : !session ? 'Non connecté'
    : enCours ? 'Synchronisation…'
    : sync.etat === 'erreur' ? 'Erreur de synchro'
    : n ? `${n} en attente` : 'Synchronisé';
  const e = document.getElementById('etat-sync');
  if (e) e.textContent = texteSync();
}

// ---------- Fitbit (Google Health API, via la fonction serveur "fitbit") ----------
const fitbit = { connecte: localStorage.getItem('fitbit-connecte') === '1', enCours: false, msg: '', demarre: false };

// Retour de l'écran d'autorisation Google : ?code=...&state=... dans l'adresse.
const retour = new URLSearchParams(location.search);
let codeGoogle = null;
if (retour.has('state') && (retour.has('code') || retour.has('error'))) {
  if (retour.get('state') !== sessionStorage.getItem('oauth-etat')) fitbit.msg = 'Retour Google inattendu, recommence la connexion.';
  else if (retour.has('error')) fitbit.msg = 'Autorisation Google refusée.';
  else codeGoogle = retour.get('code');
  sessionStorage.removeItem('oauth-etat');
  history.replaceState(null, '', location.pathname + '#donnees');
}

async function fonction(corps) {
  const { data, error } = await sb.functions.invoke('fitbit', { body: corps });
  if (error) throw error;
  if (data.erreur) throw new Error(data.erreur);
  return data;
}

function fixerFitbit(connecte) {
  fitbit.connecte = connecte;
  if (connecte) localStorage.setItem('fitbit-connecte', '1'); else localStorage.removeItem('fitbit-connecte');
}

function majFitbit(redessiner) {
  if (onglet === 'donnees' && redessiner && !saisieEnCours()) { rendre(false); return; }
  const e = document.getElementById('etat-fitbit');
  if (e) e.textContent = fitbit.enCours ? 'Récupération en cours…' : fitbit.msg;
}

async function connecterFitbit() {
  try {
    const etatOauth = crypto.randomUUID();
    sessionStorage.setItem('oauth-etat', etatOauth);
    location.href = (await fonction({ action: 'url', etat: etatOauth })).url;
  } catch (e) { fitbit.msg = `Erreur : ${e.message}`; majFitbit(); }
}

async function deconnecterFitbit() {
  try { await fonction({ action: 'deconnecter' }); fixerFitbit(false); fitbit.msg = ''; }
  catch (e) { fitbit.msg = `Erreur : ${e.message}`; }
  majFitbit(true);
}

async function syncFitbit() {
  if (!sb || !session || !fitbit.connecte || fitbit.enCours) return;
  fitbit.enCours = true; majFitbit();
  let change = 0;
  try {
    const r = await fonction({ action: 'sync', jours: 35 });
    for (const [d, j] of Object.entries(r.jours || {})) {
      const a = etat.fitbit.find((x) => x.d === d) || {};
      if (a.pas === j.pas && a.sommeil === j.sommeil && a.fc === j.fc) continue;
      const neuf = Object.assign({ d }, j);
      etat.fitbit = etat.fitbit.filter((x) => x.d !== d).concat(neuf);
      empiler('fitbit', d, neuf); change++;
    }
    // Une pesée saisie à la main n'est jamais écrasée par celle de la balance.
    for (const [d, v] of Object.entries(r.poids || {})) {
      const a = etat.poids.find((x) => x.d === d);
      if (a && (a.src !== 'fitbit' || a.v === v)) continue;
      const neuf = { d, v, src: 'fitbit' };
      etat.poids = etat.poids.filter((x) => x.d !== d).concat(neuf);
      empiler('poids', d, neuf); change++;
    }
    localStorage.setItem('fitbit-maj', String(Date.now()));
    const rates = Object.entries(r.erreurs || {}).map(([k, m]) => `${k} (${m})`);
    const heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    fitbit.msg = `Dernière récupération à ${heure} : ${change} jour${change > 1 ? 's' : ''} mis à jour.`
      + (rates.length ? ` Non récupéré : ${rates.join(', ')}.` : '');
  } catch (e) {
    if (e.message === 'reconnexion') { fixerFitbit(false); fitbit.msg = 'Autorisation Google expirée, reconnecte Fitbit.'; }
    else fitbit.msg = `Erreur : ${e.message}`;
  } finally {
    fitbit.enCours = false;
    if (change) { sauver(); synchroniser(); }
    if (change && onglet !== 'donnees' && !saisieEnCours()) rendre(false);
    majFitbit(true);
  }
}

// À l'ouverture de session : terminer une connexion Google en cours, puis récupérer les données si elles datent.
async function demarrerFitbit() {
  if (fitbit.demarre) return;
  fitbit.demarre = true;
  try {
    if (codeGoogle) {
      await fonction({ action: 'echanger', code: codeGoogle });
      codeGoogle = null; fixerFitbit(true); localStorage.removeItem('fitbit-maj');
    } else {
      fixerFitbit((await fonction({ action: 'etat' })).connecte);
    }
  } catch (e) {
    // Fonction serveur absente ou hors ligne : on garde le dernier état connu.
    if (codeGoogle) fitbit.msg = `Connexion Fitbit impossible : ${e.message}`;
  }
  majFitbit(true);
  if (Date.now() - Number(localStorage.getItem('fitbit-maj') || 0) > 6 * 3600e3) syncFitbit();
}

// ---------- Quêtes ----------
// Chaque quête validée rapporte des points : ils font monter le niveau (jamais perdu)
// et servent de monnaie pour les récompenses. Une quête obligatoire ratée coûte la moitié de ses points.
const CATS = { ali: 'Alimentation', spo: 'Sport', mai: 'Maison', vie: 'Équilibre', sui: 'Suivi' };
const QUETES_JOUR = [
  { id: 'ali:proteines', l: 'Protéines à chaque repas', p: 10 },
  { id: 'ali:legumes', l: 'Légumes midi et soir', p: 10 },
  { id: 'ali:grignotage', l: 'Pas de grignotage', p: 10 },
  { id: 'ali:eau', l: '2 litres d\'eau', p: 5 },
  { id: 'ali:liquide', l: 'Zéro calorie liquide', p: 5, jours: [1, 2, 3, 4, 5] },
  { id: 'spo:marche', l: 'Marche de 20 min le midi', p: 10, jours: [1, 2, 3, 4, 5] },
  { id: 'spo:seance', l: (js) => SEMAINE[js].t, p: 25, jours: [0, 1, 2, 4, 5] },
  { id: 'spo:bonus', l: (js) => (js === 3 ? 'Entraînement à Bourg-Achard' : 'Balade de 45 min'), p: 15, jours: [3, 6], bonus: true },
  { id: 'mai:vaisselle', l: 'Vaisselle du jour', p: 5 },
  { id: 'mai:rangement', l: 'Rangement 10 min', p: 5 },
  // Validée par Fitbit quand la nuit est connue, à la main sinon.
  { id: 'vie:sommeil', l: 'Nuit de 7 h ou plus', p: 10, auto: (d) => { const f = etat.fitbit.find((x) => x.d === d); return f && f.sommeil != null ? f.sommeil >= 7 : null; } },
  { id: 'vie:couple', l: 'Un moment à deux sans écran', p: 10, bonus: true },
  { id: 'sui:pesee', l: 'Pesée du matin', p: 5, jours: [0, 3, 5], aller: 'poids', auto: (d) => etat.poids.some((x) => x.d === d) },
  { id: 'sui:confiance', l: 'Noter ma confiance après le volley', p: 5, jours: [1, 4, 5], aller: 'seance', auto: (d) => etat.seance.some((x) => x.d === d && x.confiance) },
];
const QUETES_SEMAINE = [
  { id: 'mai:lessive', l: 'Lessive lancée, étendue et rangée', p: 20 },
  { id: 'mai:aspirateur', l: 'Aspirateur et sols', p: 20 },
  { id: 'ali:cuisine', l: 'Cuisiner en avance (riz, pâtes, poulet)', p: 20 },
];
const RECOMPENSES = [
  { id: 'wow', l: '1 heure de WoW', c: 50 },
  { id: 'wow2', l: 'Créneau WoW de 2 heures', c: 100 },
  { id: 'wow-soiree', l: 'Soirée WoW complète', c: 200 },
  { id: 'repas', l: 'Repas plaisir', c: 250 },
  { id: 'sortie', l: 'Sortie ou resto à deux', c: 400 },
];
const TITRES = [[1, 'Remplaçant'], [3, 'Joueur de loisir'], [6, 'Titulaire'], [10, 'Pointu en devenir'], [15, 'Attaquant'], [20, 'Pointu confirmé'], [30, 'Terreur du filet']];
const BONUS_PARFAIT = 20, POINTS_COURSES = 20;
const seuil = (n) => 50 * n * (n - 1); // points cumulés pour atteindre le niveau n

const decalerJour = (d, n) => { const x = date(d); x.setDate(x.getDate() + n); return iso(x); };
const lundi = (d) => decalerJour(d, -((date(d).getDay() + 6) % 7));

// Copie modifiable de la journée de jeu d'une date.
function jourJeu(d) {
  const e = etat.jeu.find((x) => x.d === d);
  return Object.assign({ d, faites: {}, achats: [] }, e ? JSON.parse(JSON.stringify(e)) : {});
}
function ecrireJeu(e) { etat.jeu = etat.jeu.filter((x) => x.d !== e.d).concat(e); empiler('jeu', e.d, e); }

function quetesDu(d) {
  const js = date(d).getDay();
  return QUETES_JOUR.filter((q) => !q.jours || q.jours.includes(js))
    .map((q) => Object.assign({}, q, { l: typeof q.l === 'function' ? q.l(js) : q.l, etatAuto: q.auto ? q.auto(d) : null }));
}

// Applique les validations automatiques et le bonus de journée parfaite. Renvoie vrai si la journée a changé.
function majJour(e) {
  const avant = JSON.stringify(e.faites), qs = quetesDu(e.d);
  for (const q of qs) {
    if (q.etatAuto === true) e.faites[q.id] = q.p;
    else if (q.etatAuto === false) delete e.faites[q.id];
  }
  if (qs.filter((q) => !q.bonus).every((q) => e.faites[q.id])) e.faites['bonus:parfait'] = BONUS_PARFAIT;
  else delete e.faites['bonus:parfait'];
  return JSON.stringify(e.faites) !== avant;
}

function bilanJeu() {
  let xp = 0, sorties = 0;
  const cat = {};
  for (const e of etat.jeu) {
    for (const [id, p] of Object.entries(e.faites || {})) { xp += p; const c = id.split(':')[0]; cat[c] = (cat[c] || 0) + p; }
    sorties += (e.perte || 0) + (e.achats || []).reduce((t, a) => t + a.c, 0);
  }
  let niveau = 1;
  while (xp >= seuil(niveau + 1)) niveau++;
  return { xp, pieces: Math.max(0, xp - sorties), cat, niveau, titre: TITRES.filter(([n]) => n <= niveau).pop()[1] };
}

function carteNiveau(b, pied = '') {
  const bas = seuil(b.niveau), haut = seuil(b.niveau + 1), part = (b.xp - bas) / (haut - bas), tour = 2 * Math.PI * 26;
  return `<section class="heros">
    <div class="heros-haut">
      <svg class="anneau" viewBox="0 0 64 64" width="72" height="72" role="img" aria-label="${Math.round(part * 100)} % du chemin vers le niveau ${b.niveau + 1}">
        <circle cx="32" cy="32" r="26" class="piste"/>
        <circle cx="32" cy="32" r="26" class="arc" stroke-dasharray="${(part * tour).toFixed(1)} ${tour.toFixed(1)}" transform="rotate(-90 32 32)"/>
        <text x="32" y="39" text-anchor="middle">${b.niveau}</text>
      </svg>
      <div><p class="heros-sur">Niveau ${b.niveau}</p><h2>${esc(b.titre)}</h2>
        <p class="heros-sous">${nb(b.xp, 0)} / ${nb(haut, 0)} points</p></div>
    </div>
    <div class="heros-stats">
      <div><b>${nb(b.pieces, 0)}</b><span>points à dépenser</span></div>
      <div><b>${serie()}</b><span>journées parfaites d'affilée</span></div>
    </div>${pied}</section>`;
}

let minuterieToast = 0;
function toast(texte, fete) {
  const t = document.getElementById('toast');
  t.textContent = texte;
  t.className = 'toast vu' + (fete ? ' fete' : '');
  clearTimeout(minuterieToast);
  minuterieToast = setTimeout(() => { t.className = 'toast' + (fete ? ' fete' : ''); }, fete ? 3500 : 1800);
}

// Clôt les journées passées : validations automatiques, puis pénalité des quêtes obligatoires ratées.
// Aucune pénalité avant la date de début du plan, et jamais plus que les points disponibles.
function cloturer() {
  if (!etat.jeu.length) return false;
  const auj = aujourdhui();
  let change = false;
  for (let d = tri(etat.jeu)[0].d, garde = 0; d < auj && garde < 400; d = decalerJour(d, 1), garde++) {
    const e = jourJeu(d);
    if (e.clos) continue;
    majJour(e);
    let perte = 0;
    if (d >= etat.profil.debut) for (const q of quetesDu(d)) if (!q.bonus && !e.faites[q.id]) perte += Math.ceil(q.p / 2);
    e.clos = true; e.perte = 0;
    ecrireJeu(e);
    e.perte = Math.min(perte, bilanJeu().pieces);
    ecrireJeu(e);
    change = true;
  }
  return change;
}

function serie() {
  let n = 0;
  const auj = aujourdhui(), parfait = (d) => !!(etat.jeu.find((x) => x.d === d) || { faites: {} }).faites['bonus:parfait'];
  for (let d = decalerJour(auj, -1); parfait(d); d = decalerJour(d, -1)) n++;
  return n + (parfait(auj) ? 1 : 0);
}

// Jour de la semaine en cours où une quête hebdomadaire a été validée, ou null.
function faiteCetteSemaine(id) {
  const debut = lundi(aujourdhui());
  const e = etat.jeu.find((x) => x.d >= debut && x.faites && x.faites[id]);
  return e ? e.d : null;
}

let queteAnimee = null;
function basculerQuete(id) {
  const auj = aujourdhui(), e = jourJeu(auj);
  const q = quetesDu(auj).find((x) => x.id === id) || QUETES_SEMAINE.find((x) => x.id === id);
  if (!q) return;
  const avant = bilanJeu().niveau, parfaitAvant = !!e.faites['bonus:parfait'];
  if (e.faites[id]) delete e.faites[id]; else e.faites[id] = q.p;
  majJour(e); ecrireJeu(e); sauver();
  queteAnimee = id; rendre(false); queteAnimee = null;
  const apres = bilanJeu();
  if (apres.niveau > avant) toast(`Niveau ${apres.niveau} atteint : ${apres.titre}`, true);
  else if (e.faites['bonus:parfait'] && !parfaitAvant) toast(`Journée parfaite : +${q.p} et +${BONUS_PARFAIT} points`, true);
  else if (e.faites[id]) toast(`+${q.p} points`);
  synchroniser();
}

function acheter(id) {
  const r = RECOMPENSES.find((x) => x.id === id);
  if (!r || bilanJeu().pieces < r.c || !confirm(`Dépenser ${r.c} points pour « ${r.l} » ?`)) return;
  const e = jourJeu(aujourdhui());
  e.achats.push({ id: r.id, c: r.c });
  ecrireJeu(e); sauver(); rendre(false); synchroniser();
  toast(`Récompense débloquée : ${r.l}`, true);
}

function remplirDemoJeu() {
  for (let j = 12; j >= 1; j--) {
    const e = jourJeu(decalerJour(aujourdhui(), -j));
    for (const q of quetesDu(e.d)) if ((j + q.p) % 5) e.faites[q.id] = q.p;
    majJour(e); e.clos = true; e.perte = j % 3 ? 5 : 0;
    etat.jeu.push(e);
  }
}

// ---------- Courses ----------
const COURSES = {
  mois: [
    ['Flocons d\'avoine', '2,5 kg'], ['Riz', '4 kg'], ['Pâtes', '4 kg'],
    ['Purée ou pulpe de tomate (briques de 500 g)', '12'], ['Thon au naturel', '12 boîtes'],
    ['Sardines ou maquereaux', '8 boîtes'], ['Lentilles ou pois chiches', '8 boîtes'],
    ['Légumes en conserve', '8 boîtes'], ['Légumes surgelés nature', '6 kg'],
    ['Steaks hachés 5 % surgelés', '1 boîte de 10'], ['Blancs de poulet', '1,2 kg'],
    ['Huile d\'olive', '1 litre'], ['Amandes, noix ou cacahuètes nature', '1 kg'],
    ['Oignons, ail, herbes, épices', 'selon le stock'],
  ],
  frais: [
    ['Skyr nature (pots de 450 g)', '9 ou 10'], ['Fromage blanc nature (pots de 1 kg)', '3'],
    ['Œufs', '12 à 18'], ['Jambon blanc (paquets de 4 tranches)', '2'], ['Fromage râpé', '1 sachet de 200 g'],
    ['Bananes, dont la moitié vertes', '7 ou 8'], ['Pommes ou clémentines', '2 kg'],
  ],
};
const RYTHME = { mois: 30, frais: 14 };

// Quelle course est à faire aujourd'hui, et le texte du rappel.
function rappelCourses() {
  const auj = aujourdhui(), c = etat.courses;
  const depuis = (d) => (d ? Math.round((date(auj) - date(d)) / JOUR) : null);
  const jm = depuis(c.mois), jf = depuis(c.frais);
  if (jm == null) return { du: 'mois', txt: 'Grosse course du mois à faire avant le début du plan.' };
  if (jm >= RYTHME.mois) return { du: 'mois', txt: `Grosse course du mois à refaire : la dernière date de ${jm} jours.` };
  if (jf >= RYTHME.frais) return { du: 'frais', txt: `Course de frais à faire : la dernière date de ${jf} jours.` };
  return { du: null, txt: `Prochaine course de frais le ${fr(decalerJour(c.frais, RYTHME.frais))}, prochaine grosse course le ${fr(decalerJour(c.mois, RYTHME.mois))}.` };
}

function finirCourse(quoi) {
  const auj = aujourdhui(), c = etat.courses;
  if (!confirm(quoi === 'mois' ? 'Valider la grosse course du mois (frais compris) ?' : 'Valider la course de frais ?')) return;
  c.frais = auj;
  if (quoi === 'mois') { c.mois = auj; c.coche = {}; }
  else for (const k of Object.keys(c.coche)) if (k[0] === 'f') delete c.coche[k];
  const e = jourJeu(auj);
  e.faites['mai:courses'] = POINTS_COURSES;
  ecrireJeu(e); empilerReglages(); sauver(); rendre(false); synchroniser();
  toast(`Course validée : +${POINTS_COURSES} points`);
}

// ---------- Graphique ----------
function pasRond(r) {
  const p = Math.pow(10, Math.floor(Math.log10(r)));
  const f = r / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

function graphique(hote, pts, o = {}) {
  if (!pts.length) { hote.innerHTML = '<p class="vide">Pas encore de données.</p>'; return; }
  const brut = o.brut || [];
  const W = Math.max(280, hote.clientWidth || 340), H = 220;
  const m = { h: 18, d: 56, b: 24, g: 38 };
  const tous = pts.concat(brut);
  const ts = tous.map((p) => date(p.d).getTime());
  let x0 = Math.min(...ts), x1 = Math.max(...ts);
  if (x0 === x1) { x0 -= JOUR; x1 += JOUR; }
  const vs = tous.map((p) => p.v);
  if (o.objectif != null) vs.push(o.objectif);
  let y0 = Math.min(...vs), y1 = Math.max(...vs);
  const marge = (y1 - y0) * 0.1 || Math.abs(y1) * 0.05 || 1;
  const pas = pasRond((y1 - y0 + 2 * marge) / 4);
  y0 = Math.floor((y0 - marge) / pas) * pas;
  y1 = Math.ceil((y1 + marge) / pas) * pas;
  const X = (d) => m.g + (date(d).getTime() - x0) / (x1 - x0) * (W - m.g - m.d);
  const Y = (v) => m.h + (y1 - v) / (y1 - y0) * (H - m.h - m.b);
  const dec = pas < 1 ? 1 : 0;

  let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(o.nom || '')}">`;
  for (let v = y0; v <= y1 + pas / 2; v += pas) {
    s += `<line x1="${m.g}" x2="${W - m.d}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grille)"/>`;
    s += `<text x="${m.g - 6}" y="${Y(v) + 4}" text-anchor="end">${nb(v, dec)}</text>`;
  }
  const dMin = iso(new Date(x0)), dMax = iso(new Date(x1));
  s += `<text x="${m.g}" y="${H - 6}">${fr(dMin)}</text>`;
  s += `<text x="${W - m.d}" y="${H - 6}" text-anchor="end">${fr(dMax)}</text>`;
  if (o.objectif != null) {
    s += `<line x1="${m.g}" x2="${W - m.d}" y1="${Y(o.objectif)}" y2="${Y(o.objectif)}" stroke="var(--axe)" stroke-dasharray="4 4"/>`;
    s += `<text x="${m.g + 4}" y="${Y(o.objectif) - 5}">Objectif ${nb(o.objectif)} ${esc(o.u || '')}</text>`;
  }
  for (const p of brut) s += `<circle cx="${X(p.d)}" cy="${Y(p.v)}" r="3" fill="var(--serie-claire)"/>`;
  s += `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.d).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('')}" fill="none" stroke="var(--serie)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (!brut.length && pts.length <= 30) {
    for (const p of pts) s += `<circle cx="${X(p.d)}" cy="${Y(p.v)}" r="4" fill="var(--serie)" stroke="var(--surface)" stroke-width="2"/>`;
  }
  const der = pts[pts.length - 1];
  s += `<circle cx="${X(der.d)}" cy="${Y(der.v)}" r="4" fill="var(--serie)" stroke="var(--surface)" stroke-width="2"/>`;
  s += `<text class="fort" x="${X(der.d) + 8}" y="${Y(der.v) + 4}">${nb(der.v)}${o.u ? ' ' + esc(o.u) : ''}</text>`;
  s += `<g class="viseur" visibility="hidden"><line y1="${m.h}" y2="${H - m.b}" stroke="var(--axe)"/><circle r="5" fill="var(--serie)" stroke="var(--surface)" stroke-width="2"/></g>`;
  s += '</svg><div class="bulle" hidden></div>';
  hote.innerHTML = s;

  const svg = hote.querySelector('svg'), viseur = hote.querySelector('.viseur'), bulle = hote.querySelector('.bulle');
  const bouger = (ev) => {
    const r = svg.getBoundingClientRect();
    const px = (ev.clientX - r.left) * (W / r.width);
    let p = pts[0];
    for (const q of pts) if (Math.abs(X(q.d) - px) < Math.abs(X(p.d) - px)) p = q;
    viseur.setAttribute('visibility', 'visible');
    viseur.querySelector('line').setAttribute('x1', X(p.d));
    viseur.querySelector('line').setAttribute('x2', X(p.d));
    viseur.querySelector('circle').setAttribute('cx', X(p.d));
    viseur.querySelector('circle').setAttribute('cy', Y(p.v));
    const b = brut.find((q) => q.d === p.d);
    bulle.innerHTML = `<b>${nb(p.v)}${o.u ? ' ' + esc(o.u) : ''}</b>${b ? ` · pesée ${nb(b.v)}` : ''}<br>${fr(p.d)}`;
    bulle.hidden = false;
    const gauche = X(p.d) * (r.width / W);
    bulle.style.left = Math.min(Math.max(0, gauche - bulle.offsetWidth / 2), r.width - bulle.offsetWidth) + 'px';
  };
  const cacher = () => { viseur.setAttribute('visibility', 'hidden'); bulle.hidden = true; };
  svg.addEventListener('pointermove', bouger);
  svg.addEventListener('pointerdown', bouger);
  svg.addEventListener('pointerleave', cacher);
}

// ---------- Vues ----------
const vue = document.getElementById('vue');
let onglet = 'accueil', type = 'poids', metrique = 'poids';

function tuile(nom, serie, u, mot) {
  if (!serie.length) return `<div class="tuile"><div class="nom">${nom}</div><div class="val">–</div><div class="delta">Pas encore de mesure</div></div>`;
  const a = serie[0].v, z = serie[serie.length - 1].v, diff = z - a;
  const delta = serie.length < 2 ? 'Première mesure'
    : `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${nb(Math.abs(diff))}${u ? ' ' + u : ''} ${mot || 'depuis le départ'}`;
  return `<div class="tuile"><div class="nom">${nom}</div><div class="val">${nb(z)} <small>${u}</small></div><div class="delta">${delta}</div></div>`;
}

const VUES = {
  accueil() {
    const auj = aujourdhui(), jour = SEMAINE[new Date().getDay()];
    const avant = Math.round((date(etat.profil.debut) - date(auj)) / JOUR);
    const moy = moyenne7();
    let h = `<section class="carte"><h2>${esc(fr(auj, true))}</h2>
      <p>${esc(jour.t)}</p><p class="sous">${esc(jour.h)}</p>
      <div class="actions"><button class="btn principal" data-aller="poids">Saisir mon poids</button>
      <button class="btn" data-aller="seance">Noter ma séance</button></div></section>`;

    const bj = bilanJeu(), qj = quetesDu(auj), ej = jourJeu(auj), rc = rappelCourses();
    h = carteNiveau(bj, `<button class="btn" data-onglet="quetes">${qj.filter((q) => ej.faites[q.id]).length} quêtes du jour validées sur ${qj.length}</button>`) + h;
    if (rc.du) h += `<section class="carte"><h2>Rappel courses</h2><p>${esc(rc.txt)}</p>
      <div class="actions"><button class="btn" data-onglet="courses">Ouvrir la liste</button></div></section>`;

    if (avant > 0) {
      const faits = PREP.filter(([k]) => etat.prep[k]).length;
      h += `<section class="carte"><h2>Préparation : début du plan dans ${avant} jour${avant > 1 ? 's' : ''}</h2>
        <p class="sous">${faits} sur ${PREP.length} étapes faites</p><ul class="coches">`
        + PREP.map(([k, l]) => `<li><label><input type="checkbox" data-prep="${k}" ${etat.prep[k] ? 'checked' : ''}><span>${esc(l)}</span></label></li>`).join('')
        + '</ul></section>';
    }

    if (moy.length) {
      const dep = moy[0].v, act = moy[moy.length - 1].v, obj = etat.profil.objectif;
      const part = dep > obj ? Math.min(1, Math.max(0, (dep - act) / (dep - obj))) : 0;
      h += `<section class="carte"><h2>Objectif ${nb(obj)} kg</h2>
        <div class="jauge" role="img" aria-label="${Math.round(part * 100)} % du chemin"><i style="width:${part * 100}%"></i></div>
        <p class="sous">${nb(Math.max(0, dep - act))} kg perdus sur ${nb(dep - obj)} · reste ${nb(Math.max(0, act - obj))} kg</p></section>`;
    }

    const conf = METRIQUES.confiance.serie().slice(-5);
    const confMoy = conf.length ? [{ v: conf.reduce((s, p) => s + p.v, 0) / conf.length }] : [];
    h += '<div class="tuiles">'
      + tuile('Poids moyen sur 7 jours', moy, 'kg')
      + tuile('Tour de taille', METRIQUES.taille.serie(), 'cm')
      + tuile('Masse grasse (US Navy)', METRIQUES.gras.serie(), '%')
      + tuile('Détente avec élan', METRIQUES.detente.serie(), 'cm')
      + tuile('Confiance en attaque', confMoy, '/10').replace('Première mesure', `Moyenne des ${conf.length} dernières séances`)
      + tuile('Pompes max', METRIQUES.pompes.serie(), '')
      + '</div>';
    vue.innerHTML = h;
  },

  saisie() {
    const t = TYPES[type];
    let h = '<div class="segments">' + Object.entries(TYPES).map(([k, v]) => `<button data-type="${k}" aria-pressed="${k === type}">${v.nom}</button>`).join('') + '</div>';
    h += `<section class="carte"><form id="form"><div class="champs">
      <label class="large">Date<input type="date" name="d" value="${aujourdhui()}" required></label>`;
    if (type === 'seance') {
      const prevu = SEMAINE[new Date().getDay()].s;
      h += `<label class="large">Séance<select name="type">${SEANCES.map((s) => `<option ${s === prevu ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <label class="large">Confiance en attaque (1 à 10)<input type="number" name="confiance" min="1" max="10" step="1" inputmode="numeric"></label>
        <label class="large">Note<textarea name="note" placeholder="Ce qui a marché, ce qui a bloqué"></textarea></label>`;
    } else {
      h += t.champs.map((c) => `<label class="${t.champs.length === 1 ? 'large' : ''}">${c.l}${c.u ? ` (${c.u})` : ''}<input type="number" name="${c.k}" step="${c.pas}" min="0" inputmode="decimal"></label>`).join('');
    }
    h += '</div><button class="btn principal" type="submit">Enregistrer</button></form>';
    if (type === 'tours') h += '<p class="sous" style="margin-top:8px">La masse grasse US Navy est calculée avec la taille et le cou.</p>';
    if (type === 'bilan') h += '<p class="sous" style="margin-top:8px">Remplis seulement ce que tu as mesuré, le reste peut rester vide.</p>';
    h += '</section>';

    const lignes = tri(etat[type]).reverse();
    h += `<section class="carte"><h2>Historique</h2>${lignes.length ? '<ul class="liste">' + lignes.map((x) => `<li><span class="d">${fr(x.d)}</span><span class="v">${resume(x)}</span><button data-suppr="${x.d}" aria-label="Supprimer la saisie du ${fr(x.d)}">✕</button></li>`).join('') + '</ul>' : '<p class="vide">Aucune saisie.</p>'}</section>`;
    vue.innerHTML = h;
  },

  courbes() {
    const mt = METRIQUES[metrique], pts = mt.serie();
    let h = `<section class="carte"><label>Mesure<select id="choix">${Object.entries(METRIQUES).map(([k, v]) => `<option value="${k}" ${k === metrique ? 'selected' : ''}>${v.l}</option>`).join('')}</select></label></section>`;
    h += `<section class="carte"><h2>${mt.l}${mt.u ? ` (${mt.u})` : ''}</h2>`;
    if (metrique === 'poids' && pts.length) h += '<div class="legende"><span><i class="pt"></i>Pesées</span><span><i class="tr"></i>Moyenne sur 7 jours</span></div>';
    h += '<div class="graphe" id="graphe"></div>';
    if (pts.length) {
      h += `<details><summary>Voir les valeurs</summary><table><tr><th>Date</th><th>${mt.l}</th></tr>${[...pts].reverse().map((p) => `<tr><td>${fr(p.d)}</td><td>${nb(p.v)}${mt.u ? ' ' + mt.u : ''}</td></tr>`).join('')}</table></details>`;
    }
    h += '</section>';
    vue.innerHTML = h;
    graphique(document.getElementById('graphe'), pts, metrique === 'poids'
      ? { u: 'kg', brut: tri(etat.poids), objectif: etat.profil.objectif, nom: 'Poids' }
      : { u: mt.u, nom: mt.l });
  },

  planning() {
    const js = new Date().getDay();
    const ordre = [1, 2, 3, 4, 5, 6, 0];
    vue.innerHTML = `<section class="carte"><h2>Semaine type</h2><ul class="semaine">${ordre.map((i) => `<li class="${i === js ? 'auj' : ''}"><span>${SEMAINE[i].j}</span><span>${SEMAINE[i].t}<span class="h">${SEMAINE[i].h}</span></span></li>`).join('')}</ul>
      <p class="sous" style="margin-top:8px">Chaque jour de boulot : 20 minutes de marche le midi.</p></section>
      <section class="carte"><h2>Renfo : 3 tours</h2><ul class="puces"><li>12 squats</li><li>10 fentes par jambe</li><li>8 à 12 pompes</li><li>30 à 45 s de gainage</li><li>15 ponts fessiers</li><li>15 montées sur mollets</li></ul></section>
      <section class="carte"><h2>Alimentation</h2><p class="sous" style="margin-bottom:8px">Cible : 2750-2850 kcal et 160-180 g de protéines par jour.</p>
      <ol class="puces"><li>Protéines à chaque repas.</li><li>Zéro calorie liquide en semaine.</li><li>Soirs de volley : dîner vers 18h30-19h, puis un skyr ou un fruit en rentrant.</li><li>Pas de paquet ouvert à côté du clavier.</li><li>Un repas plaisir par semaine.</li></ol></section>
      <section class="carte"><h2>Fréquence des mesures</h2><ul class="puces"><li>Poids : 2 ou 3 fois par semaine, le matin.</li><li>Tours de taille et de hanches : toutes les 2 semaines.</li><li>Bilan complet : le premier week-end du mois.</li><li>Confiance en attaque : après chaque séance de volley.</li></ul></section>`;
  },

  quetes() {
    const auj = aujourdhui(), e = jourJeu(auj);
    if (majJour(e) || !etat.jeu.some((x) => x.d === auj)) { ecrireJeu(e); sauver(); setTimeout(synchroniser, 0); }
    const b = bilanJeu();
    const ligne = (q, fait, o = {}) => `<li><button class="quete${q.id === queteAnimee ? ' pop' : ''}" ${o.attr || `data-quete="${q.id}"`} aria-pressed="${!!fait}" ${o.verrou ? 'disabled' : ''}>
      <span class="case" aria-hidden="true">${fait ? '✓' : ''}</span>
      <span class="ql">${esc(q.l)}${o.info ? `<span class="h">${esc(o.info)}</span>` : ''}</span>
      <span class="qp">+${q.p}</span></button></li>`;

    let h = carteNiveau(b);

    const hier = etat.jeu.find((x) => x.d === decalerJour(auj, -1));
    if (hier && hier.clos) {
      const gain = Object.values(hier.faites || {}).reduce((t, p) => t + p, 0);
      h += `<section class="carte"><h2>Bilan d'hier</h2><p class="sous">${gain} points gagnés${hier.perte ? ` · ${hier.perte} points perdus pour les quêtes ratées` : ' · aucune pénalité'}${hier.faites['bonus:parfait'] ? ' · journée parfaite' : ''}</p></section>`;
    }

    const gainJour = Object.values(e.faites).reduce((t, p) => t + p, 0);
    const [wow1, wow2] = ['wow', 'wow2'].map((id) => RECOMPENSES.find((r) => r.id === id));
    h += `<section class="carte"><h2>WoW du jour <span class="compte">${gainJour} sur ${wow2.c}</span></h2>
      <div class="jauge" role="img" aria-label="${gainJour} points gagnés aujourd'hui sur ${wow2.c}"><i style="width:${Math.min(100, gainJour / wow2.c * 100)}%"></i></div>
      <p class="sous">${gainJour >= wow2.c ? 'Tes quêtes du jour paient un créneau de 2 heures.'
        : gainJour >= wow1.c ? `Tes quêtes du jour paient 1 heure. Encore ${wow2.c - gainJour} points pour le créneau de 2 heures.`
        : `Encore ${wow1.c - gainJour} points aujourd'hui pour payer 1 heure, ${wow2.c - gainJour} pour le créneau de 2 heures.`}</p>
      <div class="actions">
        <button class="btn" data-achat="wow" ${b.pieces < wow1.c ? 'disabled' : ''}>1 h · ${wow1.c} points</button>
        <button class="btn principal" data-achat="wow2" ${b.pieces < wow2.c ? 'disabled' : ''}>2 h · ${wow2.c} points</button>
      </div></section>`;

    const qs = quetesDu(auj);
    h += `<section class="carte"><h2>Quêtes du jour <span class="compte">${qs.filter((q) => e.faites[q.id]).length} sur ${qs.length}</span></h2><p class="sous">${auj < etat.profil.debut
      ? `Échauffement : aucune pénalité avant le ${fr(etat.profil.debut)}.`
      : 'Une quête obligatoire ratée coûte la moitié de ses points.'} Toutes les obligatoires validées : +${BONUS_PARFAIT}.</p>`;
    for (const [c, nom] of Object.entries(CATS)) {
      const lot = qs.filter((q) => q.id.startsWith(c + ':'));
      if (!lot.length) continue;
      h += `<h3 class="cat c-${c}">${nom}</h3><ul class="quetes c-${c}">` + lot.map((q) => {
        const fait = !!e.faites[q.id];
        if (q.aller) return ligne(q, fait, { attr: `data-aller="${q.aller}"`, info: fait ? 'Validée par ta saisie' : 'Se valide en faisant la saisie' });
        if (q.etatAuto != null) return ligne(q, fait, { verrou: true, info: 'Validée par Fitbit' });
        return ligne(q, fait, { info: q.bonus ? 'Bonus, sans pénalité' : q.auto ? 'Pas de donnée Fitbit, à valider à la main' : '' });
      }).join('') + '</ul>';
    }
    h += '</section>';

    h += '<section class="carte"><h2>Quêtes de la semaine <span class="compte">' + QUETES_SEMAINE.filter((q) => faiteCetteSemaine(q.id)).length + ' sur ' + QUETES_SEMAINE.length + '</span></h2><p class="sous">À faire une fois entre lundi et dimanche, sans pénalité.</p><ul class="quetes">'
      + QUETES_SEMAINE.map((q) => {
        const jour = faiteCetteSemaine(q.id);
        return ligne(q, !!jour, jour && jour !== auj ? { verrou: true, info: `Validée ${fr(jour, true)}` } : {});
      }).join('') + '</ul></section>';

    h += '<section class="carte"><h2>Récompenses</h2><ul class="liste">'
      + RECOMPENSES.map((r) => `<li><span class="v">${esc(r.l)}</span><button class="btn" data-achat="${r.id}" ${b.pieces < r.c ? 'disabled' : ''}>${r.c} points</button></li>`).join('')
      + '</ul></section>';

    h += '<section class="carte"><h2>Points par domaine</h2><ul class="liste">'
      + Object.entries(CATS).map(([c, nom]) => `<li><span class="v">${nom}</span><span class="d">${nb(b.cat[c] || 0, 0)}</span></li>`).join('')
      + '</ul></section>';
    vue.innerHTML = h;
  },

  courses() {
    const rc = rappelCourses(), c = etat.courses;
    const bloc = (cle, prefixe) => '<ul class="coches">' + COURSES[cle].map(([l, q], i) => `<li><label><input type="checkbox" data-course="${prefixe}${i}" ${c.coche[prefixe + i] ? 'checked' : ''}><span>${esc(l)} <span class="sous">${esc(q)}</span></span></label></li>`).join('') + '</ul>';
    vue.innerHTML = `<section class="carte"><h2>${rc.du ? 'À faire' : 'Rien à acheter pour l\'instant'}</h2><p>${esc(rc.txt)}</p>
        <p class="sous" style="margin-top:6px">Une course validée rapporte ${POINTS_COURSES} points.</p></section>
      <section class="carte"><h2>Frais, toutes les 2 semaines</h2>${bloc('frais', 'f')}
        <div class="actions"><button class="btn ${rc.du === 'frais' ? 'principal' : ''}" data-act="course-frais">Course de frais terminée</button></div></section>
      <section class="carte"><h2>Grosse course du mois</h2><p class="sous">À prendre avec la liste de frais ci-dessus.</p>${bloc('mois', 'm')}
        <div class="actions"><button class="btn ${rc.du === 'mois' ? 'principal' : ''}" data-act="course-mois">Grosse course terminée</button></div></section>
      <section class="carte"><h2>Péremption</h2><ul class="puces"><li>Skyr et fromage blanc : au moins 15 jours de date.</li><li>Bananes : en racheter quelques-unes en cours de quinzaine.</li><li>Jambon : un paquet ouvert par semaine.</li><li>Poulet frais : à congeler le jour même en portions de 150 g.</li></ul></section>`;
  },

  plus() {
    const rc = rappelCourses();
    vue.innerHTML = `<section class="carte"><ul class="menu">
      <li><button data-onglet="courses"><span>Courses<span class="h">${esc(rc.du ? rc.txt : 'Liste du mois et rappel')}</span></span></button></li>
      <li><button data-onglet="planning"><span>Planning<span class="h">Semaine type, renfo, alimentation</span></span></button></li>
      <li><button data-onglet="donnees"><span>Données<span class="h">Profil, compte, Fitbit, sauvegarde</span></span></button></li>
    </ul></section>`;
  },

  donnees() {
    const p = etat.profil;
    vue.innerHTML = `<section class="carte"><h2>Profil</h2><form id="profil"><div class="champs">
        <label>Taille (cm)<input type="number" name="taille" value="${p.taille}" min="100" max="250" required></label>
        <label>Objectif (kg)<input type="number" name="objectif" value="${p.objectif}" step="0.5" min="40" required></label>
        <label class="large">Début du plan<input type="date" name="debut" value="${p.debut}" required></label>
      </div><button class="btn principal" type="submit">Enregistrer</button></form></section>
      <section class="carte"><h2>Compte</h2>${!sb ? '<p class="sous">Synchronisation désactivée dans ce mode.</p>'
        : !session ? `<p class="sous" style="margin-bottom:8px">Connecte-toi pour enregistrer tes saisies dans ta base.</p>
        <form id="connexion"><label>E-mail<input type="email" name="email" autocomplete="username" required></label>
        <label>Mot de passe<input type="password" name="mdp" autocomplete="current-password" required></label>
        <button class="btn principal" type="submit">Se connecter</button></form>`
        : `<p>${esc(session.user.email)}</p><p class="sous" id="etat-sync">${esc(texteSync())}</p>
        <div class="actions"><button class="btn" data-act="sync">Synchroniser</button>
        <button class="btn" data-act="deconnexion">Se déconnecter</button></div>`}</section>
      <section class="carte"><h2>Sauvegarde</h2>
        <p class="sous">Tu peux aussi exporter un fichier de sauvegarde, ou en réimporter un.</p>
        <div class="actions"><button class="btn" data-act="export">Exporter</button>
        <button class="btn" data-act="import">Importer</button>
        <button class="btn danger" data-act="vider">Tout effacer</button></div>
        <input type="file" id="fichier" accept="application/json,.json" hidden></section>
      <section class="carte"><h2>Fitbit</h2>${!sb ? '<p class="sous">Désactivé dans ce mode.</p>'
        : !session ? '<p class="sous">Connecte-toi d\'abord à ton compte ci-dessus.</p>'
        : !fitbit.connecte ? `<p class="sous">Récupère automatiquement tes pesées, tes pas, ton sommeil et ta fréquence cardiaque au repos.</p>
        <p class="sous" id="etat-fitbit">${esc(fitbit.msg)}</p>
        <div class="actions"><button class="btn principal" data-act="fitbit-connecter">Connecter Fitbit</button></div>`
        : `<p>Fitbit connecté</p><p class="sous" id="etat-fitbit">${esc(fitbit.enCours ? 'Récupération en cours…' : fitbit.msg)}</p>
        <div class="actions"><button class="btn" data-act="fitbit-sync">Récupérer maintenant</button>
        <button class="btn" data-act="fitbit-deconnecter">Déconnecter Fitbit</button></div>`}</section>
      <p class="sous"><a href="confidentialite.html">Règles de confidentialité</a> · <a href="conditions.html">Conditions d'utilisation</a></p>`;
  },
};

function resume(x) {
  if (type === 'seance') return esc([x.type, x.confiance ? `confiance ${x.confiance}/10` : '', x.note || ''].filter(Boolean).join(' · '));
  const morceaux = TYPES[type].champs.filter((c) => x[c.k] != null).map((c) => (type === 'poids' ? '' : c.l + ' ') + nb(x[c.k]) + (c.u ? ' ' + c.u : ''));
  if (type === 'tours' && navy(x) != null) morceaux.push(`masse grasse ${nb(navy(x))} %`);
  if (x.src === 'fitbit') morceaux.push('balance Fitbit');
  return esc(morceaux.join(' · '));
}

function rendre(haut = true) {
  vue.classList.toggle('entre', haut);
  VUES[onglet]();
  for (const b of document.querySelectorAll('.nav button')) {
    if (b.dataset.onglet === (['planning', 'courses', 'donnees'].includes(onglet) ? 'plus' : onglet)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  if (haut) window.scrollTo(0, 0);
}

// ---------- Événements ----------
document.addEventListener('click', (ev) => {
  const c = ev.target.closest('button');
  if (!c) return;
  const d = c.dataset;
  if (d.onglet) { onglet = d.onglet; rendre(); }
  else if (d.aller) { onglet = 'saisie'; type = d.aller; rendre(); }
  else if (d.type) { type = d.type; rendre(); }
  else if (d.suppr) {
    if (confirm(`Supprimer la saisie du ${fr(d.suppr)} ?`)) {
      etat[type] = etat[type].filter((x) => x.d !== d.suppr);
      empiler(type, d.suppr, null); sauver(); rendre(false); synchroniser();
    }
  }
  else if (d.quete) basculerQuete(d.quete);
  else if (d.achat) acheter(d.achat);
  else if (d.act === 'course-mois') finirCourse('mois');
  else if (d.act === 'course-frais') finirCourse('frais');
  else if (d.act === 'sync') synchroniser();
  else if (d.act === 'fitbit-connecter') connecterFitbit();
  else if (d.act === 'fitbit-sync') syncFitbit();
  else if (d.act === 'fitbit-deconnecter') { if (confirm('Déconnecter Fitbit ? Les données déjà récupérées sont conservées.')) deconnecterFitbit(); }
  else if (d.act === 'deconnexion') sb.auth.signOut();
  else if (d.act === 'export') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(etat, null, 2)], { type: 'application/json' }));
    a.download = `suivi-volley-${aujourdhui()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  else if (d.act === 'import') document.getElementById('fichier').click();
  else if (d.act === 'vider') {
    if (confirm(session ? 'Effacer toutes les données, sur ce téléphone et dans la base ? Cette action est définitive.'
      : 'Effacer toutes les données de ce téléphone ? Cette action est définitive.')) {
      empilerTout(true);
      etat = Object.assign(defaut(), { file: etat.file });
      empilerReglages(); sauver(); rendre(); synchroniser();
    }
  }
});

document.addEventListener('change', (ev) => {
  const c = ev.target;
  if (c.id === 'choix') { metrique = c.value; rendre(); }
  else if (c.dataset.course) { etat.courses.coche[c.dataset.course] = c.checked; empilerReglages(); sauver(); synchroniser(); }
  else if (c.dataset.prep) { etat.prep[c.dataset.prep] = c.checked; empilerReglages(); sauver(); rendre(false); synchroniser(); }
  else if (c.id === 'fichier' && c.files[0]) {
    c.files[0].text().then((txt) => {
      const lu = JSON.parse(txt);
      if (!lu || !Array.isArray(lu.poids)) throw new Error('format');
      if (confirm('Remplacer les données actuelles par celles du fichier ?')) {
        empilerTout(true); // ce qui n'est pas dans le fichier disparaît aussi de la base
        etat = Object.assign(defaut(), lu, { file: etat.file });
        empilerTout(); empilerReglages(); sauver(); rendre(); synchroniser();
      }
    }).catch(() => alert('Ce fichier n\'est pas une sauvegarde valide.'));
  }
});

document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  if (ev.target.id === 'profil') {
    etat.profil = { taille: Number(f.get('taille')), objectif: Number(f.get('objectif')), debut: f.get('debut') };
    empilerReglages(); sauver(); onglet = 'accueil'; rendre(); synchroniser();
    return;
  }
  if (ev.target.id === 'connexion') {
    sb.auth.signInWithPassword({ email: f.get('email'), password: f.get('mdp') }).then(({ error }) => {
      if (error) alert(/invalid/i.test(error.message) ? 'E-mail ou mot de passe incorrect.' : `Connexion impossible : ${error.message}`);
    });
    return;
  }
  const x = { d: f.get('d') };
  if (type === 'seance') {
    x.type = f.get('type');
    if (f.get('confiance')) x.confiance = Number(f.get('confiance'));
    if (f.get('note').trim()) x.note = f.get('note').trim();
  } else {
    for (const c of TYPES[type].champs) if (f.get(c.k) !== '') x[c.k] = Number(f.get(c.k));
    if (Object.keys(x).length === 1) { alert('Renseigne au moins une valeur.'); return; }
  }
  // Une seule saisie par jour et par type : la nouvelle complète l'ancienne.
  const ancien = etat[type].find((y) => y.d === x.d);
  const fusion = Object.assign({}, ancien, x);
  delete fusion.src; // une valeur corrigée à la main n'est plus considérée comme venant de Fitbit
  etat[type] = etat[type].filter((y) => y.d !== x.d).concat(fusion);
  empiler(type, x.d, fusion); sauver(); rendre(); synchroniser();
});

if (sb) {
  sb.auth.onAuthStateChange((evenement, s) => {
    session = s;
    majBadge();
    if (onglet === 'donnees' && evenement !== 'TOKEN_REFRESHED') rendre(false);
    if (s) setTimeout(() => { synchroniser(); demarrerFitbit(); }, 0); // jamais d'appel à la base dans ce rappel lui-même
    else { fitbit.demarre = false; if (cloturer()) { sauver(); rendre(false); } } // sans compte, la clôture se fait en local
  });
  window.addEventListener('online', synchroniser);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) synchroniser(); });
}

let largeur = window.innerWidth;
window.addEventListener('resize', () => {
  if (onglet === 'courbes' && window.innerWidth !== largeur) { largeur = window.innerWidth; rendre(); }
});

// Un lien comme index.html#courbes ouvre directement un onglet.
if (location.hash.slice(1) in VUES) onglet = location.hash.slice(1);
majBadge();
if (DEMO) remplirDemoJeu();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
rendre();
