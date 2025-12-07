import json
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
import joblib

with open("dataset_intents.json", "r", encoding="utf-8") as f:
    data = json.load(f)

texts = []
labels = []

for intent in data["intents"]:
    for example in intent["examples"]:
        texts.append(example)
        labels.append(intent["label"])

vectorizer = TfidfVectorizer()
X = vectorizer.fit_transform(texts)

model = LinearSVC()
model.fit(X, labels)

joblib.dump(model, "intent_model.pkl")
joblib.dump(vectorizer, "vectorizer.pkl")

print("✔ Modèle d'intentions entraîné et sauvegardé !")
