// Fonction serveur "fitbit" : relie l'app à la Google Health API (données Fitbit).
// Elle garde le secret Google côté serveur et renvoie à l'app des valeurs par jour.
//
// Secrets à définir dans Supabase (Edge Functions > Secrets) :
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
// À déployer avec "Verify JWT" désactivé : l'utilisateur est vérifié ici, via /auth/v1/user.

const SB_URL = 'https://aotgvgwnzpnmyqfqqyep.supabase.co';
const SB_CLE = 'sb_publishable_S31o6f5WmYSWZ31vd0c7pg_2WvTMLvd'; // clé publique
const ORIGINE = 'https://lphqhoryhu.github.io';
const REDIRECTION = 'https://lphqhoryhu.github.io/tracker/';
const API = 'https://health.googleapis.com/v4/users/me/dataTypes';
const PORTEES = [
  'https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly',
  'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly',
  'https://www.googleapis.com/auth/googlehealth.sleep.readonly',
].join(' ');

const CORS = {
  'Access-Control-Allow-Origin': ORIGINE,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const rep = (o: unknown) => new Response(JSON.stringify(o), { headers: { ...CORS, 'Content-Type': 'application/json' } });

const pad = (n: number) => String(n).padStart(2, '0');
// Les dates civiles arrivent sous la forme {year, month, day}, parfois dans un champ "date".
const dateCivile = (c: any): string | null => {
  const x = c?.date ?? c;
  return x?.year ? `${x.year}-${pad(x.month)}-${pad(x.day)}` : null;
};
// Date locale d'un instant UTC, à partir du décalage fourni ("3600s").
const dateLocale = (iso?: string, decalage?: string): string | null => {
  if (!iso) return null;
  return new Date(new Date(iso).getTime() + (parseInt(decalage ?? '0') || 0) * 1000).toISOString().slice(0, 10);
};
const parties = (d: string) => { const [year, month, day] = d.split('-').map(Number); return { year, month, day }; };
const decaler = (d: string, jours: number) => new Date(Date.parse(d + 'T00:00:00Z') + jours * 864e5).toISOString().slice(0, 10);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const autorisation = req.headers.get('Authorization') ?? '';
    const sb = (chemin: string, init: RequestInit = {}) => fetch(SB_URL + chemin, {
      ...init,
      headers: { apikey: SB_CLE, Authorization: autorisation, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });

    const u = await sb('/auth/v1/user');
    if (!u.ok) return rep({ erreur: 'non_connecte' });
    const utilisateur = await u.json();

    const id = Deno.env.get('GOOGLE_CLIENT_ID'), secret = Deno.env.get('GOOGLE_CLIENT_SECRET');
    if (!id || !secret) return rep({ erreur: 'Secrets Google absents dans Supabase.' });

    const { action, code, etat, jours = 35 } = await req.json();

    if (action === 'url') {
      return rep({ url: 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
        client_id: id, redirect_uri: REDIRECTION, response_type: 'code', scope: PORTEES,
        access_type: 'offline', prompt: 'consent', state: String(etat ?? ''),
      }) });
    }

    const jeton = async (params: Record<string, string>) => {
      const r = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: id, client_secret: secret, ...params }),
      });
      return { ok: r.ok, corps: await r.json() };
    };

    if (action === 'echanger') {
      const t = await jeton({ grant_type: 'authorization_code', code, redirect_uri: REDIRECTION });
      if (!t.ok || !t.corps.refresh_token) return rep({ erreur: `Échange refusé par Google : ${t.corps.error_description ?? t.corps.error ?? 'pas de jeton durable'}` });
      const e = await sb('/rest/v1/jetons_google?on_conflict=user_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({ user_id: utilisateur.id, refresh_token: t.corps.refresh_token, maj: new Date().toISOString() }),
      });
      if (!e.ok) return rep({ erreur: `Enregistrement du jeton impossible : ${await e.text()}` });
      return rep({ connecte: true });
    }

    const lu = await sb('/rest/v1/jetons_google?select=refresh_token');
    if (!lu.ok) return rep({ erreur: `Lecture du jeton impossible : ${await lu.text()}` });
    const durable = (await lu.json())[0]?.refresh_token;

    if (action === 'etat') return rep({ connecte: !!durable });

    if (action === 'deconnecter') {
      if (durable) await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(durable), { method: 'POST' });
      await sb(`/rest/v1/jetons_google?user_id=eq.${utilisateur.id}`, { method: 'DELETE' });
      return rep({ connecte: false });
    }

    if (action !== 'sync' && action !== 'diagnostic') return rep({ erreur: 'Action inconnue.' });
    if (!durable) return rep({ erreur: 'reconnexion' });

    const t = await jeton({ grant_type: 'refresh_token', refresh_token: durable });
    // invalid_grant : autorisation révoquée ou expirée (7 jours quand l'app Google est en mode Test).
    if (!t.ok) return rep({ erreur: t.corps.error === 'invalid_grant' ? 'reconnexion' : `Google : ${t.corps.error_description ?? t.corps.error}` });
    const entetes = { Authorization: `Bearer ${t.corps.access_token}`, Accept: 'application/json', 'Content-Type': 'application/json' };

    const google = async (url: string, init: RequestInit = {}) => {
      const r = await fetch(url, { ...init, headers: entetes });
      const corps = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(corps?.error?.message ?? `HTTP ${r.status}`);
      return corps;
    };
    const lister = async (type: string, filtre: string, suffixe = '', taille = 1000) => {
      const points: any[] = [];
      let page = '';
      for (let i = 0; i < 20; i++) {
        const q = new URLSearchParams({ filter: filtre, pageSize: String(taille) });
        if (page) q.set('pageToken', page);
        const r = await google(`${API}/${type}/dataPoints${suffixe}?${q}`);
        points.push(...(r.dataPoints ?? []));
        page = r.nextPageToken ?? '';
        if (!page) break;
      }
      return points;
    };

    // Période : les N derniers jours, en heure de Paris, borne de fin exclue.
    const aujourdhui = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date());
    const n = Math.min(Math.max(Number(jours) || 35, 1), 89);
    const debut = decaler(aujourdhui, -n), fin = decaler(aujourdhui, 1);

    const sources: Record<string, () => Promise<any[]>> = {
      poids: () => lister('weight', `weight.sample_time.physical_time >= "${decaler(debut, -1)}T00:00:00Z" AND weight.sample_time.physical_time < "${decaler(fin, 1)}T00:00:00Z"`),
      pas: async () => (await google(`${API}/steps/dataPoints:dailyRollUp`, {
        method: 'POST',
        body: JSON.stringify({
          range: {
            start: { date: parties(debut), time: { hours: 0, minutes: 0, seconds: 0, nanos: 0 } },
            end: { date: parties(fin), time: { hours: 0, minutes: 0, seconds: 0, nanos: 0 } },
          },
          windowSizeDays: 1,
        }),
      })).rollupDataPoints ?? [],
      sommeil: () => lister('sleep', `sleep.interval.civil_end_time >= "${debut}" AND sleep.interval.civil_end_time < "${fin}"`, ':reconcile', 25),
      fc: () => lister('daily-resting-heart-rate', `daily_resting_heart_rate.date >= "${debut}" AND daily_resting_heart_rate.date < "${fin}"`),
    };

    const bruts: Record<string, any[]> = {}, erreurs: Record<string, string> = {};
    await Promise.all(Object.entries(sources).map(async ([nom, lire]) => {
      try { bruts[nom] = await lire(); } catch (e) { erreurs[nom] = (e as Error).message; bruts[nom] = []; }
    }));

    if (action === 'diagnostic') {
      return rep({ periode: [debut, fin], erreurs, exemples: Object.fromEntries(Object.entries(bruts).map(([k, v]) => [k, { nombre: v.length, premier: v[0] ?? null }])) });
    }

    const jour: Record<string, { pas?: number; sommeil?: number; fc?: number }> = {};
    const de = (d: string) => (jour[d] ??= {});

    // Poids : la première pesée de chaque journée.
    const pesees: Record<string, { t: string; v: number }> = {};
    for (const p of bruts.poids) {
      const w = p.weight, d = dateCivile(w?.sampleTime?.civilTime) ?? dateLocale(w?.sampleTime?.physicalTime, w?.sampleTime?.utcOffset);
      const g = Number(w?.weightGrams), t = w?.sampleTime?.physicalTime ?? '';
      if (!d || !g || d < debut || d >= fin) continue;
      if (!pesees[d] || t < pesees[d].t) pesees[d] = { t, v: Math.round(g / 100) / 10 };
    }

    for (const p of bruts.pas) {
      const d = dateCivile(p.civilStartTime), c = Number(p.steps?.countSum);
      if (d && c > 0) de(d).pas = c;
    }

    // Sommeil : la nuit principale si elle est signalée, sinon le total de la journée.
    const nuits: Record<string, { principal: number; total: number }> = {};
    for (const p of bruts.sommeil) {
      const s = p.sleep, d = dateCivile(s?.interval?.civilEndTime) ?? dateLocale(s?.interval?.endTime, s?.interval?.endUtcOffset);
      const m = Number(s?.summary?.minutesAsleep);
      if (!d || !m) continue;
      const x = (nuits[d] ??= { principal: 0, total: 0 });
      x.total += m;
      if (s?.metadata?.mainSleep) x.principal += m;
    }
    for (const [d, x] of Object.entries(nuits)) de(d).sommeil = Math.round((x.principal || x.total) / 6) / 10;

    for (const p of bruts.fc) {
      const r = p.dailyRestingHeartRate, d = dateCivile(r?.date), b = Number(r?.beatsPerMinute);
      if (d && b) de(d).fc = b;
    }

    return rep({ jours: jour, poids: Object.fromEntries(Object.entries(pesees).map(([d, x]) => [d, x.v])), erreurs });
  } catch (e) {
    return rep({ erreur: (e as Error).message });
  }
});
