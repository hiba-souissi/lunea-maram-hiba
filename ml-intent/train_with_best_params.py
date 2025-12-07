# ml-intent/train_with_best_params.py
import json
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
import joblib
import numpy as np

print("=" * 60)
print("ENTRAÎNEMENT AVEC MEILLEURS PARAMÈTRES")
print("=" * 60)

# 1. Charger les données
with open("dataset_intents.json", "r", encoding="utf-8") as f:
    data = json.load(f)

texts = []
labels = []

for intent in data["intents"]:
    for example in intent["examples"]:
        texts.append(example)
        labels.append(intent["label"])

print(f"📊 Données chargées : {len(texts)} exemples")
print(f"🎯 Intentions uniques : {set(labels)}")

# 2. TF-IDF optimisé
vectorizer = TfidfVectorizer(
    ngram_range=(1, 2),  # Bigrammes
    min_df=1,           # Mot doit apparaître au moins 1 fois
    max_df=0.8,         # Ignorer les mots trop fréquents (>80%)
    max_features=2000,  # Limiter la dimension
    stop_words=[
        'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'et',
        'à', 'au', 'aux', 'avec', 'dans', 'pour', 'sur', 'est', 'a',
        'ce', 'cette', 'ces', 'son', 'sa', 'ses', 'mon', 'ma', 'mes'
    ],
    sublinear_tf=True   # Utiliser 1+log(tf) au lieu de tf
)

X = vectorizer.fit_transform(texts)
print(f"📈 Dimension des features : {X.shape}")

# 3. MODÈLE AVEC LES PARAMÈTRES OPTIMISÉS
print("\n" + "=" * 60)
print("PARAMÈTRES OPTIMAUX TROUVÉS PAR GRIDSEARCH :")
print("=" * 60)
print("• C: 0.1              ← Régularisation FORTE (évite le surapprentissage)")
print("• class_weight: balanced ← Compense les classes déséquilibrées")
print("• loss: squared_hinge ← Fonction de perte plus stable")
print("• max_iter: 1000      ← Suffisamment d'itérations")
print("=" * 60)

# CRITIQUE : Résoudre le problème de convergence
model = LinearSVC(
    C=0.1,                     # ← RÉGULARISATION FORTE
    class_weight='balanced',   # ← COMPENSATION DES CLASSES
    loss='squared_hinge',      # ← FONCTION DE PERTE STABLE
    max_iter=5000,             # ← AUGMENTÉ POUR ÉVITER LE WARNING
    random_state=42,
    verbose=1,                 # ← POUR VOIR LA PROGRESSION
    tol=1e-4                   # ← TOLÉRANCE POUR LA CONVERGENCE
)

print("\n🔧 Entraînement du modèle avec paramètres optimisés...")
model.fit(X, labels)
print("✅ Modèle entraîné avec succès !")

# 4. Évaluation rapide
print("\n" + "=" * 60)
print("ÉVALUATION DU MODÈLE")
print("=" * 60)

# Validation croisée pour estimer la performance réelle
from sklearn.model_selection import cross_val_score

cv_scores = cross_val_score(
    model, X, labels,
    cv=5,              # 5-fold cross-validation
    scoring='accuracy',
    n_jobs=-1          # Utiliser tous les CPUs
)

print(f"\n🎯 Scores de validation croisée :")
for i, score in enumerate(cv_scores, 1):
    print(f"   Fold {i}: {score:.4f}")

print(f"\n📊 Performance estimée :")
print(f"   • Moyenne : {np.mean(cv_scores):.4f} ({np.mean(cv_scores)*100:.2f}%)")
print(f"   • Écart-type : {np.std(cv_scores):.4f}")
print(f"   • Min-Max : {np.min(cv_scores):.4f} - {np.max(cv_scores):.4f}")

# 5. Sauvegarde
joblib.dump(model, "intent_model_best.pkl")
joblib.dump(vectorizer, "vectorizer_best.pkl")

print(f"\n💾 Modèle sauvegardé : intent_model_best.pkl")
print(f"💾 Vectorizer sauvegardé : vectorizer_best.pkl")

# 6. Test avec quelques exemples
print("\n" + "=" * 60)
print("TEST AVEC EXEMPLES")
print("=" * 60)

test_examples = [
    "bonjour j'ai la peau sèche",
    "salut j'ai des boutons",
    "merci au revoir",
    "je veux un nettoyant pour le visage",
    "bye",
    "acné sur le front"
]

for example in test_examples:
    X_test = vectorizer.transform([example])
    prediction = model.predict(X_test)[0]
    confidence = model.decision_function(X_test).max()
    
    print(f"\n📝: '{example}'")
    print(f"   🎯 Prédiction: {prediction}")
    print(f"   📊 Confiance: {confidence:.4f}")