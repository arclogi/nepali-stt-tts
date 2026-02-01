import zipfile
import os
from tqdm import tqdm

def unzip_file(zip_path, extract_to):
    if not os.path.exists(zip_path):
        print(f"Error: {zip_path} not found.")
        return

    # Check if extract_to directory exists, create if not
    if not os.path.exists(extract_to):
        os.makedirs(extract_to)

    try:
        with zipfile.ZipFile(zip_path, 'r') as zip_ref:
            # Get list of files for progress bar
            file_list = zip_ref.namelist()
            
            # Extract with progress bar
            for file in tqdm(file_list, desc="Extracting"):
                zip_ref.extract(file, extract_to)
                
        print(f"Successfully extracted {zip_path} to {extract_to}")
    except zipfile.BadZipFile:
        print(f"Error: {zip_path} is a bad zip file.")
    except Exception as e:
        print(f"An error occurred: {e}")

if __name__ == "__main__":
    # Define file paths
    zip_file = "ne_np_female.zip"
    extract_directory = "."  # Extract to current directory

    unzip_file(zip_file, extract_directory)
