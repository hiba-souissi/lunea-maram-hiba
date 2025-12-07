# ml-intent/train_intent.py
import json
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
import joblib
import numpy as np

print("=" * 60)
print("ENTRAÎNEMENT AVEC PARAMÈTRES OPTIMAUX POUR 83%+")
print("=" * 60)

with open("dataset_intents.json", "r", encoding="utf-8") as f:
    data = json.load(f)

texts = []
labels = []

for intent in data["intents"]:
    for example in intent["examples"]:
        texts.append(example)
        labels.append(intent["label"])

print(f"📊 Dataset: {len(texts)} exemples")
print(f"🎯 Intentions: {set(labels)}")

# ⚡ TF-IDF OPTIMISÉ - CHANGEMENTS CRITIQUES
vectorizer = TfidfVectorizer(
    ngram_range=(1, 3),           # ← CHANGÉ: 3-grammes pour "peau très sèche"
    min_df=2,                     # ← CHANGÉ: Ignorer mots trop rares
    max_df=0.7,                   # ← CHANGÉ: Ignorer mots trop communs
    max_features=2500,            # ← CHANGÉ: Plus de features
    stop_words=[                  # ← AMÉLIORÉ: Plus de stop words français
        'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'et',
        'à', 'au', 'aux', 'avec', 'dans', 'pour', 'sur', 'est', 'a',
        'ce', 'cette', 'ces', 'son', 'sa', 'ses', 'mon', 'ma', 'mes',
        'je', 'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles',
        'qui', 'que', 'quoi', 'dont', 'où', 'comment', 'quel', 'quelle'
    ],
    sublinear_tf=True,
    use_idf=True,
    smooth_idf=True
)

X = vectorizer.fit_transform(texts)
print(f"📈 Features générées: {X.shape}")

# ⚡ LINEAR SVC AVEC PARAMÈTRES OPTIMAUX - CHANGEMENTS CRITIQUES
model = LinearSVC(
    C=0.1,                       # ← OPTIMAL: Régularisation forte
    class_weight='balanced',     # ← CRITIQUE: Compense les classes
    loss='squared_hinge',        # ← OPTIMAL: Plus stable
    max_iter=5000,               # ← AUGMENTÉ: Pour convergence
    random_state=42,
    tol=1e-5,                    # ← AMÉLIORÉ: Précision augmentée
    intercept_scaling=2.0,       # ← NOUVEAU: Aide pour classes déséquilibrées
    verbose=0
)

print("\n🔧 Entraînement en cours...")
model.fit(X, labels)

# Validation croisée rapide pour vérifier
from sklearn.model_selection import cross_val_score
cv_scores = cross_val_score(model, X, labels, cv=5, scoring='accuracy')
print(f"\n✅ Validation croisée (5-fold): {np.mean(cv_scores):.4f} ({np.mean(cv_scores)*100:.2f}%)")

# Sauvegarde
joblib.dump(model, "intent_model.pkl")
joblib.dump(vectorizer, "vectorizer.pkl")

print("💾 Modèle et vectorizer sauvegardés!")
print(f"🎯 Accuracy estimée: {np.mean(cv_scores)*100:.2f}%")