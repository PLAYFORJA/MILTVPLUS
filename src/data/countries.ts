export interface CountryOption {
  code: string;
  name: string;
}

const COUNTRY_CODES = ["af","al","de","ad","ao","ai","ag","aq","sa","dz","ar","am","aw","au","at","az","bs","bd","bb","bh","bz","bj","bm","by","bo","ba","bw","br","bn","bg","bf","bi","bt","be","cv","kh","cm","ca","bq","qa","td","cz","cl","cn","cy","va","co","km","cg","kp","kr","cr","hr","cu","cw","ci","dk","dm","ec","eg","sv","ae","er","sk","si","es","us","ee","sz","et","ph","fi","fj","fr","ga","gm","ge","gh","gi","gd","gr","gl","gp","gu","gt","gf","gg","gn","gq","gw","gy","ht","hn","hu","in","id","iq","ie","ir","bv","nf","im","cx","is","ax","ky","cc","ck","fo","gs","hm","fk","mp","mh","pn","sb","tc","vg","vi","um","il","it","jm","jp","je","jo","kz","ke","kg","ki","kw","la","ls","lv","lr","ly","li","lt","lu","lb","mk","mg","my","mw","mv","ml","mt","ma","mq","mu","mr","yt","fm","md","mn","me","ms","mz","mm","mx","mc","na","nr","np","ni","ng","nu","no","nc","nz","ne","om","pk","pw","pa","pg","py","nl","pe","pf","pl","pt","pr","hk","mo","gb","cf","cd","do","re","rw","ro","ru","ws","as","bl","kn","sm","mf","pm","vc","sh","lc","st","sn","rs","sc","sl","sg","sx","sy","so","lk","za","sd","ss","se","ch","sr","sj","eh","th","tw","tz","tj","io","tf","ps","tl","tg","tk","to","tt","tm","tr","tv","tn","ua","ug","uy","uz","vu","ve","vn","wf","ye","dj","zm","zw"];

const displayNames = (() => {
  try {
    return new Intl.DisplayNames(['es'], { type: 'region' });
  } catch {
    return null;
  }
})();

export const COUNTRIES: CountryOption[] = COUNTRY_CODES
  .map((code) => ({
    code,
    name: displayNames?.of(code.toUpperCase()) || code.toUpperCase(),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'es'));

const COUNTRY_BY_CODE = new Map(COUNTRIES.map((country) => [country.code, country.name]));

export function getCountryName(value: string | undefined, fallback = 'Sin país'): string {
  const cleaned = value?.trim();
  if (!cleaned) return fallback;
  const firstValue = cleaned.split(/[;,]/)[0].trim();
  if (/^[a-z]{2}$/i.test(firstValue)) {
    return COUNTRY_BY_CODE.get(firstValue.toLowerCase()) || firstValue.toUpperCase();
  }
  const match = COUNTRIES.find((country) => country.name.toLocaleLowerCase('es') === firstValue.toLocaleLowerCase('es'));
  return match?.name || firstValue;
}

export function getCountryFlagUrl(code: string): string {
  const normalized = code.toLowerCase() === 'uk' ? 'gb' : code.toLowerCase();
  return `https://flagcdn.com/w40/${normalized}.png`;
}
