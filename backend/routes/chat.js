const fs = require('fs');
const path = require('path');
const axios = require('axios');

let products = [];
try {
  products = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/products_lunea.json'), 'utf-8'));
} catch (e) { products = []; }

const sessions = {};

const normalize = (t = '') => t.toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

// 200+ synonymes et fautes courantes
const dict = {
  peau: ['po', 'peaux'],
  grasse: ['gras', 'grasse', 'brille', 'brillance', 'huileuse', 'sebum', 'luisant', 'oil'],
  seche: ['sech', 'sec', 'seche', 'tiraille', 'desséchée', 'déshydratée', 'gercée'],
  mixte: ['mixte', 'mixt', 'combinée', 'zone t', 'tzone'],
  normale: ['normale', 'normal', 'équilibrée'],
  acne: ['acne', 'acné', 'acnée', 'acee', 'bouton', 'boutons', 'imperfection', 'point noir'],
  rougeur: ['rouge', 'rougeurs', 'irritation', 'eczéma', 'rosacée', 'couperose'],
  pore: ['pore', 'pores', 'pore dilaté', 'trou', 'visible'],
  age: ['ans', 'an', 'âge', 'age'],
  oui: ['oui', 'ouais', 'ok', 'yes', 'y', 'svp', 'stp', 'j’ai', 'un peu', 'peux', 'peut'],
  non: ['non', 'pas', 'aucun', 'rien']
};

const expand = (text) => {
  let expanded = text;
  Object.keys(dict).forEach(key => {
    dict[key].forEach(word => {
      expanded = expanded.replace(new RegExp(word, 'gi'), key);
    });
  });
  return expanded;
};

// Fonction asynchrone pour détecter l'intention et obtenir des détails
async function detectIntent(message) {
  try {
    const response = await axios.post('http://localhost:5002/predict', {
      message: message
    }, { timeout: 2000 });
    return {
      intent: response.data.intent || 'unknown',
      confidence: response.data.confidence || 0,
      message_analyzed: response.data.message || message
    };
  } catch (e) {
    console.log('Intent service unavailable, using keyword fallback');
    return {
      intent: 'unknown',
      confidence: 0,
      message_analyzed: message
    };
  }
}

// Fonction pour analyser et adapter les questions selon le contexte détecté
async function generateSmartQuestion(message, session, intentData) {
  const text = expand(normalize(message));
  const intent = intentData.intent;
  const confidence = intentData.confidence;

  // Si confiance faible, utiliser analyse locale
  if (confidence < 0.6) {
    if (text.includes('acné') || text.includes('bouton')) {
      intentData.intent = 'skin_concern';
      intentData.confidence = 0.8;
    } else if (text.includes('grasse') || text.includes('huileux')) {
      intentData.intent = 'skin_type';
      intentData.confidence = 0.8;
    }
  }

  // Logique de génération de questions intelligentes selon l'intention détectée
  switch (intentData.intent) {
    case 'skin_concern':
      if (text.includes('acné')) {
        return {
          question: "Vous avez des problèmes d'acné. Peux-tu préciser le type ?\n\n→ léger (quelques boutons)\n→ modéré (plusieurs boutons)\n→ sévère (acné importante)",
          step: 'acne_severity',
          context: 'acne'
        };
      } else if (text.includes('rides') || text.includes('vieilliss')) {
        return {
          question: "Pour les rides, tu aimerais ?\n\n→ les prévenir\n→ les atténuer\n→ une routine anti-âge complète",
          step: 'aging_goal',
          context: 'anti-aging'
        };
      } else if (text.includes('rougeurs') || text.includes('irritation')) {
        return {
          question: "Les rougeurs concernent quelle partie ?\n\n→ visage entier\n→ joues/rosacée\n→ zones sensibles",
          step: 'redness_area',
          context: 'redness'
        };
      } else {
        return {
          question: "Quelle est ta principale préoccupation ?\n\n→ acné/imperfections\n→ rides/vieillissement\n→ rougeurs/irritations\n→ pores dilatés",
          step: 'primary_concern',
          context: 'general'
        };
      }

    case 'skin_type':
      if (text.includes('grasse') || session.step === 'confirm_oily') {
        return {
          question: "Peau grasse → as-tu aussi ?\n\n→ de l'acné\n→ des pores dilatés\n→ juste une peau qui brille",
          step: 'oily_specifics',
          context: 'oily',
          profile: { skin_type: 'grasse' }
        };
      } else if (text.includes('sèche') || session.step === 'confirm_dry') {
        return {
          question: "Peau sèche → quels signes ?\n\n→ tiraillements\n→ peau qui pèle\n→ inconfort constant",
          step: 'dry_symptoms',
          context: 'dry',
          profile: { skin_type: 'sèche' }
        };
      } else {
        return {
          question: "Peux-tu me décrire ta peau ?\n\n→ grasse (brillante, luisante)\n→ sèche (tiraillements, manque d'hydratation)\n→ mixte (zone T grasse, joues sèches)\n→ normale (équilibrée, pas de problèmes particuliers)",
          step: 'skin_type_initial',
          context: 'identification'
        };
      }

    case 'recommendation':
      return {
        question: "Tu recherches des recommandations. Précise-moi :\n\n→ type de peau (pour commencer)\n→ problème spécifique (acné, rides...)\n→ type de produit (nettoyant, crème...)",
        step: 'recommendation_focus',
        context: 'advice'
      };

    case 'fifty_plus':
    case 'age':
      return {
        question: "À quel âge ranges-tu ta catégorie actuelle ?\n\n→ 15-25 ans (peaux jeunes/imperfections)\n→ 26-35 ans (rides débutantes/hydratation)\n→ 36+ ans (anti-âge/expressivité)",
        step: 'age_range',
        context: 'age-group'
      };

    default:
      // Mode conversationnel standard si pas de contexte spécifique
      if (!session.step || session.step === 'welcome') {
        return {
          question: "Salut ! Je suis Lunéa, ton experte beauté. Commençons par identifier ta peau :\n\nElle est plutôt ?\n\n→ grasse (brillante, acné)\n→ sèche (tiraillements, manque d'eau)\n→ mixte (zone T grasse, joues sèches)\n→ sensible (rougeurs, irritations faciles)",
          step: 'welcome_questions',
          context: 'initial'
        };
      }
  }

  return {
    question: "Peux-tu me parler de ta peau ou de tes préoccupations pour que je t'aide mieux ?",
    step: 'clarification_needed',
    context: 'unknown'
  };
}

