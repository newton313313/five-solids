# How far two pictures are apart, after a change that should change nothing:  python compare.py a.png b.png
import sys; import numpy as np; from PIL import Image
a, b = (np.array(Image.open(f).convert('RGB')).astype(int) for f in sys.argv[1:3]); d = abs(a - b).max(2)
print(f'largest difference {d.max()} of 255; {(d > 0).mean():.3%} of pixels differ, {(d > 2).mean():.4%} by more than 2')
