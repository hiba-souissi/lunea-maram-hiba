from flask import Flask, request, jsonify
from flask_cors import CORS
import pandas as pd
import joblib
from svd_model import SVDRecommender
import traceback

app = Flask(__name__)
CORS(app)

# Charger les données et le modèle
print("Chargement des données et du modèle...")
try:
    df = pd.read_csv('products_processed.csv')
    print(f"✅ Données chargées: {len(df)} produits")
    
    recommender = SVDRecommender()
    recommender.load('svd_recommender.pkl')
    print("✅ Modèle SVD chargé")
    
except Exception as e:
    print(f"❌ Erreur de chargement: {e}")
    df = None
    recommender = None

@app.route('/api/recommend', methods=['POST'])
def recommend():
    try:
        if df is None or recommender is None:
            return jsonify({
                'success': False,
                'error': 'Modèle non chargé',
                'recommendations': []
            }), 500
        
        data = request.json
        print(f"Données reçues: {data}")
        
        # Extraire les données du profil utilisateur
        skin_type = data.get('skin_type', 'normal')
        concerns = data.get('concerns', [])
        product_type = data.get('product_type')
        
        # Validation des types de peau
        valid_skin_types = ['dry', 'oily', 'combination', 'normal', 'sensitive', 'tous']
        if skin_type not in valid_skin_types:
            skin_type = 'normal'
        
        # Obtenir les recommandations
        print(f"Recherche de recommandations pour: peau={skin_type}, préoccupations={concerns}")
        
        recommendations = recommender.recommend_by_profile(
            skin_type=skin_type,
            concerns=concerns,
            product_type=product_type,
            n_recommendations=10
        )
        
        print(f"Nombre de recommandations trouvées: {len(recommendations)}")
        
        # Filtrer par type de produit si spécifié
        if product_type and product_type != 'all':
            filtered_recs = [
                r for r in recommendations 
                if str(r.get('product_type', '')).lower() == product_type.lower()
            ]
            if filtered_recs:  # Utiliser les filtrés seulement si on en trouve
                recommendations = filtered_recs
        
        # Limiter à 5 recommandations
        recommendations = recommendations[:5]
        
        # Formater la réponse
        formatted_recs = []
        for rec in recommendations:
            formatted_rec = {
                'id': rec.get('product_name', '').replace(' ', '_').lower(),
                'name': rec.get('product_name', 'Produit sans nom'),
                'brand': rec.get('brands', 'Marque inconnue'),
                'type': rec.get('product_type', ''),
                'skin_type': rec.get('skin_type', ''),
                'description': rec.get('description', ''),
                'ingredients': rec.get('ingredients_text', ''),
                'score': float(rec.get('similarity_score', 0))
            }
            formatted_recs.append(formatted_rec)
        
        response = {
            'success': True,
            'recommendations': formatted_recs,
            'profile': {
                'skin_type': skin_type,
                'concerns': concerns,
                'product_type': product_type
            },
            'count': len(formatted_recs)
        }
        
        print(f"Réponse envoyée: {response['count']} recommandations")
        return jsonify(response)
        
    except Exception as e:
        print(f"❌ Erreur dans /api/recommend: {e}")
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': str(e),
            'recommendations': []
        }), 500

