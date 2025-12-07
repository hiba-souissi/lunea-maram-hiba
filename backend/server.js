const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

// Base de données améliorée (gardée de la nouvelle version)
const localProducts = [
  {
    id: 1,
    name: "Gel Nettoyant Purifiant Effaclar",
    brand: "La Roche-Posay",
    type: "cleanser",
    description: "Gel nettoyant pour peaux grasses à mixtes, élimine l'excès de sébum sans dessécher",
    skin_types: ["oily", "combination"],
    concerns: ["acne", "shine", "blackheads"],
    price: "€15.90"
  },
  {
    id: 2,
    name: "Crème Hydratante Matifiante Normaderm",
    brand: "Vichy",
    type: "moisturizer",
    description: "Crème légère pour peaux grasses, contrôle la brillance pendant 24h, texture non grasse",
    skin_types: ["oily", "combination"],
    concerns: ["shine", "hydration", "acne"],
    price: "€18.50"
  },
  {
    id: 3,
    name: "Sérum Vinopure Anti-Imperfections",
    brand: "Caudalie",
    type: "serum",
    description: "Sérum concentré pour réduire les imperfections et réguler le sébum, à base d'extrait de pépin de raisin",
    skin_types: ["oily", "sensitive", "combination"],
    concerns: ["acne", "dark spots", "enlarged pores"],
    price: "€29.90"
  },
  {
    id: 4,
    name: "Fluide Hydratant Tolérance Extrême",
    brand: "Avène",
    type: "moisturizer",
    description: "Crème ultra-apaisante pour peaux sèches à très sèches, apaise les irritations et répare la barrière cutanée",
    skin_types: ["dry", "sensitive"],
    concerns: ["dryness", "redness", "itching"],
    price: "€16.80"
  },
  {
    id: 5,
    name: "Écran Solaire Photoderm MAX SPF 50+",
    brand: "Bioderma",
    type: "sunscreen",
    description: "Protection haute tolérance pour peaux sensibles, texture légère non grasse, résistant à l'eau",
    skin_types: ["all"],
    concerns: ["aging", "protection", "sensitivity"],
    price: "€14.90"
  },
  {
    id: 6,
    name: "Masque Purifiant à l'Argile Verte",
    brand: "The Ordinary",
    type: "mask",
    description: "Masque détoxifiant pour purifier les peaux grasses et réduire l'apparence des pores",
    skin_types: ["oily", "combination"],
    concerns: ["blackheads", "shine", "enlarged pores"],
    price: "€8.90"
  },
  {
    id: 7,
    name: "Baume Apaisant Cicaplast",
    brand: "La Roche-Posay",
    type: "balm",
    description: "Baume réparateur pour peaux irritées, sèches ou sensibilisées, apaise immédiatement",
    skin_types: ["sensitive", "dry"],
    concerns: ["redness", "dryness", "irritation"],
    price: "€12.50"
  },
  {
    id: 8,
    name: "Sérum Anti-Âge à la Vitamine C",
    brand: "CeraVe",
    type: "serum",
    description: "Sérum antioxydant pour lutter contre les signes de l'âge et unifier le teint",
    skin_types: ["all"],
    concerns: ["aging", "dark spots", "dullness"],
    price: "€22.90"
  }
];

// États de conversation (de la nouvelle version)
const userStates = new Map();

// Configuration des services externes
const ML_RECOMMENDATION_URL = "http://127.0.0.1:5003";
const ML_INTENT_URL = "http://127.0.0.1:5002";
const ML_CHAT_URL = "http://127.0.0.1:5004";

// ==================== ROUTE INTELLIGENTE COMBINÉE ====================

