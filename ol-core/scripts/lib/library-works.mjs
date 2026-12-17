// Classify by the permanent work introduction ID, independent of physical paths.
const literature = new Set(['story-79331fa2225569', 'story-0c9c534969dce6']);
/** @param {string|undefined} id @param {string} [kind] */
export function isLiterature(id, kind=undefined) {
  return kind === undefined ? literature.has(id) : kind === 'literature';
}
export const jungtoWorkId = 'text-6f14593ddc5b97';

/** Count each document once per stage, even when it has several cycles or printings.
 * @param {{data:{part:string}, editions:string[], readerEditions?:string[], latestEdition:string, editionMeta?:Record<string,{pilot:boolean,collectionPilot?:boolean}>}[]} units
 */
export function summarizeEditions(units) {
  units=units.map(unit=>({...unit,editions:unit.readerEditions??unit.editions}));
  const codes = [...new Set(units.flatMap(unit => unit.editions.map(key => key.split('/')[1])))]
    .sort((a,b) => a.localeCompare(b, 'en', {numeric:true}));
  const latest = new Set(units.map(unit => unit.latestEdition));
  const primary = latest.size > 1 ? 'mixed' : units[0]?.latestEdition.split('/')[1];
  const editions = codes.map(code => {
    const parts = new Map();
    let count = 0;
    for (const unit of units) {
      if (!unit.editions.some(key => key.split('/')[1] === code)) continue;
      const part = unit.data.part;
      parts.set(part, (parts.get(part) ?? 0) + 1);
      count++;
    }
    const scope = [...parts].map(([part,n]) => part+' '+n+'편').join(' · ');
    return {code, scope, count};
  });
  // A single scope for all stages is accurate only if every unit has every stage.
  const sharedScope = editions.every(e => e.count === units.length);
  const keys = units.flatMap(unit => unit.editions.map(key => unit.editionMeta?.[key]?.pilot));
  const pilots = units.flatMap(unit => unit.editions.filter(key => unit.editionMeta?.[key]?.collectionPilot));
  const suffix = pilots.length ? (pilots.length===keys.length ? ' 시범판 공개' : ' 공개 · 이전 시범판 포함')
    : keys.every(Boolean) ? ' 시범본 예외 공개'
    : keys.some(Boolean) ? ' 공개 · 권두 최초 D1·D2만 시범본' : ' 공개';
  const publication = !editions.length ? undefined : sharedScope
    ? editions[0].scope+' '+codes.join('·')+suffix
    : editions.map(e => e.code+' '+e.scope).join(' / ')+suffix;
  return {codes, primary, editions, publication, sharedScope};
}

export function frontIdentity(unit) {
  const token = { '01':'93dc581ee7f757', '02':'d1797f100a278f', '03':'bc0f6e79a5830d',
    '04':'dbba7f7b3c3176', '05':'fbd4201efbfab5' }[unit];
  if (!token) throw new Error('미등록 권두 편 ' + unit);
  return { id: 'text-' + token, url: '/text/read/' + token + '/' };
}
