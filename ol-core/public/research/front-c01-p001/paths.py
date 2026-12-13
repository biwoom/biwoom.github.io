"""Additional optimal-path analysis for BIWOOM's FRONT-C01-p001 paper, revision 1.1.
Uses only the Python standard library and the public edition. Does not import audit.py.
Python 3.13.2. Usage: python3 -IB paths.py /path/to/jungto-studies /path/to/notes.csv
Two files are written to the current directory: projection.csv and counts.json.
"""
import csv, hashlib, itertools, json, re, sys
from collections import Counter
from pathlib import Path

def check(ok, what):
    if not ok:
        raise ValueError(what)

def sha(b):
    return hashlib.sha256(b).hexdigest()

def read(path):
    return json.loads(path.read_bytes())

def records(path):
    return [json.loads(line) for line in path.read_bytes().splitlines()]

def index(path):
    r = records(path)
    z = {f['id']:f for f in r}
    check(len(r) == len(z), path)
    return z

# Each incoming edge to (i,j) consumes 0 or 1 X characters. M means diagonal
# (match or substitution), D consumes only X, I only Y. All costs are integral.
orders = [''.join(p) for p in itertools.permutations("MDI")]
def grid(x, y):
    d = {}
    incoming = {}
    for i in range(len(x)+1):
        for j in range(len(y)+1):
            options = {}
            if i: options['D'] = (i-1, j, d[i-1,j]+1)
            if j: options['I'] = (i, j-1, d[i,j-1]+1)
            if i and j: options['M'] = (i-1, j-1, d[i-1,j-1]+int(x[i-1]!=y[j-1]))
            val = min((a[2] for a in options.values()), default=0)
            d[i,j] = val
            incoming[i,j] = {k:(a,b) for k,(a,b,c) in options.items() if c == val}
    return incoming, d[len(x),len(y)]

def paths(incoming, n, m, s, t):
    # Starting with the terminal point, retrieve the DAG of all optimal paths.
    levels = {(n,m)}
    live = set()
    while levels:
        cell = levels.pop()
        live.add(cell)
        levels.update(set(incoming[cell].values()) - live)
    # Propagate endpoints forward. Record j immediately BEFORE consuming X[s]
    # and JUST AFTER consuming X[t-1]. This excludes insertions on the two boundaries.
    all_projections = {(0,0):{(-1,-1)}}
    fixed = {(0,0):[(-1,-1)]*len(orders)}
    for v in sorted(live):
        if v == (0,0): continue
        i,j = v
        def advance(u, pair):
            a,b = u
            left,right = pair
            if a < i:
                if a == s: left = b
                if i == t: right = j
            return (left, right)
        edges = incoming[v]
        all_projections[v] = {advance(u,pair) for u in edges.values() for pair in all_projections[u]}
        fixed[v] = []
        for k,order in enumerate(orders):
            u = edges[min(edges, key=order.index)]
            fixed[v].append(advance(u,fixed[u][k]))
    def valid(pair):
        check(0 <= pair[0] <= pair[1] <= m, pair)
        return pair if pair[0] < pair[1] else None
    return set(map(valid, all_projections[n,m])), dict(zip(orders,map(valid,fixed[n,m])))

def test():
    # Direct enumeration of every edit script on tiny strings. Use vertex
    # extrema to check the independent boundary-crossing implementation.
    words = [''.join(w) for n in range(4) for w in itertools.product('ab',repeat=n)]
    tests = 0
    for x,y in itertools.product(words[1:],words):
        def walk(i=0,j=0,cost=0,h=()):
            h = h + ((i,j),)
            if (i,j)==(len(x),len(y)): yield cost,h
            if i<len(x): yield from walk(i+1,j,cost+1,h)
            if j<len(y): yield from walk(i,j+1,cost+1,h)
            if i<len(x) and j<len(y): yield from walk(i+1,j+1,cost+(x[i]!=y[j]),h)
        g,dist = grid(x,y)
        candidates = list(walk())
        check(dist == min(c for c,h in candidates), (x,y))
        for s,t in itertools.combinations(range(len(x)+1),2):
            gold = set()
            for cost,h in candidates:
                if cost != dist: continue
                a = max(j for i,j in h if i==s)
                b = min(j for i,j in h if i==t)
                gold.add((a,b) if a < b else None)
            observed,choices = paths(g,len(x),len(y),s,t)
            check(observed==gold and set(choices.values())<=gold, (x,y,s,t))
            tests += 1
    return tests

