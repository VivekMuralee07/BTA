"""Speaks every line of the story, once, on a computer, so that the phone only has to play it.
   python voices.py MODEL_DIR WORK_DIR [part parts]   then   python voices.py pack WORK_DIR
The voice is Kokoro 82M (Apache 2.0) through sherpa-onnx (Apache 2.0): made-up voices that belong to no real person.
Reads godot/data/story.json; writes assets/godot_voices/voices.bin: length of the list, the list {key: [start, length]}, the clips (Ogg Vorbis)."""
import json, os, re, struct, subprocess, sys
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); d = json.load(open(f'{root}/godot/data/story.json')); people = d['people']
def key(who, text):
    h = 0xcbf29ce484222325
    for b in f'{who}|{text}'.encode(): h = (h ^ b) * 0x100000001b3 & 0xffffffffffffffff
    return f'{h:016x}'
# Who speaks how: number of the voice, speed, pitch
V = dict(pilot=(15, 1.08, 1.0), mind=(5, 0.95, 0.97), architect=(36, 0.93, 0.92), metro=(21, 0.95, 1.02), you=(33, 1.0, 1.0), kavya=(31, 1.06, 1.0), basha=(34, 1.05, 1.04), yusuf=(26, 0.92, 0.95), zoya=(4, 1.1, 1.05), meera=(32, 1.0, 1.0), murthy=(19, 1.0, 1.02), nalini=(21, 0.97, 0.97), devaiah=(34, 0.95, 0.91), ranga=(17, 1.0, 1.0), anita=(20, 0.93, 0.92), kencha=(14, 1.05, 0.97), postman=(25, 0.88, 0.94), bhoopal=(27, 1.0, 0.98),
    kulfi=(18, 1.05, 0.95), pereira=(11, 1.0, 0.93), auditor=(24, 1.05, 1.06), major=(13, 1.08, 0.95), doctor=(26, 0.93, 1.06), fixer=(27, 0.9, 1.05), duchess=(22, 0.92, 0.93), armourer=(17, 0.93, 0.93), banker=(23, 0.97, 0.94), speaker=(12, 0.95, 0.92), general=(16, 0.95, 0.88), guardA=(29, 1.05, 0.96), guardB=(15, 1.05, 0.98), guardC=(36, 1.0, 0.94), lady=(35, 1.05, 1.0), gent=(24, 1.02, 0.96), radio=(13, 1.1, 1.0), dsouza=(20, 1.0, 0.98), ilango=(33, 1.08, 0.92), rukmini=(32, 1.05, 1.07), officer=(27, 1.05, 1.0), heble=(15, 1.0, 1.04), alva=(24, 0.95, 0.9), forger=(25, 1.0, 1.08), clerk=(12, 1.05, 1.06), shanta=(31, 0.98, 1.08), tailor=(26, 1.0, 1.02), manja=(18, 1.1, 1.05))
MEN, WOMEN = [11, 12, 13, 15, 16, 17, 18, 24, 27, 29, 33, 34, 36], [1, 2, 5, 9, 20, 21, 23, 31, 32, 35]; FEMALE = {6, 7, 8, 9, 10, 23, 24, 25, 26, 32, 33}
def voice(who):
    if who in V: return V[who]
    l = WOMEN if people[who]['who'] in FEMALE else MEN; n = sum(map(ord, who)); return l[n % len(l)], 0.98 + n % 5 * 0.03, 0.95 + n % 7 * 0.017
