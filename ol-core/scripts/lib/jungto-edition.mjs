import { createHash } from 'node:crypto';

// Resolve the two printings' common data before either Markdown or its hash is used.
// The loader is rooted at the edition directory and checks each file's bytes.
export function jungtoEdition(item, manifest, edition, load) {
  if (!item.jungto) {
    if (manifest.shared) throw Error('공통 원문 대상 문헌 확인 '+item.path);
    return;
  }
  const invalid = message => { throw Error(message+' · '+item.path); };
  const {folder,files}=manifest.shared??{};
  if (!/^text-[0-9a-f]{14}$/.test(item.id) || folder!=='sources/JUNGTO/'+item.id ||
      !/^C01\/D[12]\/p002$/.test(item.key) || !files ||
      Object.keys(files).sort().join()!=='alignment.json,common.json,source.json' ||
      Object.keys(manifest.files).sort().join()!=='checks.json,edition.json')
    invalid('정토십요 공통 파일 및 판 번호 확인');
  const read = name => {
    if (!/^[0-9a-f]{64}$/.test(files[name])) invalid('공통 파일 지문 확인 '+name);
    return load(folder+'/'+name,files[name]);
  };
  const {texts}=read('common.json');
  if (!Array.isArray(texts) || texts.some(text=>typeof text!=='string'||text.includes('{{JT:')))
    invalid('공통 번역 문안 확인');
  const body=edition.body.replace(/\{\{JT:(0|[1-9]\d*)\}\}/g,(_,n)=>{
    if (!Object.hasOwn(texts,n)) invalid('공통 문안 번호 확인 '+n);
    return texts[n];
  });
  if (body.includes('{{JT:') || createHash('sha256').update(body).digest('hex')!==item.bodyHash)
    invalid('복원한 번역문 지문 불일치');
  const source=read('source.json');
  const {groups}=read('alignment.json');
  const {rows,notice}=source;
  const notices=[notice,notice?.other??source.other];
  if (notices.some(n=>!n?.edition || !n.rights || !/^https:\/\//.test(n.url)) ||
      notices[0].url===notices[1].url) invalid('성시본과 합본 출처 확인');
  if (rows.length!==edition.anchors.length || groups.length!==rows.length ||
      new Set(rows.map(row=>row.id)).size!==rows.length ||
      groups.some((g,i)=>g.source!==rows[i].id || g.target!==edition.anchors[i] ||
        rows[i].lang!=='lzh'||!rows[i].text.trim())) invalid('공통 한문과 대응 구절 확인');
  const supplements=new Map();
  const stage=item.key.split('/')[1];
  const definitions=new Set(Array.from(body.matchAll(/^\[\^([^\]\s]+)\]:/gm),m=>m[1].toLowerCase()));
  for (const [i,row] of rows.entries()) {
    if (!row.noteIds?.length) continue;
    const starts=Array.from(row.text.matchAll(/\n(?=【[^】\n]+】)/g),m=>m.index+1).slice(-row.noteIds.length);
    if (starts.length!==row.noteIds.length) invalid('한문 각주 경계 확인 '+row.id);
    const notes=row.noteIds.map((value,j)=>{
      const key=typeof value==='string'?value:value[stage];
      if (typeof key!=='string'||!definitions.has(key.toLowerCase())) invalid('한문 각주 연결 확인 '+key);
      return {key:key.toLowerCase(),text:row.text.slice(starts[j],starts[j+1]).trimEnd()};
    });
    supplements.set(groups[i].target,{main:row.text.slice(0,starts[0]).trimEnd(),notes});
  }
  return {body,folder,files:Object.keys(files),source,groups,notices,supplements};
}
