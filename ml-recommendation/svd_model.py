import pandas as pd
import numpy as np
from sklearn.decomposition import TruncatedSVD
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
import joblib
import json
import warnings
warnings.filterwarnings('ignore')

class SVDRecommender:
    def __init__(self, n_components=20):
        self.n_components = n_components
        self.svd = None
        self.preprocessor = None
        self.product_ids = None
        self.feature_matrix = None
        self.df_features = None
        
    def prepare_features(self, df):
        """Préparer les features pour SVD"""
        print("Préparation des features...")
        
        # Sauvegarder les IDs de produits
        self.product_ids = df.index.tolist()
        self.df_features = df.copy()
        
        # Colonnes numériques
        numeric_features = []
        if 'environmental_impact_score' in df.columns:
            df['environmental_impact_score'] = pd.to_numeric(df['environmental_impact_score'], errors='coerce')
            numeric_features.append('environmental_impact_score')
        if 'nutriscore_score' in df.columns:
            df['nutriscore_score'] = pd.to_numeric(df['nutriscore_score'], errors='coerce')
            numeric_features.append('nutriscore_score')
        
        # Colonnes catégorielles
        categorical_features = []
        if 'skin_type' in df.columns:
            categorical_features.append('skin_type')
        if 'product_type' in df.columns:
            categorical_features.append('product_type')
        
        # Colonnes binaires (ingrédients et préoccupations)
        binary_features = [col for col in df.columns if col.startswith('contains_') or col.startswith('targets_')]
        
        # Créer le préprocesseur
        numeric_transformer = Pipeline(steps=[
            ('imputer', SimpleImputer(strategy='mean')),
            ('scaler', StandardScaler())
        ])
        
        categorical_transformer = Pipeline(steps=[
            ('imputer', SimpleImputer(strategy='constant', fill_value='unknown')),
            ('onehot', OneHotEncoder(handle_unknown='ignore', sparse_output=False))
        ])
        
        if numeric_features or categorical_features:
            self.preprocessor = ColumnTransformer(
                transformers=[
                    ('num', numeric_transformer, numeric_features),
                    ('cat', categorical_transformer, categorical_features)
                ],
                remainder='passthrough'
            )
        else:
            # Si pas de features numériques ou catégorielles, utiliser juste les binaires
            self.preprocessor = None
        
        # Préparer les données
        feature_cols = numeric_features + categorical_features + binary_features
        available_cols = [col for col in feature_cols if col in df.columns]
        
        if not available_cols:
            print("Aucune feature disponible pour l'entraînement")
            # Créer des features basiques à partir des descriptions
            df['name_length'] = df['product_name'].str.len()
            df['has_brand'] = df['brands'].notna().astype(int)
            available_cols = ['name_length', 'has_brand']
        
        print(f"Features utilisées: {available_cols}")
        
        if self.preprocessor:
            X_processed = self.preprocessor.fit_transform(df[available_cols])
        else:
            X_processed = df[available_cols].values
        
        # Gérer les valeurs NaN
        X_processed = np.nan_to_num(X_processed)
        
        self.feature_matrix = X_processed
        
        print(f"Feature matrix shape: {self.feature_matrix.shape}")
        return self.feature_matrix
    
    def fit(self, df):
        """Entraîner le modèle SVD"""
        print("Entraînement du modèle SVD...")
        
        X = self.prepare_features(df)
        
        # Ajuster le nombre de composants si nécessaire
        n_components = min(self.n_components, X.shape[1] - 1)
        if n_components < 2:
            n_components = min(2, X.shape[1])
        
        print(f"Utilisation de {n_components} composants SVD")
        
        self.svd = TruncatedSVD(n_components=n_components, random_state=42)
        self.reduced_features = self.svd.fit_transform(X)
        
        # Calculer la similarité cosinus
        self.similarity_matrix = self.cosine_similarity(self.reduced_features)
        
        print(f"✅ Modèle SVD entraîné")
        print(f"   - Produits: {len(self.product_ids)}")
        print(f"   - Variance expliquée: {self.svd.explained_variance_ratio_.sum():.2%}")
        
        return self
    
    def cosine_similarity(self, X):
        """Calculer la similarité cosinus"""
        norms = np.linalg.norm(X, axis=1, keepdims=True)
        # Éviter la division par zéro
        norms = np.where(norms == 0, 1, norms)
        X_normalized = X / norms
        similarity = X_normalized @ X_normalized.T
        
        # Remplacer les valeurs NaN par 0
        similarity = np.nan_to_num(similarity)
        
        return similarity
    
    def recommend(self, product_id, n_recommendations=5):
        """Recommander des produits similaires à un produit donné"""
        if self.product_ids is None or product_id not in self.product_ids:
            print(f"Produit ID {product_id} non trouvé")
            return []
        
        idx = self.product_ids.index(product_id)
        similarities = self.similarity_matrix[idx]
        
        # Exclure le produit lui-même
        similarities[idx] = -1
        
        # Obtenir les indices des produits les plus similaires
        top_indices = np.argsort(similarities)[::-1][:n_recommendations]
        
        recommendations = []
        for i in top_indices:
            if similarities[i] > 0:  # Seulement si similarité positive
                product_info = {
                    'product_id': self.product_ids[i],
                    'similarity': float(similarities[i]),
                    'name': self.df_features.iloc[i].get('product_name', 'Unknown'),
                    'type': self.df_features.iloc[i].get('product_type', 'Unknown')
                }
                recommendations.append(product_info)
        
        return recommendations
    
    def recommend_by_features(self, user_features, n_recommendations=5):
        """Recommander basé sur les features utilisateur"""
        if self.svd is None or self.preprocessor is None:
            print("Modèle non entraîné")
            return []
        
        try:
            # Transformer les features utilisateur
            user_df = pd.DataFrame([user_features])
            
            # Préparer les mêmes features que pendant l'entraînement
            feature_cols = []
            if hasattr(self.preprocessor, 'transformers'):
                for name, trans, cols in self.preprocessor.transformers:
                    if name in ['num', 'cat']:
                        feature_cols.extend(cols)
            
            # Ajouter les features binaires
            binary_features = [col for col in user_features.keys() if col.startswith('contains_') or col.startswith('targets_')]
            feature_cols.extend(binary_features)
            
            # Garder seulement les colonnes disponibles
            available_cols = [col for col in feature_cols if col in user_df.columns]
            
            if not available_cols:
                print("Aucune feature correspondante trouvée")
                return []
            
            # Transformer les données
            user_processed = self.preprocessor.transform(user_df[available_cols])
            user_reduced = self.svd.transform(user_processed)
            
            # Trouver les produits similaires
            similarities = self.reduced_features @ user_reduced.T
            similarities = similarities.flatten()
            
            # Trier par similarité
            top_indices = np.argsort(similarities)[::-1][:n_recommendations]
            
            recommendations = []
            for idx in top_indices:
                if similarities[idx] > 0:
                    product_info = self.df_features.iloc[idx].to_dict()
                    product_info['similarity_score'] = float(similarities[idx])
                    recommendations.append(product_info)
            
            return recommendations
            
        except Exception as e:
            print(f"Erreur dans recommend_by_features: {e}")
            return []
    
    def recommend_by_profile(self, skin_type, concerns=None, product_type=None, n_recommendations=5):
        """Recommander basé sur un profil utilisateur simple"""
        # Créer le profil utilisateur
        user_profile = self.create_user_profile(skin_type, concerns, product_type)
        
        # Obtenir les recommandations
        return self.recommend_by_features(user_profile, n_recommendations)
    
    def create_user_profile(self, skin_type, concerns=None, product_type=None):
        """Créer un profil utilisateur pour les recommandations"""
        profile = {}
        
        # Type de peau
        if skin_type:
            profile['skin_type'] = skin_type.lower()
        
        # Type de produit préféré
        if product_type:
            profile['product_type'] = product_type.lower()
        
        # Ingrédients souhaités basés sur les préoccupations
        if concerns:
            concerns = [c.lower() for c in concerns]
            
            # Mapping préoccupations -> ingrédients
            concern_to_ingredient = {
                'acne': ['salicylic_acid', 'niacinamide'],
                'aging': ['retinol', 'peptides', 'vitamin_c'],
                'dryness': ['hyaluronic_acid', 'ceramides'],
                'oiliness': ['niacinamide', 'salicylic_acid'],
                'redness': ['niacinamide', 'ceramides'],
                'dark spots': ['vitamin_c', 'niacinamide']
            }
            
            # Ajouter les indicateurs d'ingrédients
            for concern, ingredients in concern_to_ingredient.items():
                if concern in concerns:
                    for ingredient in ingredients:
                        profile[f'contains_{ingredient}'] = 1
        
        # Remplir les colonnes manquantes avec 0
        all_binary_cols = [col for col in self.df_features.columns if col.startswith('contains_') or col.startswith('targets_')]
        for col in all_binary_cols:
            if col not in profile:
                profile[col] = 0
        
        return profile
    
    def save(self, path='svd_recommender.pkl'):
        """Sauvegarder le modèle"""
        save_data = {
            'svd': self.svd,
            'preprocessor': self.preprocessor,
            'product_ids': self.product_ids,
            'reduced_features': self.reduced_features,
            'similarity_matrix': self.similarity_matrix,
            'df_features': self.df_features,
            'n_components': self.n_components
        }
        joblib.dump(save_data, path)
        print(f"✅ Modèle sauvegardé: {path}")
    
    def load(self, path='svd_recommender.pkl'):
        """Charger le modèle"""
        print(f"Chargement du modèle: {path}")
        data = joblib.load(path)
        self.svd = data['svd']
        self.preprocessor = data['preprocessor']
        self.product_ids = data['product_ids']
        self.reduced_features = data['reduced_features']
        self.similarity_matrix = data['similarity_matrix']
        self.df_features = data['df_features']
        self.n_components = data.get('n_components', 20)
        print(f"✅ Modèle chargé: {len(self.product_ids)} produits")
        return self