// Fonction pour analyser la réponse avec ML et règles locales
async function analyzeResponse(message, step) {
  const text = expand(normalize(message));
  let intent = await detectIntent(message); // Utiliser ML pour comprendre l'intention

  console.log(`Step: ${step}, Intent: ${intent}, Message: "${message}"`);

  // Analyse spécifique selon l'étape
  if (step === 'skin') {
    // Mots-clés directs
    if (text.includes('grasse')) return { skin: 'grasse', confidence: 0.9 };
    if (text.includes('seche')) return { skin: 'sèche', confidence: 0.9 };
    if (text.includes('mixte')) return { skin: 'mixte', confidence: 0.9 };
    if (text.includes('normale')) return { skin: 'normale', confidence: 0.9 };

    // Si intent est 'skin_type', analyser le contenu
    if (intent === 'skin_type' || intent === 'recommendation') {
      if (text.includes('brill') || text.includes('luisant') || text.includes('huile') || text.includes('gras')) {
        return { skin: 'grasse', confidence: 0.8 };
      }
      if (text.includes('tiraill') || text.includes('dessech') || text.includes('sec')) {
        return { skin: 'sèche', confidence: 0.8 };
      }
      if (text.includes('zone t') || text.includes('combin')) {
        return { skin: 'mixte', confidence: 0.8 };
      }
    }

    return null; // Pas reconnu
  }

  if (step === 'age') {
    const ageMatch = text.match(/\d+/);
    if (ageMatch) {
      const age = parseInt(ageMatch[0]);
      return { age: age, confidence: 0.9 };
    }
    return null;
  }

  if (step === 'acne' || step === 'rougeurs' || step === 'pores') {
    if (text.includes('oui')) return { answer: true, confidence: 0.9 };
    if (text.includes('non')) return { answer: false, confidence: 0.9 };
    return null;
  }

  return null;
}

