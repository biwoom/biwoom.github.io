// Classify by the permanent work introduction ID, independent of physical paths.
const literature = new Set(['story-79331fa2225569', 'story-0c9c534969dce6']);
export function isLiterature(id) { return literature.has(id); }
export const jungtoWorkId = 'text-6f14593ddc5b97';

export function frontIdentity(unit) {
  const token = { '01':'93dc581ee7f757', '02':'d1797f100a278f', '03':'bc0f6e79a5830d',
    '04':'dbba7f7b3c3176', '05':'fbd4201efbfab5' }[unit];
  if (!token) throw new Error('미등록 권두 편 ' + unit);
  return { id: 'text-' + token, url: '/text/read/' + token + '/' };
}
