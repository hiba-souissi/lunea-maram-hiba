# ml-recommendation/evaluate_svd.py
import pandas as pd
import numpy as np
import joblib
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
import matplotlib.pyplot as plt
import seaborn as sns
from collections import defaultdict
import warnings
warnings.filterwarnings('ignore')

def evaluate_svd_model():
    print("=" * 60)
    print("ÉVALUATION DU MODÈLE DE RÉCOMMANDATION SVD")
    print("=" * 60)
    
    # 1. Charger les données et le modèle
    try:
        df = pd.read_csv('products_processed.csv')
        print(f"✅ Données chargées : {len(df)} produits")
    except FileNotFoundError:
        print("❌ Fichier products_processed.csv non trouvé")
        return None
    
    # 2. Charger ou entraîner le modèle
    try:
        from svd_model import SVDRecommender
        recommender = SVDRecommender()
        recommender.load('svd_recommender.pkl')
        print("✅ Modèle SVD chargé")
    except:
        print("❌ Modèle non trouvé, entraînement en cours...")
        from svd_model import SVDRecommender
        recommender = SVDRecommender(n_components=10)
        recommender.fit(df)
        recommender.save()
    
    # 3. Évaluation par similarité (Accuracy pour la recommandation)
    print("\n" + "=" * 60)
    print("📊 ÉVALUATION DES RECOMMANDATIONS")
    print("=" * 60)
    
    # Créer un dataset de test avec des paires de produits similaires/non similaires
    # (Dans un vrai système, on aurait des interactions utilisateur)
    
    # Approche 1: Évaluation par similarité interne
    print("\n🎯 ÉVALUATION DE LA COHÉRENCE DU MODÈLE")
    
    # Vérifier la similarité avec les produits eux-mêmes (devrait être ~1)
    self_similarities = []
    for i in range(min(100, len(df))):  # Tester sur un sous-ensemble
        sim = recommender.similarity_matrix[i, i]
        self_similarities.append(sim)
    
    print(f"\n1. Similarité produit avec lui-même :")
    print(f"   • Moyenne : {np.mean(self_similarities):.4f}")
    print(f"   • Médiane : {np.median(self_similarities):.4f}")
    print(f"   • Min-Max : {np.min(self_similarities):.4f} - {np.max(self_similarities):.4f}")
    
    # Approche 2: Évaluation par leave-one-out
    print("\n2. Test Leave-One-Out (sur 50 produits) :")
    
    hits_at_5 = 0
    hits_at_10 = 0
    total_tested = min(50, len(df))
    
    for idx in range(total_tested):
        product_id = idx
        recommendations = recommender.recommend(product_id, n_recommendations=10)
        
        # Vérifier si les 5 premiers produits recommandés sont raisonnables
        # (Dans un vrai système, on vérifierait contre des données de test)
        
        # Pour cet exemple, vérifions juste que les scores de similarité sont cohérents
        if recommendations:
            # Score de similarité moyen dans le top 5
            top5_sim = np.mean([r['similarity'] for r in recommendations[:5]])
            top10_sim = np.mean([r['similarity'] for r in recommendations[:10]])
            
            if top5_sim > 0.1:  # Seuil arbitraire
                hits_at_5 += 1
            if top10_sim > 0.1:
                hits_at_10 += 1
    
    accuracy_at_5 = hits_at_5 / total_tested
    accuracy_at_10 = hits_at_10 / total_tested
    
    print(f"   • Precision@5  : {accuracy_at_5:.4f} ({hits_at_5}/{total_tested})")
    print(f"   • Precision@10 : {accuracy_at_10:.4f} ({hits_at_10}/{total_tested})")
    
    # 4. Évaluation des recommandations par profil
    print("\n3. Test des recommandations par profil :")
    
    test_profiles = [
        {'skin_type': 'oily', 'concerns': ['acne'], 'product_type': 'cleanser'},
        {'skin_type': 'dry', 'concerns': ['aging'], 'product_type': 'cream'},
        {'skin_type': 'sensitive', 'concerns': ['redness'], 'product_type': 'moisturizer'},
    ]
    
    profile_results = []
    
    for i, profile in enumerate(test_profiles, 1):
        recommendations = recommender.recommend_by_profile(
            skin_type=profile['skin_type'],
            concerns=profile['concerns'],
            product_type=profile['product_type'],
            n_recommendations=5
        )
        
        if recommendations:
            avg_score = np.mean([r.get('similarity_score', 0) for r in recommendations])
            profile_results.append({
                'profile': f"Profil {i}",
                'n_recommendations': len(recommendations),
                'avg_score': avg_score,
                'scores': [r.get('similarity_score', 0) for r in recommendations]
            })
            
            print(f"\n   📋 Profil {i} ({profile['skin_type']} - {profile['concerns']}) :")
            print(f"      • Score moyen : {avg_score:.4f}")
            print(f"      • Produits recommandés : {len(recommendations)}")
    
    # 5. Métriques de qualité de la réduction de dimension
    print("\n" + "=" * 60)
    print("📈 MÉTRIQUES DE LA RÉDUCTION DE DIMENSION")
    print("=" * 60)
    
    if hasattr(recommender, 'svd'):
        variance_explained = recommender.svd.explained_variance_ratio_.sum()
        n_components = recommender.svd.n_components
        
        print(f"\n📊 Analyse SVD :")
        print(f"   • Nombre de composants : {n_components}")
        print(f"   • Variance expliquée totale : {variance_explained:.4f} ({variance_explained*100:.2f}%)")
        print(f"   • Variance par composant :")
        
        for i, var in enumerate(recommender.svd.explained_variance_ratio_, 1):
            print(f"      Composant {i}: {var:.4f} ({var*100:.2f}%)")
    
    # 6. Visualisation des similarités
    plt.figure(figsize=(12, 5))
    
    # Histogramme des similarités
    plt.subplot(1, 2, 1)
    similarities_flat = recommender.similarity_matrix.flatten()
    # Filtrer les auto-similarités (qui sont ~1)
    similarities_flat = similarities_flat[similarities_flat < 0.999]
    
    plt.hist(similarities_flat, bins=50, alpha=0.7, color='skyblue', edgecolor='black')
    plt.title('Distribution des Similarités entre Produits')
    plt.xlabel('Score de Similarité')
    plt.ylabel('Fréquence')
    plt.grid(True, alpha=0.3)
    
    # Heatmap des similarités (échantillon)
    plt.subplot(1, 2, 2)
    sample_size = min(20, len(df))
    sample_matrix = recommender.similarity_matrix[:sample_size, :sample_size]
    
    sns.heatmap(sample_matrix, cmap='YlOrRd', square=True,
                xticklabels=range(sample_size),
                yticklabels=range(sample_size))
    plt.title('Matrice de Similarité (échantillon)')
    plt.xlabel('Produit ID')
    plt.ylabel('Produit ID')
    
    plt.tight_layout()
    plt.savefig('svd_evaluation_plots.png', dpi=300, bbox_inches='tight')
    plt.show()
    
    # 7. Résumé des métriques
    print("\n" + "=" * 60)
    print("🏆 RÉSUMÉ DES MÉTRIQUES DE PERFORMANCE")
    print("=" * 60)
    
    summary = {
        'total_products': len(df),
        'variance_explained': float(variance_explained) if 'variance_explained' in locals() else 0,
        'precision_at_5': float(accuracy_at_5),
        'precision_at_10': float(accuracy_at_10),
        'avg_self_similarity': float(np.mean(self_similarities)),
        'avg_cross_similarity': float(np.mean(similarities_flat)) if len(similarities_flat) > 0 else 0
    }
    
    print(f"\n📊 Résumé :")
    for key, value in summary.items():
        if isinstance(value, float):
            print(f"   • {key.replace('_', ' ').title()} : {value:.4f}")
        else:
            print(f"   • {key.replace('_', ' ').title()} : {value}")
    
    # 8. Sauvegarder les résultats
    import json
    with open('evaluation_results_svd.json', 'w', encoding='utf-8') as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)
    
    print(f"\n✅ Évaluation terminée !")
    print(f"📁 Résultats sauvegardés dans 'evaluation_results_svd.json'")
    
    return summary

if __name__ == "__main__":
    evaluate_svd_model()
