export interface CountryOption {
  code: string;
  name: string;
}

const COUNTRY_CODES = ["af","al","xk","de","ad","ao","ai","ag","aq","sa","dz","ar","am","aw","au","at","az","bs","bd","bb","bh","bz","bj","bm","by","bo","ba","bw","br","bn","bg","bf","bi","bt","be","cv","kh","cm","ca","bq","qa","td","cz","cl","cn","cy","va","co","km","cg","kp","kr","cr","hr","cu","cw","ci","dk","dm","ec","eg","sv","ae","er","sk","si","es","us","ee","sz","et","ph","fi","fj","fr","ga","gm","ge","gh","gi","gd","gr","gl","gp","gu","gt","gf","gg","gn","gq","gw","gy","ht","hn","hu","in","id","iq","ie","ir","bv","nf","im","cx","is","ax","ky","cc","ck","fo","gs","hm","fk","mp","mh","pn","sb","tc","vg","vi","um","il","it","jm","jp","je","jo","kz","ke","kg","ki","kw","la","ls","lv","lr","ly","li","lt","lu","lb","mk","mg","my","mw","mv","ml","mt","ma","mq","mu","mr","yt","fm","md","mn","me","ms","mz","mm","mx","mc","na","nr","np","ni","ng","nu","no","nc","nz","ne","om","pk","pw","pa","pg","py","nl","pe","pf","pl","pt","pr","hk","mo","gb","cf","cd","do","re","rw","ro","ru","ws","as","bl","kn","sm","mf","pm","vc","sh","lc","st","sn","rs","sc","sl","sg","sx","sy","so","lk","za","sd","ss","se","ch","sr","sj","eh","th","tw","tz","tj","io","tf","ps","tl","tg","tk","to","tt","tm","tr","tv","tn","ua","ug","uy","uz","vu","ve","vn","wf","ye","dj","zm","zw"];

const displayNamesEs = (() => {
  try {
    return new Intl.DisplayNames(['es'], { type: 'region' });
  } catch {
    return null;
  }
})();

const displayNamesEn = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' });
  } catch {
    return null;
  }
})();

export const COUNTRIES: CountryOption[] = COUNTRY_CODES
  .map((code) => ({
    code,
    name: displayNamesEs?.of(code.toUpperCase()) || code.toUpperCase(),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'es'));

function normalizeCountryKey(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const COUNTRY_BY_CODE = new Map(COUNTRIES.map((country) => [country.code.toUpperCase(), country.name]));
COUNTRY_BY_CODE.set('XK', 'Kosovo');
const CODE_BY_NORMALIZED_NAME = new Map<string, string>();

for (const country of COUNTRIES) {
  const upperCode = country.code.toUpperCase();
  CODE_BY_NORMALIZED_NAME.set(normalizeCountryKey(country.name), upperCode);
  const enName = displayNamesEn?.of(upperCode);
  if (enName) {
    CODE_BY_NORMALIZED_NAME.set(normalizeCountryKey(enName), upperCode);
  }
}

// Common ISO-adjacent aliases used across M3U / IPTV sources
const EXTRA_COUNTRY_ALIASES: Record<string, string> = {
  uk: 'GB',
  'great britain': 'GB',
  'united kingdom': 'GB',
  'reino unido': 'GB',
  usa: 'US',
  'united states': 'US',
  'estados unidos': 'US',
  eeuu: 'US',
  spain: 'ES',
  espana: 'ES',
  germany: 'DE',
  alemania: 'DE',
  deutschland: 'DE',
  mexico: 'MX',
  mejico: 'MX',
  argentina: 'AR',
  singapore: 'SG',
  singapur: 'SG',
  brazil: 'BR',
  brasil: 'BR',
  turkey: 'TR',
  turkiye: 'TR',
  turquia: 'TR',
  czechia: 'CZ',
  chequia: 'CZ',
  kosovo: 'XK',
  'hong kong': 'HK',
  macau: 'MO',
  'north korea': 'KP',
  korea: 'KR',
  trinidad: 'TT',
  chad: 'TD',
  'faroe islands': 'FO',
  greenland: 'GL',
  'north macedonia': 'MK',
  '日本 / japan': 'JP',
  '日本': 'JP',
};

for (const [alias, code] of Object.entries(EXTRA_COUNTRY_ALIASES)) {
  CODE_BY_NORMALIZED_NAME.set(alias, code);
}

const UNKNOWN_COUNTRY_TOKENS = new Set([
  '',
  'sin pais',
  'global',
  'international',
  'internacional',
  'world',
  'mundo',
  'undefined',
  'unknown',
  'desconocido',
]);

export function resolveCountryCode(value: string | undefined): string | undefined {
  const cleaned = value?.trim();
  if (!cleaned) return undefined;
  const firstValue = cleaned.split(/[;,]/)[0].trim();
  const candidates = firstValue.split(/\\s*\\/\\s*/).map((part) => part.trim()).filter(Boolean);

  for (const candidate of candidates) {
    const normalized = normalizeCountryKey(candidate);
    if (UNKNOWN_COUNTRY_TOKENS.has(normalized)) continue;

    if (normalized === 'uk') return 'GB';
    if (/^[a-z]{2}$/i.test(candidate)) {
      const upper = candidate.toUpperCase();
      if (COUNTRY_BY_CODE.has(upper)) return upper;
      continue;
    }

    const code = CODE_BY_NORMALIZED_NAME.get(normalized);
    if (code) return code;
  }

  return undefined;
}

export function getCountryName(value: string | undefined, fallback = 'Sin país'): string {
  const cleaned = value?.trim();
  if (!cleaned) return fallback;
  const code = resolveCountryCode(cleaned);
  if (code) {
    return COUNTRY_BY_CODE.get(code) || fallback;
  }
  const normalized = normalizeCountryKey(cleaned.split(/[;,]/)[0]);
  if (UNKNOWN_COUNTRY_TOKENS.has(normalized)) return fallback;
  return cleaned.split(/[;,]/)[0].trim();
}

export function getCountryFlagUrl(code: string): string {
  const normalized = code.toLowerCase() === 'uk' ? 'gb' : code.toLowerCase();
  return `https://flagcdn.com/w40/${normalized}.png`;
}

const DEFAULT_TIMEZONE_BY_CODE: Record<string, string> = {
  AR: 'America/Argentina/Buenos_Aires',
  CL: 'America/Santiago',
  MX: 'America/Mexico_City',
  ES: 'Europe/Madrid',
  CO: 'America/Bogota',
  PE: 'America/Lima',
  UY: 'America/Montevideo',
  US: 'America/New_York',
  DE: 'Europe/Berlin',
  GB: 'Europe/London',
  BR: 'America/Sao_Paulo',
  FR: 'Europe/Paris',
  IT: 'Europe/Rome',
};

export function getDefaultTimezoneForCountryCode(code: string | undefined): string | undefined {
  const upper = code?.toUpperCase();
  return upper ? DEFAULT_TIMEZONE_BY_CODE[upper] : undefined;
}

