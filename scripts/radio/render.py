"""Offline radio bank compiler. The game only downloads MP3s for the selected language."""
from pathlib import Path
import sys, json, subprocess
import numpy as np
from scipy import signal, ndimage
import imageio_ffmpeg

lang = sys.argv[1]
column = ['zh', 'en', 'ja'].index(lang)
lines = json.loads(Path(__file__).with_name('lines.json').read_text(encoding='utf8'))
out = Path('out')
out.mkdir(exist_ok=True)
rate = 24000

if lang == 'zh':
    import sherpa_onnx as so
    root = Path("kokoro-multi-lang-v1_1")
    kokoro = so.OfflineTtsKokoroModelConfig(
        model=str(next(root.glob('*.onnx'))), voices=str(root/'voices.bin'),
        tokens=str(root/'tokens.txt'), data_dir=str(root/'espeak-ng-data'),
        lexicon=f"{root}/lexicon-zh.txt,{root}/lexicon-us-en.txt",
    )
    config = so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=kokoro, num_threads=2))
    assert config.validate()
    tts = so.OfflineTts(config)
    def synth(text):
        # Explicit readings for common polyphonic characters.
        text = text.replace('干扰', '甘扰')
        a = tts.generate(text, sid=20, speed=1.17)
        assert a.sample_rate == rate
        return np.asarray(a.samples)
else:
    from kokoro_onnx import Kokoro
    tts = Kokoro('kokoro-v1.0.onnx', 'voices-v1.0.bin')
    if lang == 'ja':
        from misaki import ja
        g2p = ja.JAG2P()

    def synth(text):
        if lang == 'ja':
            text = text.replace('敵影', 'てきえい').replace('機体', 'きたい').replace('射線', 'しゃせん').replace('甲虫', 'こうちゅう')
            text = text.replace('機械の大蛇', '機械のおろち').replace('精鋭機', 'せいえいき').replace('一掃', 'いっそう')
            x, sr = tts.create(g2p(text)[0], voice='jf_alpha', speed=1.09, is_phonemes=True)
        else:
            x, sr = tts.create(text, voice='am_michael', speed=1.08)
        assert sr == rate
        return x


def process(samples):
    # Speech band, gentle presence lift and soft limiting. Preserve consonant tails.
    x = np.asarray(samples, dtype=float)
    x = signal.sosfilt(signal.butter(3, [155, 6800], fs=rate, btype='bandpass', output='sos'), x)
    x += .28 * signal.sosfilt(signal.butter(2, [1450, 4050], fs=rate, btype='bandpass', output='sos'), x)
    env = np.sqrt(np.maximum(0, ndimage.uniform_filter1d(x*x, size=240)))
    active = np.flatnonzero(env > max(env.max()*.012, .0002))
    x = x[max(0, active[0]-720):active[-1]+1560]
    assert np.all(np.isfinite(x)) and .25 < len(x)/rate < 6
    x = np.tanh(x * (.27 / np.sqrt(np.mean(x*x))))
    x *= .161 / np.sqrt(np.mean(x*x))
    x *= min(1, .86 / np.max(np.abs(x)))
    x[:120] *= np.linspace(0,1,120)
    x[-240:] *= np.linspace(1,0,240)
    return x


def group(key):
    if key.startswith(('boss','phase','part','down')) or key in ('expose','pull','clone','victory','charge','laser','turrets','repair'):
        return 'boss'
    if key in ('test','neon','ember','volt','frost','midas','contact','contact2','ramLesson','coilLesson','go','go2','go3',
               'lost','low','low2','offline','shield','coilBreak','ram','strike','triple','burst','combo10','ultReady','swarm',
               'clear','clear2','close','clean','clean2','safe','horde','flank','crowd') or key.startswith('ult_'):
        return 'field'
    return 'zone'


index = {}
for bank in ['field', 'zone', 'boss']:
    chunks = []
    offset = 0
    for key, versions in lines.items():
        if group(key) != bank:
            continue
        text = versions[column]
        x = process(synth(text))
        print(lang, bank, key, round(len(x)/rate,3), text, flush=True)
        chunks += [np.zeros(1440), x, np.zeros(2400)]
        index[key] = [bank, (offset+960)//24, (len(x)+1679)//24]
        offset += len(x)+3840
    # Leave at least 100 ms of silence after the last word and align to MPEG frames.
    chunks.append(np.zeros((-offset) % 576))
    pcm = (np.concatenate(chunks)*32767).astype('<i2').tobytes()
    mp3 = out / f'{lang}-{bank}.mp3'
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    subprocess.run([ffmpeg,'-v','error','-y','-f','s16le','-ar',str(rate),'-ac','1','-i','-',
                    '-c:a','libmp3lame','-b:a','64k','-write_xing','1',str(mp3)], input=pcm,check=True)
    check = subprocess.check_output([ffmpeg,'-v','error','-i',str(mp3),'-f','s16le','-'])
    print("Bank length", bank, len(check), len(pcm))
    assert abs(len(check)-len(pcm)) <= 4*1152
    reference = np.frombuffer(pcm,dtype='<i2').astype(float)/32768
    decoded = np.frombuffer(check,dtype='<i2').astype(float)/32768
    for b, start, length in index.values():
        if b == bank:
            excerpt = decoded[start*24:(start+length)*24]
            expected = reference[start*24:(start+length)*24]
            rms = np.sqrt(np.mean(excerpt**2))
            corr = np.corrcoef(excerpt,expected)[0,1]
            print("Quality", bank, start, round(rms,4), round(corr,3))
            assert .09 < rms < .19 and corr > .85
assert set(lines) == set(index)
(out / f'{lang}.json').write_text(json.dumps(index, separators=(',', ':')), encoding='utf8')