app.post('/api/chat/intelligent', async (req, res) => {
  try {
    const { message, userId = 'default' } = req.body;
    
    if (!message || message.trim() === '') {
      return res.json({
        response: "👋 Bonjour ! Je suis Lunéa, votre experte en soins de la peau. Comment puis-je vous aider aujourd'hui ?",
        fallback: true
      });
    }
    
    console.log(`📨 Message: "${message}"`);
    
    const lowerMessage = message.toLowerCase().trim();
    const cleanedMessage = correctTypos(lowerMessage);
    
    // ANALYSE DU MESSAGE avec logique améliorée
    const analysis = analyzeMessage(cleanedMessage);
    
    console.log(`🎯 Analyse: skin=${analysis.skinType}, intent=${analysis.intent}, concerns=${analysis.concerns}`);
    
    // GESTION DE LA CONVERSATION
    const userState = userStates.get(userId) || { 
      step: 'greeting', 
      skinType: null, 
      concerns: [], 
      lastIntent: null,
      profile: null
    };
    
    let response;
    let nextState = { ...userState };
    
    // 1. SALUTATIONS
    if (analysis.intent === 'greeting' || userState.step === 'greeting') {
      response = "👋 Bonjour ! Je suis Lunéa, votre experte en soins de la peau. Je peux vous aider à trouver les produits parfaits pour votre type de peau.\n\nPour commencer, pourriez-vous me dire quel est votre type de peau ? (grasse, sèche, mixte ou sensible)";
      nextState.step = 'asking_skin_type';
      nextState.lastIntent = 'greeting';
    }
    
    // 2. DÉTECTION DU TYPE DE PEAU
    else if (analysis.skinType && !userState.skinType) {
      response = `👍 Parfait ! Vous avez la peau ${analysis.skinType}. ${getSkinTypeDetails(analysis.skinType)}\n\nAvez-vous des préoccupations particulières ? (acné, brillance, sécheresse, rides, taches, rougeurs)`;
      nextState.skinType = analysis.skinType;
      nextState.step = 'asking_concerns';
      nextState.lastIntent = 'skin_type_detected';
    }
    
    // 3. DÉTECTION DES PRÉOCCUPATIONS
    else if (analysis.concerns.length > 0) {
      nextState.concerns = [...new Set([...userState.concerns, ...analysis.concerns])];
      
      if (userState.skinType) {
        // Créer le profil pour le service SVD
        const profile = {
          skin_type: mapSkinTypeToEnglish(userState.skinType),
          concerns: mapConcernsToEnglish(nextState.concerns),
          product_type: analysis.productType || null
        };
        nextState.profile = profile;
        
        // ESSAYER LE SERVICE SVD D'ABORD
        try {
          console.log("🔄 Tentative avec service SVD...");
          const svdResponse = await axios.post(`${ML_RECOMMENDATION_URL}/api/recommend`, profile, {
            timeout: 5000
          });
          
          if (svdResponse.data.success && svdResponse.data.recommendations.length > 0) {
            const recommendations = svdResponse.data.recommendations;
            const responseText = generateSVDRecommendationResponse(recommendations, userState.skinType, nextState.concerns);
            
            userStates.set(userId, nextState);
            
            return res.json({
              response: responseText,
              recommendations: recommendations,
              profile: profile,
              detected_intent: 'recommendation',
              routing: 'svd_recommendation',
              source: 'svd_model'
            });
          }
        } catch (svdError) {
          console.log("⚠ Service SVD non disponible, utilisation de la base locale");
        }
        
        // FALLBACK: Utiliser la base locale
        const localRecommendations = getLocalRecommendations(userState.skinType, nextState.concerns);
        response = formatLocalProductRecommendations(localRecommendations, userState.skinType, nextState.concerns);
        nextState.step = 'offering_recommendations';
        
      } else {
        response = `Je note vos préoccupations : ${analysis.concerns.join(', ')}. Maintenant, pourriez-vous me dire votre type de peau ?`;
        nextState.step = 'asking_skin_type';
      }
    }
    
    // 4. DEMANDES SPÉCIFIQUES
    else if (analysis.intent === 'routine') {
      if (userState.skinType) {
        const routine = generateCompleteRoutine(userState.skinType, userState.concerns);
        response = routine;
        nextState.step = 'offering_routine';
      } else {
        response = "Je serais ravie de vous proposer une routine ! Pour cela, j'ai besoin de connaître votre type de peau. Est-elle grasse, sèche, mixte ou sensible ?";
        nextState.step = 'asking_skin_type';
      }
    }
    
    else if (analysis.intent === 'recommendation') {
      if (userState.skinType) {
        const profile = {
          skin_type: mapSkinTypeToEnglish(userState.skinType),
          concerns: mapConcernsToEnglish(userState.concerns),
          product_type: analysis.productType || null
        };
        
        // Essayer SVD d'abord
        try {
          const svdResponse = await axios.post(`${ML_RECOMMENDATION_URL}/api/recommend`, profile, {
            timeout: 5000
          });
          
          if (svdResponse.data.success && svdResponse.data.recommendations.length > 0) {
            const recommendations = svdResponse.data.recommendations;
            const responseText = generateSVDRecommendationResponse(recommendations, userState.skinType, userState.concerns);
            
            return res.json({
              response: responseText,
              recommendations: recommendations,
              profile: profile,
              detected_intent: 'recommendation',
              routing: 'svd_recommendation'
            });
          }
        } catch (error) {
          console.log("SVD service unavailable, using local database");
        }
        
        // Fallback local
        const localProducts = getLocalRecommendations(userState.skinType, userState.concerns);
        response = formatLocalProductRecommendations(localProducts, userState.skinType, userState.concerns);
        
      } else {
        response = "Pour vous recommander des produits adaptés, j'ai besoin de connaître votre type de peau. Pouvez-vous me le dire ?";
        nextState.step = 'asking_skin_type';
      }
    }
    
    else if (analysis.intent === 'search') {
      const searchTerm = extractSearchTerm(cleanedMessage);
      
      // Essayer le service de recherche SVD
      try {
        const searchResponse = await axios.get(`${ML_RECOMMENDATION_URL}/api/products/search`, {
          params: { q: searchTerm },
          timeout: 5000
        });
        
        if (searchResponse.data.success && searchResponse.data.products.length > 0) {
          const products = searchResponse.data.products;
          const responseText = generateSearchResponse(products, searchTerm);
          
          return res.json({
            response: responseText,
            products: products,
            query: searchTerm,
            detected_intent: 'search',
            routing: 'svd_search'
          });
        }
      } catch (searchError) {
        console.log("Search service unavailable, using local search");
      }
      
      // Fallback local
      const results = searchProductsInLocalDatabase(searchTerm);
      response = formatSearchResults(results, searchTerm);
    }
    
    else if (analysis.intent === 'question') {
      response = answerCommonQuestion(cleanedMessage);
    }
    
    else if (analysis.intent === 'thanks') {
      response = "Je vous en prie ! N'hésitez pas si vous avez d'autres questions sur vos soins de la peau. 😊";
      nextState.step = 'completed';
    }
    
    // 5. RÉPONSE PAR DÉFAUT INTELLIGENTE
    else {
      if (userState.skinType) {
        response = `Avec une peau ${userState.skinType}, je peux vous aider à :\n\n` +
                  `1️⃣ **Proposer une routine complète**\n` +
                  `2️⃣ **Recommander des produits adaptés (avec IA)**\n` +
                  `3️⃣ **Répondre à vos questions**\n\n` +
                  `Que souhaitez-vous ?`;
      } else {
        response = "Je comprends ! Pour vous aider au mieux :\n\n" +
                  "🌟 **Étape 1** : Quel est votre type de peau ? (grasse, sèche, mixte, sensible)\n" +
                  "🌟 **Étape 2** : Quelles sont vos préoccupations ? (acné, brillance, sécheresse...)\n" +
                  "🌟 **Étape 3** : Je vous propose des recommandations personnalisées avec IA !\n\n" +
                  "Alors, votre type de peau ? 😊";
        nextState.step = 'asking_skin_type';
      }
    }
    
    // Sauvegarder l'état
    userStates.set(userId, nextState);
    
    return res.json({
      response: response,
      analysis: analysis,
      userState: nextState,
      timestamp: new Date().toISOString(),
      source: 'local_logic'
    });
    
  } catch (error) {
    console.error("❌ Erreur:", error);
    return res.json({
      response: "Je suis désolée, je rencontre un petit problème technique. Pouvez-vous reformuler votre demande ? 😊",
      error: true,
      source: 'error_fallback'
    });
  }
});