# Names, and how they sound (the model only knows words from its list, and silently leaves out all others)
NAMES = dict(champaka='ʧ ˈ ʌ m p ə k ə', gulmohar='ɡ ˈ ʊ l m Q h ɑ ː ɹ', indiranagar='ˌ ɪ n d ɪ ɹ ə n ˈ ʌ ɡ ə ɹ', vivekananda='v ɪ v ˌ ɛ ː k ə n ˈ ʌ n d ə', appaji='ˈ ʌ p ə ʤ i ː', arjun='ˈ ɑ ː ɹ ʤ ʊ n', kavya='k ˈ ɑ ː v j ə', pereira='p ə ɹ ˈ ɛ ː ɹ ə', matsya='m ˈ ʌ t s j ə', kaala='k ˈ ɑ ː l ə', nirmaya='n ɪ ə m ˈ ɑ ː j ə', mendis='m ˈ ɛ n d ɪ s', kote='k ˈ O t A', nalini='n ˈ ʌ l ɪ n i ː', manja='m ˈ ʌ n ʤ ə', zoya='z ˈ Y ə', kencha='k ˈ ɛ n ʧ ə', meera='m ˈ ɪ ə ɹ ə', alva='ˈ a l v ə', ranga='ɹ ˈ ʌ ŋ ɡ ə', devaiah='d ˈ A v ə j ə', rukmini='ɹ ˈ ʊ k m ɪ n i ː', sampige='s ˈ ʌ m p ɪ ɡ A', nagara='n ˈ ʌ ɡ ə ɹ ə', varuna='v ˈ ʌ ɹ ʊ n ə', halasuru='h ˈ ʌ l ə s ˌ u ː ɹ u', kulfi='k ˈ ʊ l f i ː', raja='ɹ ˈ ɑ ː ʤ ə', bengaluru='b ˈ ɛ ŋ ɡ ə l ˌ u ː ɹ u', paisa='p ˈ I s ə', rupees='ɹ u ː p ˈ i ː z', basha='b ˈ ɑ ː ʃ ə', yusuf='j ˈ u ː s ʊ f', murthy='m ˈ ʊ ə t i ː', bhai='b ˈ I')
def lexicon(D, out):
    """The words that are missing from the list: names as above, and forms of words that are in it"""
    lex = {}
    for l in open(D + 'lexicon-gb-en.txt', encoding='utf8'): w, _, ph = l.rstrip('\n').partition(' '); lex.setdefault(w.lower(), ph.split())
    lex.update({k: v.split() for k, v in NAMES.items()}); hard, hiss = set('ptkfθ'), set('szʃʒʧʤ')
    def plural(p): return p + (['ɪ', 'z'] if p[-1] in hiss else ['s'] if p[-1] in hard else ['z'])
    def past(p): return p + (['ɪ', 'd'] if p[-1] in 'td' else ['t'] if p[-1] in hard | set('sʃʧ') else ['d'])
    def find(w):
        if w in lex and w not in NAMES: return None
        if w in lex: return lex[w]
        for end, f, back in (("s'", lambda p: p, ('s',)), ("'s", plural, ('',)), ('ies', plural, ('y',)), ('es', plural, ('', 'e')), ('s', plural, ('',)), ('ied', past, ('y',)), ('ed', past, ('', 'e')), ('ing', lambda p: p + ['ɪ', 'ŋ'], ('', 'e')), ('ers', lambda p: p + ['ə', 'z'], ('', 'e'))):
            if w.endswith(end):
                for b in back:
                    q = w[:-len(end)] + b; r = lex.get(q) or (find(q) if len(q) > 3 else None)
                    if r: return f(list(r))
        if w.endswith('bbed'): return past(list(lex[w[:-3]]))
    new, miss = {}, set()
    for _, t in lines().values():
        for w in re.findall(r"[A-Za-z][A-Za-z']*", speak(t)):
            w = w.lower().rstrip("'") if not w.lower().endswith("s'") else w.lower()
            if w in lex and w not in NAMES: continue
            p = find(w); new.update({w: p}) if p else miss.add(w)
    open(out, 'w', encoding='utf8').write(''.join(f"{w} {' '.join(p)}\n" for w, p in sorted(new.items()))); return miss
def speak(t):
    t = re.sub(r'₹\s*([\d,]+)', lambda m: m[1].replace(',', '') + ' rupees', t)
    for a, b in (('MG Road', 'M G Road'), ('1998', 'nineteen ninety-eight'), ('100', 'hundred'), ('SI ', 'S I ')): t = t.replace(a, b)
    return re.sub(r'[“”"]', '', t).replace('’', "'").replace('—', ', ').replace('–', ' to ').replace('…', '...')
