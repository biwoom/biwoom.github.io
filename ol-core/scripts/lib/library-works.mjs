// Classify by the permanent work introduction ID, independent of physical paths.
const literature = new Set(['story-79331fa2225569', 'story-0c9c534969dce6']);
export function isLiterature(id) { return literature.has(id); }
export const jungtoWorkId = 'text-6f14593ddc5b97';

/** Count each document once per stage, even when it has several cycles or printings.
 * @param {{data:{part:string}, editions:string[], defaultEdition:string}[]} units
 */
export function summarizeEditions(units) {
  const codes = [...new Set(units.flatMap(unit => unit.editions.map(key => key.split('/')[1])))]
    .sort((a,b) => a.localeCompare(b, 'en', {numeric:true}));
  const defaults = new Set(units.map(unit => unit.defaultEdition));
  const primary = defaults.size > 1 ? 'mixed' : units[0]?.defaultEdition.split('/')[1];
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
  const publication = !editions.length ? undefined : sharedScope
    ? editions[0].scope+' '+codes.join('·')+' 공개'
    : editions.map(e => e.code+' '+e.scope).join(' / ')+' 공개';
  return {codes, primary, editions, publication, sharedScope};
}

export function frontIdentity(unit) {
  const token = { '01':'93dc581ee7f757', '02':'d1797f100a278f', '03':'bc0f6e79a5830d',
    '04':'dbba7f7b3c3176', '05':'fbd4201efbfab5' }[unit];
  if (!token) throw new Error('미등록 권두 편 ' + unit);
  return { id: 'text-' + token, url: '/text/read/' + token + '/' };
}
