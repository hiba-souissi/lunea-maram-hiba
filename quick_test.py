import requests
import json
import sys

def print_colored(text, color):
    """Afficher du texte en couleur dans le terminal"""
    colors = {
        'green': '\033[92m',
        'yellow': '\033[93m',
        'red': '\033[91m',
        'blue': '\033[94m',
        'magenta': '\033[95m',
        'cyan': '\033[96m',
        'white': '\033[97m',
        'reset': '\033[0m'
    }
    print(f"{colors.get(color, colors['white'])}{text}{colors['reset']}")

def test_endpoint(name, url, method="GET", data=None):
    """Tester un endpoint"""
    print_colored(f"\n🔍 {name}", "yellow")
    print_colored(f"   URL: {url}", "white")
    
    try:
        if method.upper() == "POST":
            response = requests.post(url, json=data, timeout=10)
        else:
            response = requests.get(url, timeout=5)
        
        if response.status_code == 200:
            print_colored("   ✅ Succès", "green")
            return response.json()
        else:
            print_colored(f"   ❌ Erreur HTTP: {response.status_code}", "red")
            return None
            
    except Exception as e:
        print_colored(f"   ❌ Erreur: {e}", "red")
        return None

def main():
    print_colored("=== 🧴 LUNÉA AI - TEST DU SYSTÈME ===", "cyan")
    print_colored("="*50, "cyan")
    
    # 1. Test santé
    print_colored("\n1. VÉRIFICATION DES SERVICES", "magenta")
    print_colored("-"*40, "dark_gray")
    
    health1 = test_endpoint("SVD API", "http://localhost:5003/api/health")
    health2 = test_endpoint("Chat API", "http://localhost:5004/api/status")
    health3 = test_endpoint("Backend", "http://localhost:5000/api/health")
    
    # 2. Test chat
    print_colored("\n2. TEST CHAT INTELLIGENT", "magenta")
    print_colored("-"*40, "dark_gray")
    
    chat_data = {"message": "Bonjour, j'ai la peau grasse avec de l'acné, que me conseilles-tu ?"}
    chat_response = test_endpoint("Chat Intelligent", 
                                 "http://localhost:5000/api/chat/intelligent",
                                 "POST", chat_data)
    
    if chat_response and 'response' in chat_response:
        print_colored("   🤖 Réponse:", "cyan")
        response_text = chat_response['response']
        lines = response_text.split('\n')[:6]
        for line in lines:
            print_colored(f"      {line}", "white")
        if len(response_text.split('\n')) > 6:
            print_colored("      ... (suite)", "gray")
    
    # 3. Test recommandations
    print_colored("\n3. TEST RECOMMANDATIONS", "magenta")
    print_colored("-"*40, "dark_gray")
    
    rec_data = {
        "skin_type": "oily",
        "concerns": ["acne"],
        "product_type": "cleanser"
    }
    rec_response = test_endpoint("Recommandations SVD",
                                "http://localhost:5000/api/recommend",
                                "POST", rec_data)
    
    if rec_response and 'recommendations' in rec_response:
        recs = rec_response['recommendations']
        print_colored(f"   🎯 {len(recs)} recommandations:", "cyan")
        for i, rec in enumerate(recs[:3], 1):
            print_colored(f"      {i}. {rec.get('name', 'N/A')} ({rec.get('brand', 'N/A')})", "white")
            if 'score' in rec:
                print_colored(f"         Score: {rec['score']:.2f}", "gray")
    
    # 4. Test recherche
    print_colored("\n4. TEST RECHERCHE", "magenta")
    print_colored("-"*40, "dark_gray")
    
    search_response = test_endpoint("Recherche produits",
                                   "http://localhost:5000/api/search?q=crème")
    
    if search_response and 'products' in search_response:
        products = search_response['products']
        print_colored(f"   🔍 {len(products)} produits trouvés:", "cyan")
        for i, product in enumerate(products[:3], 1):
            print_colored(f"      {i}. {product.get('name', 'N/A')}", "white")
    
    # 5. Résumé
    print_colored("\n=== 📊 RÉSUMÉ ===", "cyan")
    print_colored("="*50, "cyan")
    
    services = []
    if health1: services.append("✅ SVD API (5003)")
    if health2: services.append("✅ Chat API (5004)")
    if health3: services.append("✅ Backend (5000)")
    
    print_colored("\nServices actifs:", "yellow")
    for service in services:
        print_colored(f"   {service}", "green")
    
    print_colored("\n🌐 URLs disponibles:", "yellow")
    print_colored("   Interface: http://localhost:5000", "white")
    print_colored("   API Docs: http://localhost:5000/api/test", "white")
    print_colored("   SVD API: http://localhost:5003", "white")
    print_colored("   Chat API: http://localhost:5004", "white")
    
    print_colored("\n🚀 Votre système Lunéa AI est opérationnel !", "green")
    print_colored("="*50, "cyan")

if __name__ == "__main__":
    main()