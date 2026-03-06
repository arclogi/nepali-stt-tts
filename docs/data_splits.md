# 📊 Neural Dataset Engineering & Data Splitting

In the ArclogiLab environment, the `Data_splits.ipynb` workflow is the bridge between raw, noisy transcriptions and a production-ready training set for our Nepali ASR and TTS engines. This stage focuses on **Linguistic Cleaning**, **Statistical Validation**, and **Feature Scaling**.

---

## 🚀 Overview: The `filtered.tsv` Pipeline

This process targets the `filtered.tsv` file (derived from `line_index.tsv`), which contains approximately **9,935 verified utterances**. The goal is to ensure that the text fed into the neural models is **uniform, artifact-free, and statistically balanced**.

---

## 🎯 Key Engineering Steps

### 1. Linguistic Normalization

To maximize the accuracy of the CTC (Connectionist Temporal Classification) loss used in our XLS-R models, the text must be sanitized:

- **Punctuation Removal:** Strips characters like `।`, `,`, and `?` to prevent the model from wasting capacity on non-phonetic symbols.  
- **Case Normalization:** While Devanagari is case-less, the `.lower()` method ensures that any mixed-script or English-origin acronyms (like API or Lab) are standardized.

```python id="b3h8qd"
# Arclogi standard cleaning
import string

def clean_text(text):
    text = text.lower()
    # Removes standard and Devanagari punctuation
    text = text.translate(str.maketrans("", "", string.punctuation + "।"))
    return text.strip()

2. Statistical Profiling

We analyze the “density” of each utterance to identify outliers that might destabilize training:
	•	text_length: Character count (Max recorded: 111)
	•	word_count: Average ~2.96 words per utterance, indicating a dataset composed of short, punchy phrases—ideal for acoustic modeling.

3. Feature Scaling & Distribution

Using StandardScaler from scikit-learn, we normalize text metrics. This allows filtering of “ultra-short” or “ultra-long” outliers that could cause gradient spikes during backpropagation.

Metric	Importance for ASR/TTS
Word Count	Helps determine the “Duration Predictor” weights in VITS.
Text Length	Used to calculate the padding_mask for Transformer attention.


⸻

📈 Visual Insights

The pipeline uses seaborn to generate Word Count Distributions:
	•	Insight: A heavy concentration around 2–4 words suggests the model will be highly proficient at command-style speech (e.g., “नमस्ते”, “यता आउनुहोस्”).
	•	Action: For complex sentence synthesis, these plots guide whether additional long-form data needs to be injected into the datasets/uploads/ directory.

⸻

🛠️ Project Integration

This preprocessing logic directly informs the normalize_nepali_text method in our VITSProvider. By aligning the training-time preprocessing (in the notebook) with inference-time normalization (in the API), we ensure there is no training-serving skew, leading to higher transcription confidence scores.

⸻

📂 Expected Outputs
	•	clean_text: The final string used as the “Target” for the model.
	•	word_count_scaled: A normalized feature used for data-sharding and batching efficiency.
	•	Balanced Splits: Clear separation between Training, Validation, and Test sets to prevent data leakage between speakers (spk_id).