@app.route('/api/similar/<product_name>', methods=['GET'])
def similar_products(product_name):
    """Trouver des produits similaires à un produit donné"""
    try:
        if df is None or recommender is None:
            return jsonify({'success': False, 'error': 'Modèle non chargé'}), 500
        
        print(f"Recherche de produits similaires à: {product_name}")
        
        # Trouver le produit
        product_match = df[df['product_name'].str.contains(product_name, case=False, na=False)]
        
        if len(product_match) == 0:
            return jsonify({
                'success': False, 
                'error': f'Produit "{product_name}" non trouvé',
                'suggestions': df['product_name'].head(5).tolist()
            }), 404
        
        product_idx = product_match.index[0]
        product_info = df.iloc[product_idx].to_dict()
        
        # Obtenir les recommandations
        similar = recommender.recommend(product_idx, n_recommendations=5)
        
        similar_products = []
        for sim in similar:
            product_data = df.iloc[sim['product_id']].to_dict()
            similar_products.append({
                'name': product_data.get('product_name', ''),
                'brand': product_data.get('brands', ''),
                'type': product_data.get('product_type', ''),
                'similarity': sim['similarity']
            })
        
        return jsonify({
            'success': True,
            'original_product': {
                'name': product_info.get('product_name'),
                'brand': product_info.get('brands'),
                'type': product_info.get('product_type')
            },
            'similar_products': similar_products
        })
        
    except Exception as e:
        print(f"❌ Erreur dans /api/similar: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/products/search', methods=['GET'])
def search_products():
    """Recherche simple de produits"""
    query = request.args.get('q', '').strip()
    
    if not query:
        return jsonify({'success': False, 'error': 'Query required'}), 400
    
    try:
        if df is None:
            return jsonify({'success': False, 'error': 'Données non chargées'}), 500
        
        print(f"Recherche de produits avec query: {query}")
        
        # Recherche dans plusieurs colonnes
        mask = (
            df['product_name'].str.contains(query, case=False, na=False) |
            df['brands'].str.contains(query, case=False, na=False) |
            df['description'].str.contains(query, case=False, na=False) |
            df['product_type'].str.contains(query, case=False, na=False)
        )
        
        results = df[mask].head(20)
        
        products_list = []
        for _, row in results.iterrows():
            product = {
                'name': row.get('product_name', ''),
                'brand': row.get('brands', ''),
                'type': row.get('product_type', ''),
                'skin_type': row.get('skin_type', 'tous'),
                'description': row.get('description', ''),
                'ingredients': row.get('ingredients_text', '')[:100] + '...' if pd.notna(row.get('ingredients_text')) else ''
            }
            products_list.append(product)
        
        return jsonify({
            'success': True,
            'count': len(products_list),
            'query': query,
            'products': products_list
        })
        
    except Exception as e:
        print(f"❌ Erreur dans /api/products/search: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/health', methods=['GET'])
def health_check():
    """Vérifier l'état du service"""
    status = {
        'service': 'ml-recommendation',
        'status': 'healthy' if df is not None and recommender is not None else 'unhealthy',
        'products_loaded': len(df) if df is not None else 0,
        'model_loaded': recommender is not None
    }
    return jsonify(status)

@app.route('/api/test', methods=['GET'])
def test_endpoint():
    """Endpoint de test"""
    test_data = {
        'message': 'API de recommandation fonctionnelle',
        'endpoints': {
            'POST /api/recommend': 'Obtenir des recommandations',
            'GET /api/similar/<product_name>': 'Produits similaires',
            'GET /api/products/search?q=query': 'Recherche produits',
            'GET /api/health': 'Vérifier état du service'
        },
        'sample_request': {
            'skin_type': 'oily',
            'concerns': ['acne', 'oiliness'],
            'product_type': 'cleanser'
        }
    }
    return jsonify(test_data)

if __name__ == '__main__':
    print("\n" + "="*60)
    print("API de Recommandation SVD - Lunéa AI")
    print("="*60)
    print(f"Produits chargés: {len(df) if df is not None else 0}")
    print(f"Modèle chargé: {recommender is not None}")
    print("\nEndpoints disponibles:")
    print("  POST /api/recommend     - Recommandations personnalisées")
    print("  GET  /api/similar/<nom> - Produits similaires")
    print("  GET  /api/search?q=...  - Recherche produits")
    print("  GET  /api/health        - Vérification état")
    print("  GET  /api/test          - Test API")
    print("\nDémarrage sur http://localhost:5003")
    print("="*60)
    
    app.run(port=5003, debug=True, host='0.0.0.0')