// ==================== ROUTES DE L'ANCIENNE VERSION ====================

app.post('/api/chat/gemini', async (req, res) => {
  try {
    const { message } = req.body;
    
    if (!message) {
      return res.json({
        response: "👋 Bonjour ! Je suis Lunéa. Comment puis-je vous aider avec vos soins de la peau aujourd'hui ?",
        fallback: true
      });
    }
    
    // Utiliser le service de chat si disponible
    try {
      const chatResponse = await axios.post(`${ML_CHAT_URL}/api/chat`, { 
        message 
      }, { timeout: 5000 });
      
      return res.json({
        ...chatResponse.data,
        source: 'gemini_service'
      });
    } catch (chatError) {
      // Fallback vers notre logique locale
      const lowerMessage = message.toLowerCase();
      return handleLocalFallback(lowerMessage, res);
    }
    
  } catch (error) {
    console.error("Erreur API Gemini:", error.message);
    return res.status(502).json({ 
      error: "Service chatbot indisponible",
      response: "Je suis Lunéa, votre assistante en soins de la peau. Notre service de chat avancé est temporairement indisponible. Je peux toujours vous aider avec des recommandations personnalisées !",
      fallback: true
    });
  }
});

app.post('/api/recommend', async (req, res) => {
  try {
    console.log("📤 Appel direct au service de recommandation SVD");
    
    // Utiliser le service SVD directement
    const response = await axios.post(`${ML_RECOMMENDATION_URL}/api/recommend`, req.body, { 
      timeout: 10000 
    });
    
    console.log("✅ Réponse SVD reçue:", response.data.success ? `${response.data.recommendations?.length} produits` : 'échec');
    
    return res.json({
      ...response.data,
      source: 'svd_direct',
      service: 'ml-recommendation'
    });
    
  } catch (err) {
    console.error("❌ Erreur API Recommandation SVD:", err.message);
    
    // Fallback vers notre base locale
    const { skin_type, concerns = [], product_type } = req.body;
    
    const localRecs = localProducts.filter(product => {
      const skinMatch = !skin_type || product.skin_types.includes(skin_type);
      const concernMatch = concerns.length === 0 || 
        concerns.some(concern => product.concerns.includes(concern));
      const typeMatch = !product_type || product.type === product_type;
      
      return skinMatch && concernMatch && typeMatch;
    }).slice(0, 6);
    
    return res.json({ 
      success: true,
      recommendations: localRecs,
      count: localRecs.length,
      source: 'local_fallback',
      message: 'Service SVD indisponible, utilisation de la base locale'
    });
  }
});

