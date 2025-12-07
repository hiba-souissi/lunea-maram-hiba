const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

// Contexte du chatbot
const CHAT_CONTEXT = {
  greeting: "👋 Bonjour ! Je suis Lunéa, votre assistante experte en soins de la peau. Je peux vous aider à trouver les produits parfaitement adaptés à votre type de peau et à vos préoccupations.",
  skin_types: {
    oily: "peau grasse",
    dry: "peau sèche", 
    combination: "peau mixte",
    sensitive: "peau sensible",
    normal: "peau normale"
  },
  concerns: {
    acne: "acné/boutons",
    aging: "rides/vieillissement",
    dryness: "sécheresse/déshydratation",
    oiliness: "brillance excès de sébum",
    redness: "rougeurs/irritations",
    dark_spots: "taches pigmentaires"
  },
  product_types: {
    cleanser: "nettoyant",
    moisturizer: "crème hydratante",
    serum: "sérum",
    sunscreen: "écran solaire",
    mask: "masque",
    toner: "tonique"
  }
};

// Route chat améliorée
app.post('/api/chat/enhanced', async (req, res) => {
  try {
    const { message, conversation_history = [] } = req.body;
    
    if (!message || message.trim() === '') {
      return res.json({
        response: CHAT_CONTEXT.greeting,
        suggestions: ["Quel est votre type de peau ?", "Avez-vous des préoccupations spécifiques ?"],
        conversation_state: 'greeting'
      });
    }
    
    console.log(`💬 Chat amélioré: "${message}"`);
    
    // Analyser le message
    const analysis = analyzeMessage(message.toLowerCase());
    const userProfile = extractProfileFromHistory([...conversation_history, { role: 'user', content: message }]);
    
    // Générer la réponse
    const response = generateChatResponse(analysis, userProfile, message);
    
    // Si c'est une demande de recommandation, obtenir des vraies recommandations
    if (analysis.intent === 'recommendation' && userProfile.skin_type) {
      try {
        const recResponse = await axios.post('http://localhost:5003/api/recommend', {
          skin_type: userProfile.skin_type,
          concerns: userProfile.concerns || [],
          product_type: analysis.product_type
        }, { timeout: 10000 });
        
        if (recResponse.data.success && recResponse.data.recommendations.length > 0) {
          response.recommendations = recResponse.data.recommendations;
          response.recommendations_count = recResponse.data.count;
          
          // Améliorer la réponse avec les vraies recommandations
          response.response += `\n\nVoici mes recommandations personnalisées :\n`;
          recResponse.data.recommendations.slice(0, 3).forEach((rec, idx) => {
            response.response += `\n${idx + 1}. **${rec.name}** (${rec.brand})`;
            if (rec.description) {
              response.response += `\n   ${rec.description.substring(0, 80)}...`;
            }
          });
          
          if (recResponse.data.recommendations.length > 3) {
            response.response += `\n\n... et ${recResponse.data.recommendations.length - 3} autres produits.`;
          }
          
          response.response += `\n\nSouhaitez-vous plus de détails sur l'un de ces produits ?`;
        }
      } catch (recError) {
        console.log('⚠ Service de recommandation non disponible pour le chat');
      }
    }
    
    // Mettre à jour le profil utilisateur
    response.user_profile = {
      ...userProfile,
      ...(analysis.skin_type && { skin_type: analysis.skin_type }),
      ...(analysis.concerns.length > 0 && { concerns: [...new Set([...(userProfile.concerns || []), ...analysis.concerns])] }),
      ...(analysis.product_type && { preferred_product_type: analysis.product_type })
    };
    
    return res.json(response);
    
  } catch (error) {
    console.error('❌ Erreur chat amélioré:', error);
    return res.status(500).json({
      response: "Je suis désolée, je rencontre des difficultés techniques. Pouvez-vous réessayer ?",
      error: true,
      conversation_state: 'error'
    });
  }
});

