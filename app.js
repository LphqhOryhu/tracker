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
  poids: [], tours: [], bilan: [], seance: [], fitbit: [], prep: {},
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
const LISTES = ['poids', 'tours', 'bilan', 'seance', 'fitbit']; // les types stockés sous forme de liste datée
const sb = !DEMO && window.supabase ? window.supabase.createClient(SB_URL, SB_CLE) : null;
let session = null, enCours = false, sync = { etat: 'local', msg: '' };

function empiler(t, d, donnees) {
  etat.file = etat.file.filter((o) => !(o.type === t && o.d === d));
  etat.file.push({ type: t, d, donnees: donnees || {}, supprime: !donnees });
}
const empilerReglages = () => empiler('reglages', REGLAGES_D, { profil: etat.profil, prep: etat.prep });
function empilerTout(supprimer) {
  for (const t of LISTES) for (const x of etat[t]) empiler(t, x.d, supprimer ? null : x);
}

function rejouer(o) {
  if (o.type === 'reglages') { etat.profil = o.donnees.profil; etat.prep = o.donnees.prep || {}; return; }
  etat[o.type] = etat[o.type].filter((x) => x.d !== o.d);
  if (!o.supprime) etat[o.type].push(Object.assign({}, o.donnees, { d: o.d }));
}

function appliquer(lignes) {
  for (const t of LISTES) {
    etat[t] = lignes.filter((r) => r.type === t && !r.supprime).map((r) => Object.assign({}, r.donnees, { d: r.d }));
  }
  const reg = lignes.find((r) => r.type === 'reglages' && !r.supprime);
  if (reg && reg.donnees.profil) { etat.profil = reg.donnees.profil; etat.prep = reg.donnees.prep || {}; }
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
      appliquer(lignes); sauver();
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
  VUES[onglet]();
  for (const b of document.querySelectorAll('.nav button')) {
    if (b.dataset.onglet === onglet) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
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
    else fitbit.demarre = false;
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
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
rendre();
