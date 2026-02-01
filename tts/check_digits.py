import pandas as pd
import re

def check_digits(metadata_path):
    print(f"Checking for digits in {metadata_path}...")
    df = pd.read_csv(metadata_path, sep='|', header=None, names=['id', 'text'])
    
    # Regex for digits (Latin and Devanagari)
    digit_pattern = re.compile(r'[0-9०-९]')
    
    digits_found = df[df['text'].apply(lambda x: bool(digit_pattern.search(x)))]
    
    if len(digits_found) > 0:
        print(f"Found {len(digits_found)} lines with digits.")
        print("Examples:")
        print(digits_found.head(10))
    else:
        print("No digits found in the text column.")

if __name__ == "__main__":
    check_digits("metadata_cleaned.csv")