def main(root, submitted):
    report = {'python':sys.version.split()[0], 'exhaustive_small_tests':test()}
    receipt = root/'releases/FRONT-C01-p001.json'
    digest = sha(receipt.read_bytes())
    check(digest=='60a45b2227fcd19ab6460fa30656c3c2bb9ddd1bde39c426ea6ec09b4d78dac9','receipt')
    release = read(receipt)
    calc_package = sha(json.dumps(release['files'],sort_keys=True,ensure_ascii=False).encode())
    check(calc_package==release['package_sha256'],'package')
    report.update(package_sha256=calc_package, catalog_sha256=release['catalog_sha256'])
    check(release['status']=='approved' and release['contract']=='1.0.0','release')
    for p,value in release['files'].items():
        check(sha((root/p).read_bytes()) == value,p)
    data = root/'data'
    cat = read(data/'catalog.json')
    check(sha((data/'catalog.json').read_bytes()) == release['catalog_sha256'],'catalog')
    for p,entry in cat['files'].items():
        content = (data/p).read_bytes()
        check(len(content)==entry['bytes'] and sha(content)==entry['sha256']==release['files']['data/'+p],p)
    report.update(receipt=digest, receipt_files=len(release['files']), catalog_assets=len(cat['files']),
                  data_files=sum(p.startswith('data/') for p in release['files']))
    counts, stats, out, compared = Counter(),{},[],[]
    parents = Counter()
    for unit,unit_info in sorted(cat['units'].items()):
        z = data/'FRONT'/unit
        source = index(z/'source/B-001/p001/segments.jsonl')
        versions = [data/unit_info['versions']['C01/'+d+'/p001'] for d in ('D1','D2')]
        for p in versions:
            mf = read(p/'manifest.json')
            counts['mode_'+mf['mode']] += 1
            counts['closed_'+mf['closed']] += 1
            check((data/mf['assets']['source'])==z/'source/B-001/p001/segments.jsonl',p)
            check(read(data/mf['assets']['metadata'])['source']['sha256']=='849fa86759bef8c3a2209e7e138eb5b8ca2af7b0917c595d9965dab6137bcfa4',p)
            for file in ('reviews.jsonl','decisions.jsonl','runs.jsonl'):
                check((p/file).stat().st_size==0 and read(p/'checks.json')['missing'][file]=='미생성 또는 해당 없음',p/file)
                counts['zero_files']+=1
            links = records(p/'alignments.jsonl')
            check(len(links)==len(source) and {v['source'][0] for v in links}==set(source)
                  and all(len(v['source'])==1 and v['source']==v['target'] for v in links),p)
            counts['aligned']+=len(links)
        a,b = [index(p/'translation.jsonl') for p in versions]
        f,h = [index(p/'notes.jsonl') for p in versions]
        changes = index(versions[1]/'changes.jsonl')
        check(source.keys()==a.keys()==b.keys()==changes.keys(),unit)
        for tx, notes in ((a,f),(b,h)):
            for key,item in tx.items():
                check(sha(item['ko'].encode())==item['sha256'],key)
            for key,note in notes.items():
                check(len(note['points'])>0,key)
                for point in note['points']:
                    row=tx[point['segment']]
                    s,t=point['start'],point['end']
                    check(0<=s<t<=len(row['ko']) and row['ko'][s:t]==point['anchor'] and point['text_sha256']==row['sha256'],key)
                    counts['point_checks']+=1
                if note['kind']=='원서주':
                    check(len(note['points'])==1 and source[key]['parent']==note['points'][0]['segment']
                          and note['body']==tx[key]['ko'] and source[key]['layer']=='소자',key)
                    counts['author_null']+=int(note['author'] is None)
        check(set(f)=={k for k in h if h[k]['kind']=='원서주'}=={k for k in f if f[k]['kind']=='원서주'},unit)
        for name in ('variants','tokens','senses','uses','alignments'):
            files = [d/(name+'.jsonl') for d in versions]
            check(files[0].read_bytes()==files[1].read_bytes(),files)
            counts['shared_'+name]+=len(records(files[0]))
        for use in records(versions[0]/'uses.jsonl'):
            check(use['stage']=='D2',use)
            counts['D1_folder_D2_stage']+=1
            key=use['segment']
            for left,right in use['ko_spans']:
                check(0<=left<right<=len(b[key]['ko']),key)
                counts['D2_use_intervals']+=1
                counts['counterfactual_D1_out_of_bounds']+=int(right>len(a[key]['ko']))
                counts['counterfactual_D1_changed_slice']+=int(a[key]['ko'][left:right]!=b[key]['ko'][left:right])
        if unit=='02':
            check(a['FRONT-02-002']['ko'][9:13]=='계연기이' and b['FRONT-02-002']['ko'][9:13]=='법계연기','use example')
            check('大呼其名' in source['FRONT-02-036']['original'] and source['FRONT-02-P30']['original']=='大呼','P30')
            check('비유' in changes['FRONT-02-P30']['reason'],'P30 reason')
        if unit=='01':
            sense=index(versions[1]/'senses.jsonl')['FRONT-01-010-T02']
            check(sense['surface']=='偏' and sense['korean']=='온','T02')
            check(all('온 세상에' in tx['FRONT-01-010']['ko'] for tx in (a,b)),'010')
        if unit=='05':
            check('FRONT-05-N002' in h and 'FRONT-05-N002' not in f and a['FRONT-05-005']['ko']==b['FRONT-05-005']['ko'],'N002')
        small = {k for k,v in source.items() if v['layer']=='소자'}
        altered = {k for k in source if a[k]['ko']!=b[k]['ko']}
        for key,change in changes.items():
            check((change['before'],change['after'])==(a[key]['ko'],b[key]['ko']), key)
        def clean(tx): return ''.join(c for c in tx if c.isalnum())
        row = dict(units=len(a),small=len(small),display=len(a)-len(f),changed=len(altered),
                   changed_visible=len(altered-set(f)),changed_alnum=sum(clean(a[k]['ko'])!=clean(b[k]['ko']) for k in a),
                   changes_rows=len(changes),notes_D1=len(f),notes_D2=len(h))
        counts.update(row)
        counts.update(v['kind'] for v in h.values())
        row['new_notes_on_unchanged']=sorted({pt['segment'] for k in set(h)-set(f)
                                            for pt in h[k]['points'] if pt['segment'] not in altered})
        row['small_other']=sorted(small-set(f))
        stats[unit]=row
        for key in sorted(f):
            p,q = f[key]['points'][0],h[key]['points'][0]
            par=p['segment']
            parents[par]+=1
            x,y=a[par]['ko'],b[par]['ko']
            s,t=p['start'],p['end']
            hits=[m.start() for m in re.finditer('(?='+re.escape(x[s:t])+')',y)]
            g,cost=grid(x,y)
            possible,choices=paths(g,len(x),len(y),s,t)
            pred = {'A':(s,t) if t<=len(y) else None,
                    'B':(hits[0],hits[0]+t-s) if len(hits)==1 else None,
                    'C':choices['MDI'], 'C2':choices['DIM']}
            target = (q['start'],q['end'])
            record = dict(note=key,parent=par,D1_start=s,D1_end=t,D2_start=target[0],D2_end=target[1],
                          occurrences=len(hits),body_changed=int(key in altered),anchor_changed=int(p['anchor']!=q['anchor']))
            for name,pair in pred.items():
                record[name+'_start'],record[name+'_end']=pair or ('','')
                record[name+'_exact']=int(pair==target)
            compared.append({k:str(v) for k,v in record.items()})
            for order,pair in choices.items():
                check(pair in possible,key)
                counts['exact_'+order]+=int(pair==target)
            outcome = 'impossible' if target not in possible else ('forced' if len(possible)==1 else 'optional')
            counts[outcome]+=1
            counts['variable']+=int(len(possible)>1)
            if pred['C']==pred['C2']:
                counts['agree_'+outcome]+=1
                counts['agree_with_variation']+=int(len(possible)>1)
            out.append(dict(**record,D1_text=p['anchor'],D2_text=q['anchor'],cost=cost,
                            intervals=len(possible-{None}),empty_possible=int(None in possible),
                            all_optimal_paths=outcome))
    with submitted.open(encoding='utf-8-sig',newline='') as fp:
        original=list(csv.DictReader(fp))
    check(original==compared,'submitted CSV mismatch')
    report.update(submitted_csv_sha256=sha(submitted.read_bytes()),matched_rows=len(original),matched_cols=len(original[0]),
                  units=stats,counts=dict(counts),parents=len(parents))
    for label,group in [('all',out),('without_038',[r for r in out if r['parent']!='FRONT-02-038'])]:
        table={}
        for name in ['A','B','C','C2']:
            table[name]=dict(candidates=sum(r[name+'_start']!='' for r in group),
                             starts=sum(r[name+'_start']==r['D2_start'] for r in group),
                             ends=sum(r[name+'_end']==r['D2_end'] for r in group),
                             exact=sum(r[name+'_exact'] for r in group))
        report[label]=table
    pairs=[(r,t) for r,t in itertools.combinations(out,2) if r['parent']==t['parent']]
    report['pairs']=len(pairs)
    report['inversions']=[(r['note'],t['note']) for r,t in pairs if (r['D1_start']-t['D1_start'])*(r['D2_start']-t['D2_start'])<0]
    report['hits']=dict(Counter(r['occurrences'] for r in out))
    report['changed_notes']=sum(r['body_changed'] for r in out)
    report['changed_anchors']=sum(r['anchor_changed'] for r in out)
    report['tie_comparison']=dict(Counter(('agree' if (r['C_start'],r['C_end'])==(r['C2_start'],r['C2_end']) else 'differ')
        + '_'+str(r['C_exact'])+str(r['C2_exact']) for r in out))
    with open('projection.csv','w',encoding='utf-8-sig',newline='') as fp:
        writer=csv.DictWriter(fp,fieldnames=list(out[0]),lineterminator='\n')
        writer.writeheader()
        writer.writerows(out)
    Path('counts.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    print('Verified',len(original),'rows. See counts.json and projection.csv.')

if __name__=='__main__':
    if len(sys.argv) != 3:
        sys.exit('Usage: python3 -IB paths.py /path/to/jungto-studies notes.csv')
    if any(Path(f).exists() for f in ('counts.json', 'projection.csv')):
        sys.exit('Use a new working directory for the two output files.')
    main(Path(sys.argv[1]),Path(sys.argv[2]))
