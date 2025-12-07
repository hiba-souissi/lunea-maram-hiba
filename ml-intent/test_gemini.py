#!/usr/bin/env python3
"""
Script de test CORRIGÉ pour l'API Gemini
"""

import requests
import json

# VOTRE CLÉ API ICI
API_KEY = "AIzaSyBKl8ivIh8ujt_IOnMDMecB4tZV6k6H0hk"

def list_available_models():
    """Lister les modèles disponibles"""
    url = f"https://generativelanguage.googleapis.com/v1beta/models?key={API_KEY}"
    
    try:
        print("🔍 Liste des modèles disponibles...")
        response = requests.get(url, timeout=10)
        
        if response.status_code == 200:
            models = response.json()
            print("✅ Modèles disponibles:")
            for model in models.get('models', []):
                print(f"  • {model['name']} - {model.get('description', '')}")
            return models
        else:
            print(f"❌ Erreur HTTP {response.status_code}")
            print("Réponse:", response.text)
            
    except requests.exceptions.RequestException as e:
        print(f"❌ Erreur de connexion: {e}")
    
    return None

def test_gemini_api():
    """Tester la connexion à l'API Gemini avec le bon modèle"""
    
    if not API_KEY or API_KEY.startswith('AIzaSyBxE...'):
        print("❌ ERREUR: Clé API non configurée")
        print("Suivez les instructions pour obtenir une clé")
        return False
    
    # Utiliser le nouveau modèle - ESSAYEZ CES OPTIONS
    model_options = [
        "gemini-1.5-pro-latest",      # Nouveau modèle recommandé
        "gemini-1.5-flash-latest",    # Version rapide
        "gemini-pro",                 # Ancien (peut fonctionner)
        "gemini-1.0-pro",             # Version spécifique
    ]
    
    for model_name in model_options:
        print(f"\n🔄 Essai avec le modèle: {model_name}")
        
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={API_KEY}"
        
        headers = {
            'Content-Type': 'application/json',
        }
        
        data = {
            "contents": [{
                "parts": [{
                    "text": "Bonjour, peux-tu me saluer en français?"
                }]
            }]
        }
        
        try:
            print(f"📡 Connexion à {model_name}...")
            response = requests.post(url, headers=headers, json=data, timeout=10)
            
            if response.status_code == 200:
                result = response.json()
                if 'candidates' in result and result['candidates']:
                    print(f"✅ SUCCÈS avec {model_name}!")
                    print("📝 Réponse:", result['candidates'][0]['content']['parts'][0]['text'])
                    return True, model_name
                else:
                    print(f"⚠️  Réponse inattendue de {model_name}")
            elif response.status_code == 404:
                print(f"❌ Modèle {model_name} non trouvé")
                continue  # Essayer le modèle suivant
            else:
                print(f"❌ Erreur HTTP {response.status_code} avec {model_name}")
                
        except requests.exceptions.RequestException as e:
            print(f"❌ Erreur de connexion avec {model_name}: {e}")
    
    return False, None

if __name__ == "__main__":
    print("=" * 60)
    print("🧪 TEST GEMINI API - VERSION CORRIGÉE")
    print("=" * 60)
    
    # Option 1: Voir les modèles disponibles
    list_available_models()
    
    # Option 2: Tester avec différents modèles
    success, working_model = test_gemini_api()
    
    if success:
        print(f"\n🎉 SUCCÈS! Modèle fonctionnel: {working_model}")
        print("=" * 60)
        print("📋 Configuration à utiliser dans votre code:")
        print(f'MODEL = "{working_model}"')
        print("=" * 60)
    else:
        print("\n🔧 Problèmes détectés:")
        print("1. Vérifiez votre clé API")
        print("2. Activez l'API Gemini dans Google Cloud Console")
        print("3. Visitez: https://console.cloud.google.com/marketplace/product/google/generativelanguage.googleapis.com")
        print("\n💡 Solution rapide:")
        print("- Utilisez 'gemini-1.5-pro-latest' ou 'gemini-1.5-flash-latest'")