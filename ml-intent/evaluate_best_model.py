# ml-intent/evaluate_best_model.py
import json
import joblib
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
import pandas as pd

def evaluate_best_model():
    print("=" * 60)
    print("ÉVALUATION DU MODÈLE AVEC PARAMÈTRES OPTIMAUX")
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
    
    print(f"📊 Dataset : {len(texts)} exemples")
    
    # 2. Split train/test
    X_train, X_test, y_train, y_test = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )
    
    print(f"📈 Split : Train={len(X_train)}, Test={len(X_test)}")
    
    # 3. Vectorizer avec mêmes paramètres
    from sklearn.feature_extraction.text import TfidfVectorizer
    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        min_df=1,
        max_df=0.8,
        max_features=2000,
        stop_words=['le', 'la', 'les', 'un', 'une', 'des'],
        sublinear_tf=True
    )
    
    X_train_vec = vectorizer.fit_transform(X_train)
    X_test_vec = vectorizer.transform(X_test)
    
    # 4. Modèle avec paramètres OPTIMAUX
    from sklearn.svm import LinearSVC
    model = LinearSVC(
        C=0.1,
        class_weight='balanced',
        loss='squared_hinge',
        max_iter=5000,
        random_state=42,
        tol=1e-4
    )
    
    print("\n🔧 Entraînement...")
    model.fit(X_train_vec, y_train)
    
    # 5. Prédictions
    y_pred = model.predict(X_test_vec)
    
    # 6. Métriques
    accuracy = accuracy_score(y_test, y_pred)
    
    print("\n" + "=" * 60)
    print("📊 RÉSULTATS FINAUX")
    print("=" * 60)
    
    print(f"\n✅ ACCURACY SUR TEST SET : {accuracy:.4f} ({accuracy*100:.2f}%)")
    print(f"   Score GridSearch promis : 0.8319")
    print(f"   Différence : {accuracy - 0.8319:+.4f}")
    
    # Rapport détaillé
    print("\n📋 RAPPORT DE CLASSIFICATION :")
    print(classification_report(y_test, y_pred, zero_division=0))
    
    # Matrice de confusion
    print("\n🎭 MATRICE DE CONFUSION :")
    unique_labels = sorted(set(labels))
    cm = confusion_matrix(y_test, y_pred, labels=unique_labels)
    
    cm_df = pd.DataFrame(cm,
                        index=[f"Vrai {l}" for l in unique_labels],
                        columns=[f"Prédit {l}" for l in unique_labels])
    
    print(cm_df)
    
    # 7. Analyse des décisions
    print("\n📈 DISTRIBUTION DES SCORES DE DÉCISION :")
    decision_scores = model.decision_function(X_test_vec)
    
    for i, label in enumerate(unique_labels):
        label_scores = decision_scores[y_test == label, i]
        if len(label_scores) > 0:
            print(f"\n{label}:")
            print(f"   Moyenne: {np.mean(label_scores):.3f}")
            print(f"   Écart-type: {np.std(label_scores):.3f}")
            print(f"   Min-Max: {np.min(label_scores):.3f} - {np.max(label_scores):.3f}")
    
    return accuracy

if __name__ == "__main__":
    accuracy = evaluate_best_model()
    print(f"\n🎯 Accuracy finale obtenue : {accuracy*100:.2f}%")