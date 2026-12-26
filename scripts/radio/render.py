from pathlib import Path
import numpy as np, lameenc, base64
from misaki import ja
from kokoro_onnx import Kokoro
tts = Kokoro("kokoro-v1.0.onnx","voices-v1.0.bin")
g2p = ja.JAG2P()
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
for voice in ['af_heart','af_bella','af_sarah','am_michael','am_fenrir','am_onyx','jf_alpha','jf_gongitsune','jf_nezumi','jf_tebukuro','jm_kumo']:
    jp = voice.startswith("j")
    phrase = g2p("敵機接近、迎撃開始！")[0] if jp else "Hostiles inbound. Weapons hot!"
    x, rate = tts.create(phrase,voice=voice,speed=1.06,is_phonemes=jp)
    print(voice,rate,round(len(x)/rate,3))
    clips.extend([x,np.zeros(int(rate*.25))])
result=mp3(np.concatenate(clips),rate,40)
(out/'audition.mp3').write_bytes(result)
preview(result)
