import pandas as pd
import re

def normalize_text(text):
    # Mapping for Devanagari numerals
    nepali_numerals = {
        '०': 'सुन्ना', '१': 'एक', '२': 'दुई', '३': 'तीन', '४': 'चार',
        '५': 'पाँच', '६': 'छ', '७': 'सात', '८': 'आठ', '९': 'नौ'
    }
    # Mapping for Latin numerals (just in case)
    latin_numerals = {
        '0': 'सुन्ना', '1': 'एक', '2': 'दुई', '3': 'तीन', '4': 'चार',
        '5': 'पाँच', '6': 'छ', '7': 'सात', '8': 'आठ', '9': 'नौ'
    }
    
    # Replace digits with words
    for digit, word in nepali_numerals.items():
        text = text.replace(digit, f" {word} ")
    for digit, word in latin_numerals.items():
        text = text.replace(digit, f" {word} ")
        
    # Clean up extra spaces
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def normalize_dataset(input_path, output_path):
    print(f"Normalizing dataset: {input_path}")
    df = pd.read_csv(input_path, sep='|', header=None, names=['id', 'text'])
    
    # Apply normalization
    df['text'] = df['text'].apply(normalize_text)
    
    # Save back
    df.to_csv(output_path, sep='|', index=False, header=None)
    print(f"Normalized metadata saved to {output_path}")

if __name__ == "__main__":
    input_file = "metadata_cleaned.csv"
    output_file = "metadata_cleaned.csv" # Overwrite or save as new
    normalize_dataset(input_file, output_file)