// Fonctions d'analyse
function analyzeMessage(message) {
  const analysis = {
    intent: 'unknown',
    skin_type: null,
    concerns: [],
    product_type: null,
    confidence: 0.5
  };
  
  // Détection type de peau
  if (message.includes('peau grasse')) analysis.skin_type = 'oily';
  else if (message.includes('peau sèche')) analysis.skin_type = 'dry';
  else if (message.includes('peau mixte')) analysis.skin_type = 'combination';
  else if (message.includes('peau sensible')) analysis.skin_type = 'sensitive';
  else if (message.includes('peau normale')) analysis.skin_type = 'normal';
  
  // Détection préoccupations
  if (message.includes('acné') || message.includes('bouton')) analysis.concerns.push('acne');
  if (message.includes('ride') || message.includes('vieillissement')) analysis.concerns.push('aging');
  if (message.includes('sèche') || message.includes('déshydratation')) analysis.concerns.push('dryness');
  if (message.includes('brillant') || message.includes('sébum')) analysis.concerns.push('oiliness');
  if (message.includes('rougeur') || message.includes('irritation')) analysis.concerns.push('redness');
  if (message.includes('tache') || message.includes('pigmentation')) analysis.concerns.push('dark_spots');
  
  // Détection type de produit
  if (message.includes('nettoyant') || message.includes('cleanser')) analysis.product_type = 'cleanser';
  else if (message.includes('crème') || message.includes('hydratant') || message.includes('moisturizer')) analysis.product_type = 'moisturizer';
  else if (message.includes('sérum') || message.includes('serum')) analysis.product_type = 'serum';
  else if (message.includes('écran solaire') || message.includes('sunscreen') || message.includes('spf')) analysis.product_type = 'sunscreen';
  else if (message.includes('masque')) analysis.product_type = 'mask';
  else if (message.includes('tonique') || message.includes('toner')) analysis.product_type = 'toner';
  
  // Détection d'intention
  if (message.includes('bonjour') || message.includes('salut') || message.includes('hello')) {
    analysis.intent = 'greeting';
  } else if (message.includes('recommand') || message.includes('conseill') || message.includes('suggèr')) {
    analysis.intent = 'recommendation';
  } else if (message.includes('cherche') || message.includes('trouve') || message.includes('recherche')) {
    analysis.intent = 'search';
  } else if (analysis.skin_type || analysis.concerns.length > 0) {
    analysis.intent = 'skin_analysis';
  } else if (message.includes('merci') || message.includes('bye') || message.includes('au revoir')) {
    analysis.intent = 'closing';
  }
  
  // Calcul de la confiance
  if (analysis.skin_type) analysis.confidence += 0.2;
  if (analysis.concerns.length > 0) analysis.confidence += 0.1 * analysis.concerns.length;
  if (analysis.product_type) analysis.confidence += 0.1;
  analysis.confidence = Math.min(analysis.confidence, 0.95);
  
  return analysis;
}

function extractProfileFromHistory(history) {
  const profile = {
    skin_type: null,
    concerns: [],
    known_preferences: []
  };
  
  history.forEach(entry => {
    if (entry.role === 'user') {
      const analysis = analyzeMessage(entry.content.toLowerCase());
      if (analysis.skin_type && !profile.skin_type) profile.skin_type = analysis.skin_type;
      if (analysis.concerns.length > 0) {
        profile.concerns = [...new Set([...profile.concerns, ...analysis.concerns])];
      }
    }
  });
  
  return profile;
}

