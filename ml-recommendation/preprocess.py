import pandas as pd
import numpy as np
import json
from sklearn.impute import SimpleImputer
import re

def preprocess_products_data():
    # Charger les données
    df = pd.read_csv("C:/Users/Administrateur/Documents/lunea/lunea-ai/datasets/en.openbeautyfacts.org.products.csv", 
                     sep='\t', low_memory=False)
    
    print(f"Données originales: {df.shape[0]} produits, {df.shape[1]} colonnes")
    
    # Colonnes pertinentes pour notre application
    relevant_columns = [
        'product_name', 'generic_name', 'ingredients_text', 'categories', 
        'skin_type', 'skin_concerns', 'brands', 'environmental_impact_score',
        'nutriscore_score', 'countries'
    ]
    
    # Filtrer les colonnes disponibles
    available_cols = [col for col in relevant_columns if col in df.columns]
    df = df[available_cols]
    
    # Nettoyage des noms de produits
    df['product_name'] = df['product_name'].fillna('Produit sans nom')
    
    # Standardiser les types de peau
    if 'skin_type' in df.columns:
        df['skin_type'] = df['skin_type'].fillna('all').str.lower()
        # Normaliser les valeurs
        skin_mapping = {
            'normal': 'normal',
            'dry': 'sèche',
            'oily': 'grasse',
            'combination': 'mixte',
            'sensitive': 'sensible',
            'all': 'tous'
        }
        df['skin_type'] = df['skin_type'].apply(
            lambda x: skin_mapping.get(x, 'tous') if pd.notnull(x) else 'tous'
        )
    
    # Traitement des ingrédients
    if 'ingredients_text' in df.columns:
        df['ingredients_clean'] = df['ingredients_text'].fillna('').str.lower()
        # Extraire les ingrédients clés
        key_ingredients = ['hyaluronic acid', 'salicylic acid', 'niacinamide', 
                          'retinol', 'vitamin c', 'peptides', 'ceramides']
        
        for ingredient in key_ingredients:
            df[f'contains_{ingredient.replace(" ", "_")}'] = df['ingredients_clean'].str.contains(
                ingredient, na=False
            ).astype(int)
    
    # Créer des tags à partir des catégories
    if 'categories' in df.columns:
        df['categories_clean'] = df['categories'].fillna('').str.lower()
        # Extraire des tags
        product_types = ['cleanser', 'moisturizer', 'serum', 'toner', 'mask', 
                        'sunscreen', 'exfoliator', 'treatment']
        
        df['product_type'] = 'other'
        for p_type in product_types:
            mask = df['categories_clean'].str.contains(p_type, na=False)
            df.loc[mask, 'product_type'] = p_type
    
    # Nettoyer les préoccupations cutanées
    if 'skin_concerns' in df.columns:
        df['skin_concerns_clean'] = df['skin_concerns'].fillna('').str.lower()
        concerns_list = ['acne', 'aging', 'dark spots', 'dryness', 'redness', 
                        'sensitivity', 'oiliness', 'pores']
        
        for concern in concerns_list:
            df[f'targets_{concern.replace(" ", "_")}'] = df['skin_concerns_clean'].str.contains(
                concern, na=False
            ).astype(int)
    
    # Créer une colonne de description combinée
    df['description'] = df.apply(lambda row: create_description(row), axis=1)
    
    # Filtrer les produits valides
    df = df.dropna(subset=['product_name', 'product_type'])
    df = df[df['product_type'] != 'other']
    
    # Sauvegarder en JSON pour le backend
    products_json = df.to_dict('records')
    
    with open('../backend/data/products_processed.json', 'w', encoding='utf-8') as f:
        json.dump(products_json, f, ensure_ascii=False, indent=2)
    
    print(f"Produits prétraités: {len(products_json)} produits sauvegardés")
    
    # Sauvegarder également au format CSV pour ML
    df.to_csv('products_processed.csv', index=False, encoding='utf-8')
    
    return df

def create_description(row):
    """Créer une description textuelle pour le produit"""
    parts = []
    
    if pd.notnull(row['product_name']):
        parts.append(f"Produit: {row['product_name']}")
    
    if 'brands' in row.index and pd.notnull(row['brands']):
        parts.append(f"Marque: {row['brands']}")
    
    if 'product_type' in row.index and pd.notnull(row['product_type']):
        parts.append(f"Type: {row['product_type']}")
    
    if 'skin_type' in row.index and pd.notnull(row['skin_type']):
        parts.append(f"Type de peau: {row['skin_type']}")
    
    return ". ".join(parts)

if __name__ == "__main__":
    df = preprocess_products_data()
    print("Prétraitement terminé!")