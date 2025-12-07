import pandas as pd
import json

file_path = "datasets/en.openbeautyfacts.org.products.csv.gz"
df = pd.read_csv(file_path, compression='gzip', low_memory=False)

categories = ['cleanser', 'serum', 'cream']
df_filtered = df[df['categories_tags'].str.contains('|'.join(categories), na=False)]

df_sample = df_filtered.sample(n=100, random_state=42)

products = []
for _, row in df_sample.iterrows():
    products.append({
        "id": row.get("code", ""),
        "name": row.get("product_name", "Unknown"),
        "brand": row.get("brands", "Unknown"),
        "type": row.get("categories", "Unknown"),
        "skin": ["grasse","sèche"],  # placeholder, à ajuster si possible
        "ingredients": row.get("ingredients_text", ""),
        "price": "?"  
    })

with open("../backend/data/products_lunea.json", "w", encoding="utf8") as f:
    json.dump(products, f, ensure_ascii=False, indent=2)
