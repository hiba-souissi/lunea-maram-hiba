import os
from dotenv import load_dotenv

# Charger les variables d'environnement
load_dotenv('../backend/.env')

class GeminiConfigFixed:
    """Configuration CORRIGÉE pour l'API Gemini"""
    
    # Clé API - À REMPLACER AVEC LA VÔTRE
    API_KEY = os.getenv('GEMINI_API_KEY', 'AIzaSyBKl8ivIh8ujt_IOnMDMecB4tZV6k6H0hk')
    
    # URL de l'API
    BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"
    
    # MODÈLE CORRIGÉ - Utilisez l'un de ceux-ci
    MODEL = "gemini-1.5-pro-latest"  # Nouveau modèle
    # MODEL = "gemini-1.5-flash-latest"  # Alternative rapide
    # MODEL = "gemini-1.0-pro"  # Ancien mais stable
    
    # Paramètres de génération
    GENERATION_CONFIG = {
        "temperature": 0.7,
        "top_p": 0.8,
        "top_k": 40,
        "max_output_tokens": 1024,
    }
    
    # Instructions système pour Lunéa
    SYSTEM_INSTRUCTION = """Tu es Lunéa, une experte en cosmétiques et soins de la peau française.
    
TON RÔLE:
1. Expert cosmétique spécialisé marché français
2. Conseiller beauté personnalisé
3. Éducateur en ingrédients cosmétiques

TON STYLE:
- Français professionnel mais amical
- Utilise des emojis féminins (🌸, 💖, ✨, 💄, 🎀)
- Explications claires et accessibles
- Recommandations spécifiques et personnalisées

TON EXPERTISE:
• Types de peau: grasse, sèche, mixte, sensible, normale
• Problèmes: acné, rides, taches, rougeurs, pores dilatés
• Ingrédients: acide hyaluronique, rétinol, vitamine C, etc.
• Marques: françaises et internationales

RÈGLES:
1. Réponds TOUJOURS en français
2. Sois précis dans tes recommandations
3. Explique POURQUOI un produit convient
4. Pose des questions pour affiner tes conseils
5. Reste positif et encourageant"""
    
    @classmethod
    def get_api_url(cls):
        """Obtenir l'URL complète de l'API"""
        return f"{cls.BASE_URL}/{cls.MODEL}:generateContent?key={cls.API_KEY}"
    
    @classmethod
    def validate_key(cls):
        """Valider que la clé API est configurée"""
        if not cls.API_KEY or cls.API_KEY.startswith('AIzaSyBxE...'):
            print("=" * 60)
            print("⚠️  CONFIGURATION GEMINI REQUISE")
            print("=" * 60)
            print("ÉTAPES:")
            print("1. https://makersuite.google.com/app/apikey → Créer clé")
            print("2. https://console.cloud.google.com/ → Activer 'Generative Language API'")
            print("3. Ajouter la clé dans backend/.env comme GEMINI_API_KEY=votre_clé")
            print("=" * 60)
            return False
        return True
    
    @classmethod
    def create_prompt(cls, user_message, context=None):
        """Créer un prompt optimisé pour Gemini"""
        base_prompt = f"""{cls.SYSTEM_INSTRUCTION}

CONVERSATION ACTUELLE:
Utilisateur: {user_message}

CONTEXTE: {context if context else "Première interaction"}

RÉPONSE DE LUNÉA:"""
        
        return base_prompt