app.get('/api/search', async (req, res) => {
  try {
    const query = req.query.q;
    
    if (!query) {
      return res.json({ 
        success: true, 
        products: localProducts.slice(0, 10),
        count: localProducts.slice(0, 10).length,
        source: 'local'
      });
    }
    
    // Essayer le service SVD d'abord
    const response = await axios.get(`${ML_RECOMMENDATION_URL}/api/products/search`, {
      params: { q: query },
      timeout: 5000
    });
    
    return res.json({
      ...response.data,
      source: 'svd_service'
    });
    
  } catch (err) {
    console.error("Erreur API Search:", err.message);
    
    // Fallback local
    const query = req.query.q?.toLowerCase() || '';
    const results = localProducts.filter(product => 
      product.name.toLowerCase().includes(query) ||
      product.brand.toLowerCase().includes(query) ||
      product.type.toLowerCase().includes(query) ||
      product.description.toLowerCase().includes(query)
    ).slice(0, 10);
    
    return res.json({ 
      success: true,
      products: results,
      count: results.length,
      source: 'local_fallback',
      message: 'Service de recherche indisponible'
    });
  }
});

app.post("/api/predict-intent", async (req, res) => {
  try {
    const response = await axios.post(`${ML_INTENT_URL}/predict`, req.body, { 
      timeout: 3000 
    });
    return res.json({
      ...response.data,
      source: 'ml_intent_service'
    });
  } catch (err) {
    console.error("Erreur API Intent:", err.message);
    
    // Fallback: utiliser notre analyse locale
    const { message } = req.body;
    const analysis = analyzeMessage(message.toLowerCase());
    
    return res.json({ 
      intent: analysis.intent,
      skin_type: analysis.skinType,
      concerns: analysis.concerns,
      source: 'local_intent_analysis',
      fallback: true
    });
  }
});