def train_svd_model():
    """Fonction pour entraîner le modèle SVD"""
    print("=" * 60)
    print("ENTRAÎNEMENT DU MODÈLE SVD")
    print("=" * 60)
    
    # Charger les données
    print("Chargement des données...")
    try:
        df = pd.read_csv('products_processed.csv')
        print(f"✅ Données chargées: {len(df)} produits")
    except FileNotFoundError:
        print("❌ Fichier products_processed.csv non trouvé")
        print("Exécutez d'abord: python preprocess.py")
        return None
    
    # Vérifier les colonnes
    print(f"Colonnes disponibles: {list(df.columns)}")
    
    # Initialiser et entraîner le modèle
    recommender = SVDRecommender(n_components=10)
    recommender.fit(df)
    
    # Sauvegarder le modèle
    recommender.save('svd_recommender.pkl')
    
    # Tester le modèle
    print("\n" + "=" * 60)
    print("TEST DU MODÈLE")
    print("=" * 60)
    
    # Test 1: Recommandations pour un profil
    print("\nTest 1: Recommandations pour peau grasse avec acné")
    recommendations = recommender.recommend_by_profile(
        skin_type='oily',
        concerns=['acne', 'oiliness'],
        product_type='cleanser',
        n_recommendations=3
    )
    
    for i, rec in enumerate(recommendations, 1):
        print(f"{i}. {rec.get('product_name', 'Unknown')} "
              f"(Score: {rec.get('similarity_score', 0):.3f})")
    
    # Test 2: Produits similaires
    print("\nTest 2: Produits similaires au premier produit")
    if len(df) > 0:
        similar = recommender.recommend(0, n_recommendations=3)
        for i, sim in enumerate(similar, 1):
            print(f"{i}. {sim['name']} (Similarité: {sim['similarity']:.3f})")
    
    return recommender

if __name__ == "__main__":
    train_svd_model()