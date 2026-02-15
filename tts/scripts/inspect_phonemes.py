import numpy as np
import os

file_path = "output/phoneme_cache/bmVwXzA1NDZfMDA1NDY2MDk2Ng==_phoneme.npy"
if os.path.exists(file_path):
    data = np.load(file_path)
    print(f"Data shape: {data.shape}")
    print(f"Data content: {data}")
else:
    print("File not found.")