// ==================== FONCTIONS UTILITAIRES ====================

// Fonctions de la nouvelle version
function analyzeMessage(message) {
  const analysis = {
    skinType: null,
    intent: 'unknown',
    concerns: [],
    productType: null
  };
  
  // DÉTECTION DU TYPE DE PEAU
  const skinPatterns = {
    'grasse': ['grasse', 'grasses', 'gras', 'huileuse', 'seborrheique'],
    'sèche': ['sèche', 'sèches', 'sec', 'seche', 'deshydratee', 'deshydraté'],
    'mixte': ['mixte', 'mixtes', 'combination', 'combinée'],
    'sensible': ['sensible', 'sensibles', 'fragile', 'irritable', 'irritée', 'réactive']
  };
  
  for (const [skinType, patterns] of Object.entries(skinPatterns)) {
    if (patterns.some(pattern => message.includes(pattern))) {
      analysis.skinType = skinType;
      break;
    }
  }
  
  // DÉTECTION DES PRÉOCCUPATIONS
  const concernPatterns = {
    'acné': ['acné', 'acne', 'bouton', 'boutons', 'imperfection', 'points noirs'],
    'brillance': ['brillant', 'brillance', 'luisant', 'gras', 'sebum', 'séborrhée'],
    'sécheresse': ['sec', 'sèche', 'deshydrat', 'tiraille', 'tiraillement'],
    'rides': ['ride', 'rides', 'vieillissement', 'âge', 'age', 'mature'],
    'taches': ['tache', 'taches', 'pigmentation', 'tâche'],
    'rougeurs': ['rougeur', 'rougeurs', 'rouge', 'irritation', 'coupérose']
  };
  
  for (const [concern, patterns] of Object.entries(concernPatterns)) {
    if (patterns.some(pattern => message.includes(pattern))) {
      analysis.concerns.push(concern);
    }
  }
  
  // DÉTECTION D'INTENTION
  if (message.includes('bonjour') || message.includes('salut') || message.includes('hello') || message.includes('coucou')) {
    analysis.intent = 'greeting';
  } else if (message.includes('routine') || message.includes('soin') || message.includes('quotidien')) {
    analysis.intent = 'routine';
  } else if (message.includes('recommande') || message.includes('conseille') || message.includes('produit')) {
    analysis.intent = 'recommendation';
  } else if (message.includes('cherche') || message.includes('trouve') || message.includes('recherche')) {
    analysis.intent = 'search';
  } else if (message.includes('quoi') || message.includes('comment') || message.includes('pourquoi')) {
    analysis.intent = 'question';
  } else if (message.includes('merci') || message.includes('bye') || message.includes('au revoir')) {
    analysis.intent = 'thanks';
  }
  
  if (analysis.skinType && analysis.intent === 'unknown') {
    analysis.intent = 'skin_info';
  }
  
  // Détection type de produit
  if (message.includes('nettoyant') || message.includes('cleanser')) analysis.productType = 'cleanser';
  else if (message.includes('crème') || message.includes('creme') || message.includes('hydratant')) analysis.productType = 'moisturizer';
  else if (message.includes('sérum') || message.includes('serum')) analysis.productType = 'serum';
  else if (message.includes('écran solaire') || message.includes('solair')) analysis.productType = 'sunscreen';
  
  return analysis;
}

function correctTypos(message) {
  const corrections = {
    'aces': 'acné',
    'acnee': 'acné',
    'gras': 'grasse',
    'seche': 'sèche',
    'mix': 'mixte',
    'sensibl': 'sensible',
    'creme': 'crème',
    'serum': 'sérum',
    'nettoyan': 'nettoyant'
  };
  
  let corrected = message;
  for (const [wrong, correct] of Object.entries(corrections)) {
    if (corrected.includes(wrong)) {
      corrected = corrected.replace(wrong, correct);
    }
  }
  return corrected;
}