module.exports = async (req, res) => {
  const { message = '', sessionId = '1' } = req.body;
  let session = sessions[sessionId] || { step: 'welcome', profile: {} };

  let reply = '';
  let recommendations = [];

  try {
    const text = expand(normalize(message));

    // Détecter l'intention dès le départ
    const intentData = await detectIntent(message);

    console.log(`[SESSION ${sessionId}] Step: ${session.step}, Intent: ${intentData.intent} (${intentData.confidence}), Message: "${message}"`);

    // Étape d'accueil ou première interaction
    if (session.step === 'welcome' || !session.step) {
      const smartQuestion = await generateSmartQuestion(message, session, intentData);
      reply = smartQuestion.question;
      session.step = smartQuestion.step;

      // Enregistrer le contexte détecté
      session.context = smartQuestion.context;
      if (smartQuestion.profile) {
        session.profile = { ...session.profile, ...smartQuestion.profile };
      }
    }

    // Questions contextuelles selon l'étape précédente
    else if (session.step === 'acne_severity') {
      if (text.includes('léger') || text.includes('quelques') || text.includes('peu')) {
        session.profile.acne = 'mild';
        session.profile.concerns = ['acne'];
        reply = "Acné légère notée ! Quel âge as-tu pour adapter les produits ? (15-25, 26-35, 35+)";
        session.step = 'age_following_acne';
      } else if (text.includes('modéré') || text.includes('plusieurs')) {
        session.profile.acne = 'moderate';
        session.profile.concerns = ['acne'];
        reply = "Acné modérée. Quel type de peau autrement ? (grasse/sèche/mixte)";
        session.step = 'skin_for_acne';
      } else if (text.includes('sévère') || text.includes('importante')) {
        session.profile.acne = 'severe';
        session.profile.concerns = ['acne', 'inflammation'];
        reply = "Pour les cas d'acné importante, il faudra des soins dermatologiques.\n\nQuel âge as-tu pour commencer ?";
        session.step = 'age_for_severe_acne';
      } else {
        reply = "Peux-tu préciser ton niveau d'acné ?\n\n→ léger (quelques boutons occasionnels)\n→ modéré (plusieurs boutons réguliers)\n→ sévère (acné développée/chronique)";
      }
    }

    else if (session.step === 'aging_goal') {
      if (text.includes('prévenir')) {
        session.profile.goal = 'prevention';
        session.profile.age_group = 'young';
        reply = "Prévention anti-rides ! Quel type de peau as-tu ?";
        session.step = 'skin_for_antiaging';
      } else if (text.includes('atténuer')) {
        session.profile.goal = 'treatment';
        session.profile.age_group = 'middle';
        reply = "Traitement des rides actuelles. Quel âge approximatif ?";
        session.step = 'confirm_aging_age';
      } else if (text.includes('complète')) {
        session.profile.goal = 'complete';
        session.profile.age_group = 'mature';
        reply = "Routine anti-âge complète ! Quel type de peau ?";
        session.step = 'skin_complete_aging';
      } else {
        reply = "Pour les rides, tu préfères :\n\n→ les prévenir (peaux jeunes)\n→ les atténuer (lignes d'expression)\n→ une routine complète (sévere)";
      }
    }

    else if (session.step === 'skin_type_initial') {
      // Analyser la réponse à la question initiale de type de peau
      const analysis = await analyzeResponse(message, 'skin');
      if (analysis && analysis.skin) {
        session.profile.skin_type = analysis.skin;
        reply = `Peau ${analysis.skin} identifiée !\n\nQuelle préoccupation principale ?\n\n→ acné/imperfections\n→ hydratation\n→ signes de l'âge\n→ pores visibles`;
        session.step = 'concern_after_skin';
      } else {
        // Reposer la question avec plus de clarté
        const smartQuestion = await generateSmartQuestion(message, session, { intent: 'skin_type', confidence: 0.6 });
        reply = smartQuestion.question;
      }
    }

    else if (session.step === 'concern_after_skin') {
      if (text.includes('acné') || text.includes('imperfection')) {
        session.profile.concerns = ['acne'];
        reply = "Concentration sur les imperfections ! Voici mes recommandations :";

        // Générer des recommandations immédiates
        recommendations = products
          .filter(p =>
            p.skin.includes(session.profile.skin_type) &&
            (p.skin.some(s => s.includes('acné')) || p.type.toLowerCase().includes('traitement'))
          )
          .slice(0, 3);

        session.step = 'done';
      } else if (text.includes('hydratation')) {
        session.profile.concerns = ['hydration'];
        reply = "Focus hydratation. Quel âge as-tu pour affiner ?";
        session.step = 'age_for_hydration';
      } else {
        reply = "Compris ! Quel âge as-tu pour compléter le profil ?";
        session.step = 'age_general';
      }
    }

    // Nouvel étape pour l'âge après identification d'acné
    else if (session.step === 'age_following_acne') {
      const ageMatch = text.match(/\d+/);
      if (ageMatch) {
        const age = parseInt(ageMatch[0]);
        session.profile.age = age;
        reply = "Parfait ! Voici mes recommandations anti-acné pour toi :";

        recommendations = products
          .filter(p =>
            (p.skin.some(s => s.includes('acné')) ||
             p.ingredients.toLowerCase().includes('salicyl')) &&
            (age < 25 ? p.type.toLowerCase().includes('jeune') ||
                        p.name.toLowerCase().includes('young') : true)
          )
          .slice(0, 3);

        session.step = 'done';
      } else {
        reply = "Quel âge as-tu environ ? (donne un nombre)";
      }
    }

    // État terminé avec recommandations
    else if (session.step === 'done') {
      reply = `Merci pour ta participation !\n\nTu as un profil ${session.profile.skin_type || 'personnalisé'} avec des préoccupations en ${session.profile.concerns ? session.profile.concerns.join('/') : 'soins générales'}.\n\nVeux-tu découvrir d'autres produits ? (oui/non)`;
      if (text.includes('oui') || text.includes('de nouveaux')) {
        session = { step: 'welcome', profile: {} };
        reply = "Super ! Quels autres produits t'intéressent ?";
      }
    }

    // Fallback générique
    else {
      const smartQuestion = await generateSmartQuestion(message, session, intentData);
      reply = smartQuestion.question;
      session.step = smartQuestion.step;
    }

    sessions[sessionId] = session;
    setTimeout(() => res.json({ response: reply, recommendations }), 800);

  } catch (error) {
    console.error('Erreur dans chat intelligent:', error);
    res.status(500).json({
      response: "Désolée, j'ai eu un problème technique. Peux-tu reformuler ta question ?",
      recommendations: []
    });
  }
};
