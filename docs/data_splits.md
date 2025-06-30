# Data Splits and Preprocessing Notebook

## Overview
This Jupyter notebook (`Data_splits.ipynb`) performs data loading, cleaning, and preprocessing on a Nepali utterance dataset stored in `filtered.tsv`. It includes exploratory analysis, text preprocessing, and visualization of text statistics.

## Dataset
- **Source**: `./filtered.tsv`  
- **Columns**:
  - `utt_id`: Unique identifier for each utterance.
  - `spk_id`: Speaker identifier.
  - `text`: Raw text of the utterance (in Nepali).

## Features
1. **Data Loading**:
   - Loads the dataset using `pandas` and checks its shape (`9935 samples x 3 columns`).

2. **Data Cleaning**:
   - Checks for null values (none found).
   - Removes duplicate utterances (none found in this dataset).

3. **Text Analysis**:
   - Adds columns for `text_length` (character count) and `word_count`.
   - Computes descriptive statistics (mean, min, max, etc.) for these metrics.

4. **Text Preprocessing**:
   - Converts text to lowercase.
   - Removes punctuation using `string.punctuation`.

5. **Feature Scaling**:
   - Scales `text_length` and `word_count` using `StandardScaler`.

6. **Visualization**:
   - Plots a histogram of word counts using `seaborn`.

## Code Snippets
### Key Functions
```python
# Clean text: lowercase and remove punctuation
def clean_text(text):
    text = text.lower()
    text = text.translate(str.maketrans("", "", string.punctuation))
    return text

# Scale numerical features
scaler = StandardScaler()
df[["text_length_scaled", "word_count_scaled"]] = scaler.fit_transform(df[["text_length", "word_count"]])
```

### Visualization
```python
# Word count distribution
plt.figure(figsize=(10, 5))
sns.histplot(df["word_count"], bins=30, kde=True, color="skyblue")
plt.title("Word Count Distribution")
plt.xlabel("Word Count")
plt.ylabel("Frequency")
plt.grid(True)
plt.show()
```

## Output
- **Preprocessed Data**:  
  - New columns: `clean_text`, `text_length_scaled`, `word_count_scaled`.
- **Statistics**:
  - Mean word count: ~2.96 words per utterance.
  - Max text length: 111 characters.

## Dependencies
- Python 3.x
- Libraries:
  ```bash
  pandas numpy matplotlib seaborn scikit-learn
  ```

## Usage
1. Place `filtered.tsv` in the same directory as the notebook.
2. Run cells sequentially to reproduce the analysis.
3. Modify preprocessing steps (e.g., add stopword removal) as needed.
