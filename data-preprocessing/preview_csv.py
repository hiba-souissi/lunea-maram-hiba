import pandas as pd
import gzip

file_path = "lunea-ai/datasets/en.openbeautyfacts.org.products.csv"
df = pd.read_csv(file_path, sep='\t', nrows=1000, low_memory=False, on_bad_lines='skip')

print(df.head())
print("Colonnes disponibles :", df.columns[:50])  # first 50
print("Nombre total de colonnes :", len(df.columns))
