# evaluate_all_models.py
import subprocess
import json
import sys

def evaluate_all():
    print("=" * 70)
    print("ÉVALUATION COMPLÈTE DES MODÈLES LUNÉA")
    print("=" * 70)
    
    print("\n🤖 1. ÉVALUATION DU MODÈLE DE CLASSIFICATION D'INTENTION")
    print("-" * 70)
    
    try:
        # Importer et exécuter l'évaluation du modèle d'intention
        from ml_intent.evaluate_intent import evaluate_intent_model
        accuracy_intent, model, vectorizer = evaluate_intent_model()
    except ImportError:
        print("⚠️  Exécution séparée du script d'intention...")
        result = subprocess.run([sys.executable, "ml-intent/evaluate_intent.py"], 
                              capture_output=True, text=True)
        print(result.stdout)
        if result.stderr:
            print("Erreurs:", result.stderr)
    
    print("\n\n🎯 2. ÉVALUATION DU MODÈLE DE RÉCOMMANDATION SVD")
    print("-" * 70)
    
    try:
        # Importer et exécuter l'évaluation du modèle SVD
        from ml_recommendation.evaluate_svd import evaluate_svd_model
        summary_svd = evaluate_svd_model()
    except ImportError:
        print("⚠️  Exécution séparée du script SVD...")
        result = subprocess.run([sys.executable, "ml-recommendation/evaluate_svd.py"], 
                              capture_output=True, text=True)
        print(result.stdout)
        if result.stderr:
            print("Erreurs:", result.stderr)
    
    print("\n" + "=" * 70)
    print("📋 RAPPORT FINAL D'ÉVALUATION")
    print("=" * 70)
    
    # Charger et afficher les résultats
    try:
        with open('ml-intent/evaluation_results_intent.json', 'r') as f:
            intent_results = json.load(f)
        
        print(f"\n🤖 MODÈLE D'INTENTION (LinearSVC) :")
        print(f"   • Accuracy : {intent_results['accuracy']*100:.2f}%")
        print(f"   • F1-Score : {intent_results['f1_weighted']:.4f}")
        print(f"   • Erreurs  : {intent_results['errors_count']}/{intent_results['test_size']}")
    except:
        print("\n🤖 Résultats du modèle d'intention non disponibles")
    
    try:
        with open('ml-recommendation/evaluation_results_svd.json', 'r') as f:
            svd_results = json.load(f)
        
        print(f"\n🎯 MODÈLE DE RÉCOMMANDATION (SVD) :")
        print(f"   • Variance expliquée : {svd_results['variance_explained']*100:.2f}%")
        print(f"   • Precision@5 : {svd_results['precision_at_5']:.4f}")
        print(f"   • Produits : {svd_results['total_products']}")
    except:
        print("\n🎯 Résultats du modèle SVD non disponibles")
    
    print("\n" + "=" * 70)
    print("✅ ÉVALUATION TERMINÉE")
    print("=" * 70)

if __name__ == "__main__":
    evaluate_all()