def lines():
    out = {}
    def walk(o):
        if isinstance(o, list):
            if len(o) == 2 and isinstance(o[0], str) and isinstance(o[1], str) and o[0] in people: out[key(*o)] = tuple(o)
            else: [walk(q) for q in o]
        elif isinstance(o, dict): [walk(q) for q in o.values()]
    for k in ('missions', 'jobs', 'heists', 'crew'): walk(d[k])
    for l in d['barks']:
        for w, t in zip(('guardA', 'guardB', 'guardC'), l): out[key(w, t)] = (w, t)
    stops = ('Swami Vivekananda Road', 'Indiranagar', 'Halasuru', 'Trinity', 'MG Road')
    for t in [f'Next station, {s}. Doors will open on the left.' for s in stops] + [f'The train for {s} is arriving. Please stand behind the yellow line.' for s in (stops[0], stops[-1])] + ['This is the last station. Thank you for travelling with us.', 'Please stand clear of the doors.']: out[key('metro', t)] = ('metro', t)
    return out
if __name__ == '__main__' and sys.argv[1] == 'count':
    l = lines(); print(len(l), 'lines', sum(len(t) for _, t in l.values()), 'letters', len({w for w, _ in l.values()}), 'speakers')
elif __name__ == '__main__' and sys.argv[1] == 'pack':
    l, w = lines(), sys.argv[2]; at, idx, blob = 0, {}, []; miss = [q for k, q in l.items() if not os.path.exists(f'{w}/{k}.ogg')]
    for k in sorted(l):
        if os.path.exists(f'{w}/{k}.ogg'): b = open(f'{w}/{k}.ogg', 'rb').read(); idx[k] = [at, len(b)]; at += len(b); blob.append(b)
    os.makedirs(f'{root}/assets/godot_voices', exist_ok=True); head = json.dumps(idx, separators=(',', ':')).encode()
    with open(f'{root}/assets/godot_voices/voices.bin', 'wb') as f: f.write(struct.pack('<I', len(head)) + head + b''.join(blob))
    print(len(idx), 'clips', round(at / 1e6, 1), 'MB,', len(miss), 'missing', miss[:3])
elif __name__ == '__main__':
    import numpy as np, sherpa_onnx, soundfile as sf
    D, w = sys.argv[1].rstrip('/') + '/', sys.argv[2]; part, parts = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, 1); os.makedirs(w, exist_ok=True)
    miss = lexicon(D, f'{w}/names{part}.txt'); print('unknown words:', miss, flush=True)
    tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=D + 'model.onnx', voices=D + 'voices.bin', tokens=D + 'tokens.txt', data_dir=D + 'espeak-ng-data', dict_dir=D + 'dict', lexicon=f'{w}/names{part}.txt,' + D + 'lexicon-gb-en.txt,' + D + 'lexicon-zh.txt'), num_threads=max(1, 4 // parts))))
    todo = [(k, q) for i, (k, q) in enumerate(sorted(lines().items())) if i % parts == part and not os.path.exists(f'{w}/{k}.ogg')]
    for n, (k, (who, text)) in enumerate(todo):
        sid, speed, pitch = voice(who); speed *= 0.86 if len(text) < 16 else 1; # one word on its own comes out rushed
        a = tts.generate(speak(text), sid=sid, speed=speed / pitch); x = np.array(a.samples, np.float32)
        loud = np.where(np.abs(x) > 0.012)[0]; x = x[max(0, loud[0] - 600):loud[-1] + 2400] if len(loud) else x; r = np.sqrt(np.mean(x[np.abs(x) > 0.02] ** 2)) if (np.abs(x) > 0.02).any() else 1; x = np.tanh(x * 0.13 / max(r, 1e-4)) * 0.95
        tmp = f'{w}/{k}.wav'; sf.write(tmp, x, a.sample_rate); fx = f'asetrate={int(a.sample_rate * pitch)},aresample=24000' + (',highpass=f=420,lowpass=f=2900' if who == 'radio' else '')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', fx, '-ac', '1', '-c:a', 'libvorbis', '-q:a', '1', f'{w}/{k}.part.ogg'], check=True); os.rename(f'{w}/{k}.part.ogg', f'{w}/{k}.ogg'); os.remove(tmp)
        if n % 25 == 0: print(n, 'of', len(todo), flush=True)
    print('done')
