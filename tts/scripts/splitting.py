import pandas as pd
from sklearn.model_selection import train_test_split
import os

def split_dataset(metadata_path, output_dir, train_ratio=0.8, val_ratio=0.1, test_ratio=0.1):
    print(f"Reading metadata from {metadata_path}...")
    # Read the clean metadata
    df = pd.read_csv(metadata_path, sep='|', header=None, names=['id', 'text'])
    
    # First split: Train vs Temp (Val + Test)
    # If ratios are 0.8, 0.1, 0.1, then Temp is 0.2
    temp_ratio = val_ratio + test_ratio
    train_df, temp_df = train_test_split(df, test_size=temp_ratio, random_state=42, shuffle=True)
    
    # Second split: Val vs Test
    # Calculate relative ratio for test from temp
    # If temp is 0.2 and test is 0.1, then test_size relative to temp is 0.5
    relative_test_ratio = test_ratio / temp_ratio
    val_df, test_df = train_test_split(temp_df, test_size=relative_test_ratio, random_state=42, shuffle=True)
    
    print(f"Total samples: {len(df)}")
    print(f"Training samples: {len(train_df)}")
    print(f"Validation samples: {len(val_df)}")
    print(f"Testing samples: {len(test_df)}")
    
    # Save the splits
    train_path = os.path.join(output_dir, "metadata_train.csv")
    val_path = os.path.join(output_dir, "metadata_val.csv")
    test_path = os.path.join(output_dir, "metadata_test.csv")
    
    train_df.to_csv(train_path, sep='|', index=False, header=None)
    val_df.to_csv(val_path, sep='|', index=False, header=None)
    test_df.to_csv(test_path, sep='|', index=False, header=None)
    
    print(f"Splits saved to {output_dir}")

if __name__ == "__main__":
    split_dataset("metadata_cleaned.csv", ".")