function generateChatResponse(analysis, userProfile, originalMessage) {
  let response = '';
  let conversation_state = 'continuing';
  let suggestions = [];
  
  switch (analysis.intent) {
    case 'greeting':
      response = `${CHAT_CONTEXT.greeting}\n\nPour commencer, pourriez-vous me décrire votre type de peau ?`;
      suggestions = ['Je suis nouvelle, comment ça marche ?', 'J\'ai la peau grasse', 'J\'ai la peau sèche'];
      conversation_state = 'greeting';
      break;
      
    case 'skin_analysis':
      if (analysis.skin_type) {
        const skinTypeFr = CHAT_CONTEXT.skin_types[analysis.skin_type];
        response = `Je vois que vous avez une ${skinTypeFr}. `;
        
        if (analysis.concerns.length > 0) {
          const concernsFr = analysis.concerns.map(c => CHAT_CONTEXT.concerns[c]).join(', ');
          response += `Vous mentionnez aussi : ${concernsFr}. `;
        }
        
        response += `Voulez-vous que je vous recommande des produits spécifiques pour vos besoins ?`;
        suggestions = ['Oui, recommandez-moi des produits', 'Quels types de produits ?', 'Non merci, juste des conseils'];
      } else if (analysis.concerns.length > 0) {
        const concernsFr = analysis.concerns.map(c => CHAT_CONTEXT.concerns[c]).join(', ');
        response = `Je comprends que vous êtes préoccupé(e) par : ${concernsFr}. Pour mieux vous aider, pourriez-vous me dire quel est votre type de peau ?`;
        suggestions = ['Peau grasse', 'Peau sèche', 'Peau mixte', 'Peau sensible'];
      }
      conversation_state = 'skin_analysis';
      break;
      
    case 'recommendation':
      if (userProfile.skin_type) {
        const skinTypeFr = CHAT_CONTEXT.skin_types[userProfile.skin_type];
        
        if (analysis.product_type) {
          const productTypeFr = CHAT_CONTEXT.product_types[analysis.product_type];
          response = `Parfait ! Je vais vous recommander des ${productTypeFr}s adaptés à votre ${skinTypeFr}`;
        } else {
          response = `Excellent ! Je vais vous trouver des produits adaptés à votre ${skinTypeFr}`;
        }
        
        if (userProfile.concerns.length > 0) {
          const concernsFr = userProfile.concerns.map(c => CHAT_CONTEXT.concerns[c]).join(', ');
          response += ` et qui ciblent : ${concernsFr}.`;
        } else {
          response += `.`;
        }
        
        // La réponse sera complétée avec les vraies recommandations
        conversation_state = 'providing_recommendations';
      } else {
        response = `Je serais ravie de vous recommander des produits ! Pour cela, j'ai besoin de connaître votre type de peau.`;
        suggestions = ['Peau grasse', 'Peau sèche', 'Peau mixte', 'Peau sensible', 'Je ne sais pas'];
        conversation_state = 'needs_skin_type';
      }
      break;
      
    case 'search':
      response = `Je vais rechercher des produits correspondant à votre demande.`;
      conversation_state = 'searching';
      break;
      
    case 'closing':
      response = `Merci d'avoir utilisé Lunéa ! N'hésitez pas à revenir si vous avez d'autres questions sur vos soins de la peau. À bientôt ! 👋`;
      conversation_state = 'closing';
      break;
      
    default:
      if (originalMessage.includes('?') && originalMessage.length < 100) {
        response = `C'est une excellente question ! En tant qu'assistante cosmétique, je peux vous aider avec :\n\n1. Identifier votre type de peau\n2. Recommander des produits adaptés\n3. Expliquer les ingrédients clés\n4. Proposer une routine de soins\n\nSur quel sujet souhaitez-vous en savoir plus ?`;
        suggestions = ['Comment identifier mon type de peau ?', 'Quels produits pour l\'acné ?', 'Routine du soir ?'];
      } else {
        response = `Je comprends que vous dites : "${originalMessage.substring(0, 50)}...". En tant qu'assistante spécialisée en soins de la peau, je peux vous aider à trouver les produits parfaits pour vos besoins spécifiques.`;
        suggestions = ['Comment commencer ?', 'J\'ai la peau grasse', 'Produits pour rides'];
      }
      conversation_state = 'clarification';
  }
  
  return {
    response: response.trim(),
    conversation_state: conversation_state,
    suggestions: suggestions,
    message_analysis: analysis,
    timestamp: new Date().toISOString()
  };
}

// Garder les routes existantes fonctionnelles
app.post('/api/chat/intelligent', async (req, res) => {
  try {
    const { message } = req.body;
    
    // Essayer le chat amélioré d'abord
    try {
      const chatResponse = await axios.post('http://localhost:5000/api/chat/enhanced', {
        message: message,
        conversation_history: []
      }, { timeout: 5000 });
      
      return res.json(chatResponse.data);
    } catch (chatError) {
      // Fallback à la logique existante
      console.log('⚠ Chat amélioré non disponible, fallback');
    }
    
    // Logique de fallback (similaire à avant)
    const lowerMessage = message.toLowerCase();
    let responseText = CHAT_CONTEXT.greeting;
    
    if (lowerMessage.includes('peau grasse')) {
      responseText = "Je vois que vous avez la peau grasse. Ce type de peau bénéficie de produits légers, non comédogènes et matifiants. Souffrez-vous d'acné, de brillance ou de pores dilatés ?";
    } else if (lowerMessage.includes('peau sèche')) {
      responseText = "Pour la peau sèche, je recommande des produits riches en agents hydratants comme l'acide hyaluronique et les céramides. Avez-vous des tiraillements ou des desquamations ?";
    } else if (lowerMessage.includes('recommand') || lowerMessage.includes('conseill')) {
      responseText = "Je serais ravie de vous recommander des produits ! Pour des suggestions personnalisées, pourriez-vous me décrire votre type de peau et vos préoccupations principales ?";
    } else if (lowerMessage.includes('merci') || lowerMessage.includes('bye')) {
      responseText = "Merci à vous ! N'hésitez pas à revenir si vous avez d'autres questions sur vos soins de la peau. Prenez soin de vous ! 🌸";
    }
    
    return res.json({
      response: responseText,
      detected_intent: 'fallback',
      routing: 'intelligent_fallback'
    });
    
  } catch (error) {
    console.error('❌ Erreur chat intelligent:', error);
    return res.status(500).json({
      response: "Je suis désolée, je rencontre des difficultés techniques. Pouvez-vous réessayer ?",
      error: true
    });
  }
});