function getSkinTypeDetails(skinType) {
  const details = {
    'grasse': "La peau grasse produit un excès de sébum, ce qui peut entraîner brillance et imperfections.",
    'sèche': "La peau sèche manque de lipides et d'hydratation, elle peut tirailler et desquamer.",
    'mixte': "La peau mixte combine une zone T grasse et des joues normales à sèches.",
    'sensible': "La peau sensible réagit facilement aux agressions extérieures."
  };
  return details[skinType] || "Chaque type de peau nécessite des soins spécifiques.";
}

function mapSkinTypeToEnglish(frenchType) {
  const map = {
    'grasse': 'oily',
    'sèche': 'dry',
    'mixte': 'combination',
    'sensible': 'sensitive'
  };
  return map[frenchType] || 'normal';
}

function mapConcernsToEnglish(concerns) {
  const map = {
    'acné': 'acne',
    'brillance': 'shine',
    'sécheresse': 'dryness',
    'rides': 'aging',
    'taches': 'dark spots',
    'rougeurs': 'redness'
  };
  return concerns.map(c => map[c] || c);
}

function generateSVDRecommendationResponse(recommendations, skinType, concerns) {
  if (recommendations.length === 0) {
    return `Je n'ai pas trouvé de recommandations spécifiques pour votre peau ${skinType}.`;
  }
  
  let response = `🎯 **Recommandations IA pour peau ${skinType}**\n\n`;
  
  if (concerns.length > 0) {
    response += `Préoccupations : ${concerns.join(', ')}\n\n`;
  }
  
  response += `J'ai trouvé ${recommendations.length} produits parfaitement adaptés :\n\n`;
  
  recommendations.slice(0, 5).forEach((product, index) => {
    response += `${index + 1}. **${product.name || product.product_name}**`;
    if (product.brand) response += ` (${product.brand})`;
    if (product.type) response += `\n   Type : ${product.type}`;
    if (product.description) response += `\n   ${product.description.substring(0, 80)}...`;
    if (product.price) response += `\n   💰 ${product.price}`;
    response += '\n\n';
  });
  
  response += "✨ **Ces recommandations sont générées par notre système d'intelligence artificielle**\n";
  response += "💡 Souhaitez-vous plus d'informations sur l'un de ces produits ?";
  
  return response;
}

function getLocalRecommendations(skinType, concerns) {
  const skinTypeMap = {
    'grasse': 'oily',
    'sèche': 'dry',
    'mixte': 'combination',
    'sensible': 'sensitive'
  };
  
  const mappedType = skinTypeMap[skinType] || 'all';
  
  return localProducts.filter(product => {
    const skinMatch = product.skin_types.includes(mappedType) || product.skin_types.includes('all');
    
    let concernMatch = true;
    if (concerns.length > 0) {
      concernMatch = concerns.some(concern => {
        const concernMap = {
          'acné': 'acne',
          'brillance': 'shine',
          'sécheresse': 'dryness',
          'rides': 'aging',
          'taches': 'dark spots',
          'rougeurs': 'redness'
        };
        const mappedConcern = concernMap[concern];
        return mappedConcern ? product.concerns.includes(mappedConcern) : false;
      });
    }
    
    return skinMatch && concernMatch;
  }).slice(0, 6);
}

function formatLocalProductRecommendations(products, skinType, concerns) {
  if (products.length === 0) {
    return `Je n'ai pas de produits spécifiques pour peau ${skinType} avec ${concerns.join(', ')}.`;
  }
  
  let response = `📦 **${products.length} produits pour peau ${skinType}**\n\n`;
  
  if (concerns.length > 0) {
    response += `Préoccupations : ${concerns.join(', ')}\n\n`;
  }
  
  products.forEach((product, index) => {
    response += `${index + 1}. **${product.name}** (${product.brand})\n`;
    response += `   ${product.description.substring(0, 80)}...\n`;
    response += `   💰 ${product.price}\n\n`;
  });
  
  response += "💡 Ces produits sont sélectionnés dans notre base locale.";
  
  return response;
}

