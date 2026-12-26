from pathlib import Path
import sherpa_onnx as so, numpy as np, lameenc, base64
root = Path("kokoro-multi-lang-v1_1")
kokoro = so.OfflineTtsKokoroModelConfig(
    model=str(next(root.glob('*.onnx'))), voices=str(root/'voices.bin'),
    tokens=str(root/'tokens.txt'), data_dir=str(root/'espeak-ng-data'),
    lexicon=f"{root}/lexicon-zh.txt,{root}/lexicon-us-en.txt",
)
config = so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=kokoro, num_threads=2))
assert config.validate()
tts = so.OfflineTts(config)
out=Path("out")
out.mkdir(exist_ok=True)
def mp3(x, rate, kb=48):
    enc=lameenc.Encoder()
    enc.set_bit_rate(kb)
    enc.set_in_sample_rate(rate)
    enc.set_channels(1)
    enc.set_quality(2)
    return bytes(enc.encode(np.clip(x * 30000,-32767,32767).astype('<i2').tobytes()) + enc.flush())
def preview(data):
    sample=base64.b64encode(data).decode()
    for i in range(0,len(sample),3072):
        print("RadioSample",sample[i:i+3072])
clips=[]
for sid in [3,8,20,32,48,58,62,72,85,99]:
    a=tts.generate("敌群逼近，准备接战！",sid=sid,speed=1.1)
    x=np.asarray(a.samples)
    print(sid, a.sample_rate,round(len(x)/a.sample_rate,3))
    clips.extend([x,np.zeros(int(a.sample_rate*.23))])
result=mp3(np.concatenate(clips),a.sample_rate,40)
(out/'audition.mp3').write_bytes(result)
preview(result)
