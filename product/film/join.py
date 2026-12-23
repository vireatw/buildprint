from PIL import Image; import os
from concurrent.futures import ThreadPoolExecutor
os.makedirs('hero',exist_ok=True); L=lambda s,i:Image.open(f'h{s+1}/{i:03d}.png').convert('RGB')
def one(n):   # each scene: 12 frames fading in (under the end of the one before), 60 clean, 12 fading out; frame 0 is clean
    s,k=divmod(n,72); im=L(s,k+12)
    if k>=60:
        u=(k-59)/13; u=u*u*(3-2*u); im=Image.blend(im,L((s+1)%5,k-60),u)
    im.save(f'hero/{n:03d}.png',compress_level=1)
with ThreadPoolExecutor(2) as e: list(e.map(one,range(360)))
