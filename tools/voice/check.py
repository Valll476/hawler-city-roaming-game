# step 5: do the sung words sound like the words?  The aligner, trained on her speech, fits every sung line to its true words and to the words of other lines.
#   KEEP=1 python tools/voice/songs.py first.  MFA=command that runs the Montreal Forced Aligner (default: mfa)
import os, glob, sys, shutil, subprocess, csv, collections, numpy as np
M={'A':'aa','I':'ih','U':'uu','C':'ch','J':'jh','S':'sh','Z':'zh','L':'ll','R':'rr','H':'hh','E':'ain','G':'gh','?':'gs','1':'ih'}
S=os.environ.get('VOICE') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'voice'); T=S+'/test'; shutil.rmtree(T,ignore_errors=True)
W=sorted(glob.glob(S+'/dry/*.wav')); L=[open(w[:-4]+'.txt').read().split() for w in W]; code=lambda w:'w'+''.join('abcdefghijklmnopqrstuvwxyz'[ord(c)%26]+'abcdefghijklmnopqrstuvwxyz'[ord(c)//26%26] for c in w)
if len(sys.argv)>1: K=[i for i,w in enumerate(W) if any(a in w for a in sys.argv[1:])]; W=[W[i] for i in K]; L=[L[i] for i in K]
D={code(w):' '.join(M.get(c,c) for c in w) for l in L for w in l}; os.makedirs(T); open(T+'/c.yaml','w').write('beam: 100\nretry_beam: 400\n'); open(T+'/dict.txt','w').write('\n'.join(f'{k}\t{v}' for k,v in sorted(D.items()))+'\n')
rs=np.random.default_rng(1)
for kind in ('true','wrong'):
    os.makedirs(f'{T}/{kind}/v')
    for i,(w,l) in enumerate(zip(W,L)):
        if kind=='wrong': c=[m for m in L if m!=l and abs(sum(map(len,m))-sum(map(len,l)))<=2] or [m for m in L if m!=l]; l=c[rs.integers(len(c))]
        b=os.path.basename(w)[:-4]; os.symlink(w,f'{T}/{kind}/v/{b}.wav'); open(f'{T}/{kind}/v/{b}.lab','w').write(' '.join(map(code,l)))
P=[]
for kind in ('true','wrong'): e=dict(os.environ,MFA_ROOT_DIR=S+'/mfaroot_'+kind); P.append(subprocess.Popen([*os.environ.get('MFA','mfa').split(),'align','--clean','--quiet','--single_speaker','--num_jobs','2','--config_path',T+'/c.yaml',f'{T}/{kind}',T+'/dict.txt',S+'/model.zip',f'{T}/out_{kind}'],env=e,stdout=open(f'{T}/{kind}.log','w'),stderr=subprocess.STDOUT))
[p.wait() for p in P]
R={k:{r['file']:r for r in csv.DictReader(open(f'{T}/out_{k}/alignment_analysis.csv'))} for k in ('true','wrong') if os.path.exists(f'{T}/out_{k}/alignment_analysis.csv')}; print({k:len(v) for k,v in R.items()})
key='speech_log_likelihood'; g=collections.defaultdict(list)
for f,r in R['true'].items():
    if f in R['wrong'] and r[key] and R['wrong'][f][key]: g[f.split('-')[0]].append((float(r[key]),float(R['wrong'][f][key]),f))
for n,l in g.items(): d=[a-b for a,b,_ in l]; print(f'{n}: {sum(x>0 for x in d)} of {len(d)} lines fit their own words best; mean fit {np.mean([a for a,_,_ in l]):.2f}, wrong words {np.mean([b for _,b,_ in l]):.2f}; weakest', [(f,round(a-b,2)) for a,b,f in sorted(l,key=lambda t:t[0]-t[1])[:4]])
