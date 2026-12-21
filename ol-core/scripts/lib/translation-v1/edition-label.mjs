// Kept independent of the server-only Git and contract readers.
export function editionLabel(_stage, latest=false) {
  return latest ? '최신 발행판' : '발행판';
}

// Group only within a single work and unit. The registry retains all fixed citations.
/** @param {string[]} keys */
export function readerEditionKeys(keys) {
  const latest=new Map();
  for(const key of keys) {
    const [cycle,code,printing]=key.split('/');
    const stage=code.startsWith('R')?'R':code;
    const row={key,cycle:Number(cycle.slice(1)),printing:Number(printing.slice(1))};
    const prior=latest.get(stage);
    if(!prior || row.cycle>prior.cycle || (row.cycle===prior.cycle && row.printing>prior.printing)) latest.set(stage,row);
  }
  return [...latest.keys()].sort().map(k=>String(latest.get(k).key));
}