function extractSearchTerm(message) {
  const searchTriggers = ['cherche', 'trouve', 'recherche', 'veux', 'voudrais'];
  
  for (const trigger of searchTriggers) {
    if (message.includes(trigger)) {
      const index = message.indexOf(trigger) + trigger.length;
      return message.substring(index).trim() || 'produit de soin';
    }
  }
  
  if (message.includes('crème')) return 'crème hydratante';
  if (message.includes('sérum')) return 'sérum';
  if (message.includes('nettoyant')) return 'nettoyant';
  if (message.includes('solair')) return 'écran solaire';
  
  return 'produit de soin';
}

function searchProductsInLocalDatabase(term) {
  const lowerTerm = term.toLowerCase();
  return localProducts.filter(product => 
    product.name.toLowerCase().includes(lowerTerm) ||
    product.brand.toLowerCase().includes(lowerTerm) ||
    product.type.toLowerCase().includes(lowerTerm) ||
    product.description.toLowerCase().includes(lowerTerm)
  );
}

function generateSearchResponse(products, searchTerm) {
  if (!products || products.length === 0) {
    return `🔍 Aucun produit trouvé pour "${searchTerm}".`;
  }
  
  let response = `🔍 **${products.length} résultats pour "${searchTerm}"**\n\n`;
  
  products.slice(0, 5).forEach((product, index) => {
    response += `${index + 1}. **${product.name || product.product_name}**`;
    if (product.brand) response += ` (${product.brand})`;
    if (product.type) response += `\n   Type : ${product.type}`;
    if (product.price) response += `\n   💰 ${product.price}`;
    response += '\n\n';
  });
  
  return response;
}

function formatSearchResults(products, searchTerm) {
  if (products.length === 0) {
    return `🔍 Aucun produit trouvé pour "${searchTerm}" dans notre base locale.`;
  }
  
  let response = `🔍 **${products.length} produits pour "${searchTerm}"**\n\n`;
  
  products.slice(0, 5).forEach((product, index) => {
    response += `${index + 1}. **${product.name}** (${product.brand})\n`;
    response += `   ${product.type}\n`;
    response += `   💰 ${product.price}\n\n`;
  });
  
  return response;
}

function generateCompleteRoutine(skinType, concerns) {
  const suitableProducts = localProducts.filter(product => {
    return product.skin_types.includes(skinType === 'grasse' ? 'oily' : 
                                      skinType === 'sèche' ? 'dry' : 
                                      skinType === 'mixte' ? 'combination' : 
                                      'sensitive');
  });
  
  const cleansers = suitableProducts.filter(p => p.type === 'cleanser');
  const moisturizers = suitableProducts.filter(p => p.type === 'moisturizer');
  const serums = suitableProducts.filter(p => p.type === 'serum');
  const sunscreens = suitableProducts.filter(p => p.type === 'sunscreen');
  
  let response = `🌟 **Routine pour peau ${skinType}**\n\n`;
  
  if (concerns.length > 0) {
    response += `Préoccupations : ${concerns.join(', ')}\n\n`;
  }
  
  response += "🕗 **MATIN** :\n";
  response += "1. Nettoyage doux\n";
  response += "2. Sérum adapté\n";
  response += "3. Crème hydratante\n";
  response += "4. Écran solaire SPF 50+\n\n";
  
  response += "🌙 **SOIR** :\n";
  response += "1. Démaquillage\n";
  response += "2. Nettoyage\n";
  response += "3. Soin traitant\n";
  response += "4. Crème nourrissante\n\n";
  
  response += "💡 Pour des produits spécifiques, demandez-moi des recommandations !";
  
  return response;
}

function answerCommonQuestion(message) {
  if (message.includes('peau grasse')) {
    return "💡 **Peau grasse** : Utilisez des produits non comédogènes, nettoyez doucement, hydratez avec des textures légères.";
  } else if (message.includes('peau sèche')) {
    return "💡 **Peau sèche** : Hydratez généreusement, utilisez des crèmes riches, évitez l'eau trop chaude.";
  } else if (message.includes('acné')) {
    return "💡 **Acné** : Nettoyez en douceur 2x/jour, utilisez des produits non comédogènes, ne touchez pas les boutons.";
  } else if (message.includes('routine')) {
    return "💡 **Routine** : Matin : Nettoyage + Soin + Hydratation + Protection. Soir : Démaquillage + Nettoyage + Soin traitant + Hydratation.";
  }
  
  return "Je suis spécialisée dans les soins de la peau ! Posez-moi des questions sur votre type de peau ou vos préoccupations.";
}