// Routes existantes (à conserver)
app.post('/api/recommend', async (req, res) => {
  try {
    const response = await axios.post('http://localhost:5003/api/recommend', req.body, { 
      timeout: 10000 
    });
    return res.json(response.data);
  } catch (err) {
    console.error('Erreur API Recommandation:', err.message);
    return res.status(502).json({ 
      error: "Service de recommandation indisponible",
      fallback_response: "Notre système de recommandation est temporairement indisponible."
    });
  }
});

app.get('/api/search', async (req, res) => {
  try {
    const query = req.query.q;
    const response = await axios.get('http://localhost:5003/api/products/search', {
      params: { q: query },
      timeout: 10000
    });
    return res.json(response.data);
  } catch (err) {
    console.error('Erreur API Search:', err.message);
    return res.status(502).json({ 
      error: "Service de recherche indisponible",
      fallback_response: "La recherche est temporairement indisponible."
    });
  }
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'lunea-backend-enhanced',
    timestamp: new Date().toISOString(),
    features: {
      chat_enhanced: true,
      recommendations: true,
      search: true,
      svd_connected: true
    },
    endpoints: {
      chat_enhanced: 'POST /api/chat/enhanced',
      chat_intelligent: 'POST /api/chat/intelligent',
      recommend: 'POST /api/recommend',
      search: 'GET /api/search?q=...',
      health: 'GET /api/health',
      test: 'GET /api/test'
    }
  });
});

app.get('/api/test', (req, res) => {
  res.json({
    message: 'Lunéa AI - Backend Enhanced',
    version: '2.0.0',
    description: 'Système de recommandation cosmétique avec chatbot amélioré',
    demo_requests: [
      {
        endpoint: 'POST /api/chat/enhanced',
        body: { message: "Bonjour, j'ai la peau grasse avec de l'acné" },
        description: 'Chat amélioré avec analyse contextuelle'
      },
      {
        endpoint: 'POST /api/recommend',
        body: { skin_type: "oily", concerns: ["acne"], product_type: "cleanser" },
        description: 'Recommandations SVD personnalisées'
      },
      {
        endpoint: 'GET /api/search',
        query: '?q=crème',
        description: 'Recherche de produits'
      }
    ]
  });
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log('========================================');
  console.log('🌟 LUNÉA AI - BACKEND ENHANCED');
  console.log('========================================');
  console.log(`✅ Serveur démarré sur http://localhost:${PORT}`);
  console.log('\n🚀 NOUVELLES FONCTIONNALITÉS:');
  console.log('- 💬 Chat amélioré avec analyse contextuelle');
  console.log('- 🧠 Détection intelligente des besoins');
  console.log('- 🤝 Intégration complète avec SVD');
  console.log('- 💡 Suggestions contextuelles');
  console.log('\n📋 Endpoints principaux:');
  console.log('- POST /api/chat/enhanced    🌟 Chat amélioré (recommandé)');
  console.log('- POST /api/chat/intelligent 💬 Chat intelligent (legacy)');
  console.log('- POST /api/recommend        🎯 Recommandations SVD');
  console.log('- GET  /api/search?q=...     🔍 Recherche produits');
  console.log('- GET  /api/health           🩺 Vérification état');
  console.log('- GET  /api/test             🧪 Documentation API');
  console.log('\n🔗 Connecté à:');
  console.log('- API SVD: http://localhost:5003 ✅');
  console.log('========================================');
});