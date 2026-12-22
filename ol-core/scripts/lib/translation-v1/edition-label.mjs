// Kept independent of the server-only Git and contract readers.
export function editionLabel(_stage, latest=false) {
  return latest ? '최신 발행판' : '발행판';
}

export function stageOf(key) {
  const code=key.split('/')[1];
  return code.startsWith('R')?'R':code;
}

function rank(key) {
  const [cycle,code,printing]=key.split('/');
  return [+cycle.slice(1),code.startsWith('R')?6:+code.slice(1),+code.slice(1),+printing.slice(1)];
}

export function compareEditionKeys(a,b) {
  const x=rank(a), y=rank(b);
  return x[0]-y[0] || x[1]-y[1] || x[2]-y[2] || x[3]-y[3];
}

// Group only within a single work and unit. The registry retains all fixed citations.
/** @param {string[]} keys */
export function readerEditionKeys(keys) {
  const latest=new Map();
  for(const key of keys) {
    const stage=stageOf(key);
    const prior=latest.get(stage);
    if(!prior || compareEditionKeys(key,prior)>0) latest.set(stage,key);
  }
  return [...latest.keys()].sort().map(k=>String(latest.get(k)));
}