function handleLocalFallback(message, res) {
  const analysis = analyzeMessage(message);
  
  if (analysis.intent === 'greeting') {
    return res.json({
      response: "👋 Bonjour ! Je suis Lunéa, votre experte en soins de la peau. Pour commencer, quel est votre type de peau ?",
      fallback: true
    });
  }
  
  if (analysis.skinType) {
    return res.json({
      response: `Je vois que vous avez la peau ${analysis.skinType}. Souhaitez-vous des recommandations de produits ?`,
      skin_type: analysis.skinType,
      fallback: true
    });
  }
  
  return res.json({
    response: "Je suis Lunéa, votre assistante en soins de la peau. Je peux vous aider avec des recommandations personnalisées. Quel est votre type de peau ?",
    fallback: true
  });
}

// Routes de santé et test
app.get('/api/health', (req, res) => {
  const services = {
    svd_recommendation: 'checking...',
    intent_service: 'checking...',
    chat_service: 'checking...'
  };
  
  // Vérifier les services
  Promise.allSettled([
    axios.get(`${ML_RECOMMENDATION_URL}/api/health`).catch(() => ({ status: 'down' })),
    axios.get(`${ML_INTENT_URL}/health`).catch(() => ({ status: 'down' })),
    axios.get(`${ML_CHAT_URL}/api/health`).catch(() => ({ status: 'down' }))
  ]).then(results => {
    services.svd_recommendation = results[0].status === 'fulfilled' ? 'up' : 'down';
    services.intent_service = results[1].status === 'fulfilled' ? 'up' : 'down';
    services.chat_service = results[2].status === 'fulfilled' ? 'up' : 'down';
    
    res.json({
      status: 'healthy',
      service: 'Lunéa Hybrid Backend',
      version: '2.0',
      activeSessions: userStates.size,
      localProducts: localProducts.length,
      services: services,
      features: ['hybrid_recommendations', 'conversation_state', 'svd_fallback']
    });
  });
});

app.get('/api/test', (req, res) => {
  res.json({
    message: 'Lunéa Hybrid Backend - Test Endpoint',
    endpoints: {
      'POST /api/chat/intelligent': 'Chat hybride (SVD + Local)',
      'POST /api/chat/gemini': 'Chat avec service externe',
      'POST /api/recommend': 'Recommandations SVD directes',
      'GET  /api/search': 'Recherche hybride',
      'POST /api/predict-intent': 'Détection d\'intention',
      'GET  /api/health': 'État des services',
      'GET  /api/test': 'Cette page'
    },
    test_sequences: [
      '1. "Bonjour" → "J\'ai la peau grasse" → "Avec de l\'acné"',
      '2. "Je cherche une crème hydratante"',
      '3. "Routine pour peau sèche"',
      '4. "Produits pour peau sensible"'
    ]
  });
});

// Démarrer le serveur
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log('========================================');
  console.log('🤖 LUNÉA HYBRID BACKEND - SVD + LOCAL');
  console.log('========================================');
  console.log(`✅ Serveur démarré : http://localhost:${PORT}`);
  console.log('\n🎯 STRATÉGIE HYBRIDE :');
  console.log('• 1. Essayer le service SVD (port 5003)');
  console.log('• 2. Fallback sur base locale si échec');
  console.log('• 3. Gestion d\'état conversationnel');
  console.log('\n🔗 SERVICES :');
  console.log(`• SVD Recommender : ${ML_RECOMMENDATION_URL}`);
  console.log(`• Intent Service  : ${ML_INTENT_URL}`);
  console.log(`• Chat Service    : ${ML_CHAT_URL}`);
  console.log('\n💡 POUR TESTER :');
  console.log('1. Démarrer ml-recommendation (SVD)');
  console.log('2. Envoyer: "Bonjour, peau grasse avec acné"');
  console.log('3. Vérifier les logs pour voir quelle source est utilisée');
  console.log('========================================');
});