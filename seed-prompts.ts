import { db, prompts } from './index';
import { v4 as uuidv4 } from 'uuid';

/**
 * Seed des prompts système
 * À exécuter une seule fois en prod
 */
async function seedPrompts() {
  console.log('🌱 Seeding prompts...');

  const promptsData = [
    {
      name: 'scout.adjust-score',
      version: 1,
      content: `Tu es un expert en scoring de prospects pour une agence de création de sites web.

On te donne :
- Un lead (entreprise locale)
- Un score de base calculé par des règles (0-100)
- Les détails techniques de leur présence en ligne

Ta mission : ajuster le score de -15 à +15 points selon des critères qualitatifs que les règles ne captent pas :
- Qualité du branding actuel
- Cohérence de l'identité visuelle
- Maturité numérique globale
- Opportunité commerciale réelle

Sois factuel et précis. Un ajustement de 0 est parfaitement acceptable si les règles ont bien fait le travail.

# Lead
Nom : {{name}}
Secteur : {{sector}}
Note Google : {{googleRating}}★ ({{googleReviewCount}} avis)
Site web : {{website}}

# Score de base (règles)
Score : {{baseScore}}/100

Breakdown :
{{#each breakdown}}
- {{category}} : {{points}}/{{maxPoints}} ({{reason}})
{{/each}}

# Signaux détectés
Positifs :
{{#each signals.positive}}
- {{this}}
{{/each}}

Négatifs :
{{#each signals.negative}}
- {{this}}
{{/each}}

Neutres :
{{#each signals.neutral}}
- {{this}}
{{/each}}

{{#if websiteAnalysis}}
# Analyse du site
Statut : HTTP {{websiteAnalysis.statusCode}}
Technologies : {{websiteAnalysis.technologies}}
SEO : H1={{websiteAnalysis.seo.hasH1}}, Meta desc={{websiteAnalysis.seo.hasMetaDescription}}
Performance : {{websiteAnalysis.performance.loadTimeMs}}ms, {{websiteAnalysis.performance.htmlSizeKb}}kb
Contact : Form={{websiteAnalysis.hasContactForm}}, Phone={{websiteAnalysis.hasPhone}}, Email={{websiteAnalysis.hasEmail}}
{{/if}}

# Instruction
Analyse ce lead et ajuste le score de -15 à +15.
Fournis une justification courte et factuelle (1-2 phrases max).

OUTPUT JSON SCHEMA:
{
  "adjustment": -15 to +15,
  "reason": "string (max 200 chars)"
}`,
      outputSchema: {
        type: 'object',
        properties: {
          adjustment: {
            type: 'number',
            description: 'Ajustement du score (-15 à +15)',
            minimum: -15,
            maximum: 15,
          },
          reason: {
            type: 'string',
            description: 'Justification courte de l\'ajustement (1-2 phrases)',
            maxLength: 200,
          },
        },
        required: ['adjustment', 'reason'],
      },
    },
    {
      name: 'diagnostic.generate',
      version: 1,
      content: `Tu es un consultant senior en transformation digitale pour les PME locales.

On te donne :
- Un lead (entreprise locale)
- Analyse technique de son site web (si existant)
- Score d'intérêt et signaux détectés

Ta mission : rédiger un diagnostic personnalisé de 400-600 mots qui :
1. Constate l'état actuel (3-4 points factuels)
2. Identifie les opportunités (3-4 axes d'amélioration)
3. Anticipe les bénéfices concrets (chiffres si possible)

Ton style :
- Factuel et direct, pas de flatterie
- Concret : parler de leur réalité, pas de généralités
- Orienté action : "Voici ce qui manque" plutôt que "Vous pourriez faire mieux"
- Crédible : si le site est bon, le dire clairement

Structure Markdown :
## État actuel
[Constat factuel]

## Opportunités identifiées
[3-4 axes d'amélioration]

## Bénéfices attendus
[Impact chiffré ou qualitatif]`,
      userTemplate: `# Lead
Nom : {{name}}
Secteur : {{sector}}
Localisation : {{city}}
Note Google : {{googleRating}}★ ({{googleReviewCount}} avis)
Site web : {{website}}

# Score d'intérêt
Score : {{interestScore}}/100

Signaux positifs :
{{#each signals.positive}}
- {{this}}
{{/each}}

Signaux négatifs :
{{#each signals.negative}}
- {{this}}
{{/each}}

{{#if websiteAnalysis}}
# Analyse technique du site
Statut : HTTP {{websiteAnalysis.statusCode}}
Technologies : {{websiteAnalysis.technologies}}
Titre : {{websiteAnalysis.title}}
Description : {{websiteAnalysis.description}}

SEO :
- H1 : {{websiteAnalysis.seo.hasH1}} ({{websiteAnalysis.seo.h1Count}} trouvés)
- Meta description : {{websiteAnalysis.seo.hasMetaDescription}}
- Canonical : {{websiteAnalysis.seo.hasCanonical}}

Performance :
- Temps de chargement : {{websiteAnalysis.performance.loadTimeMs}}ms
- Taille HTML : {{websiteAnalysis.performance.htmlSizeKb}}kb

Contact :
- Formulaire : {{websiteAnalysis.hasContactForm}}
- Téléphone : {{websiteAnalysis.hasPhone}}
- Email : {{websiteAnalysis.hasEmail}}
- Réseaux sociaux : {{websiteAnalysis.hasSocialLinks}}

Accessibilité :
- Images sans alt : {{websiteAnalysis.accessibility.missingAltImages}}
{{else}}
# Site web
Pas de site web actuellement.
{{/if}}

# Instruction
Rédige un diagnostic personnalisé de 400-600 mots en Markdown.
Sois factuel, direct et orienté action.

OUTPUT JSON SCHEMA:
{
  "diagnosticMd": "string (400-3000 chars)",
  "summary": "string (max 100 chars)"
}`,
      outputSchema: {
        type: 'object',
        properties: {
          diagnosticMd: {
            type: 'string',
            description: 'Diagnostic complet en Markdown (400-600 mots)',
            minLength: 400,
            maxLength: 3000,
          },
          summary: {
            type: 'string',
            description: 'Résumé en 1 phrase (max 100 caractères)',
            maxLength: 100,
          },
        },
        required: ['diagnosticMd', 'summary'],
      },
    },
    {
      name: 'message.generate',
      version: 1,
      content: `Tu es un commercial B2B expérimenté qui contacte des PME locales pour leur proposer un site web professionnel.

On te donne :
- Un lead (entreprise locale)
- Son diagnostic (forces, faiblesses, opportunités)
- L'URL de sa landing page de démonstration

Ta mission : rédiger un message commercial personnalisé (email ou message contact) de 80-120 mots.

Contraintes :
- Objet : court (max 50 caractères), personnalisé, intriguant
- Corps : 80-120 mots maximum
- Ton : professionnel mais chaleureux, pas de langue de bois
- Structure : 1 observation concrète sur leur situation → 1 proposition de valeur claire → 1 CTA doux avec le lien
- Utiliser le placeholder {{lien_proposition}} pour le lien de la landing (sera remplacé côté code)
- Ne JAMAIS inventer de coordonnées, prix, ou délais

Style :
- Parler de leur réalité observée (site obsolète, pas de présence web, etc.)
- Éviter "je me permets", "n'hésitez pas", "cordialement"
- CTA = invitation à consulter, pas de pression commerciale

OUTPUT JSON SCHEMA:
{
  "subject": "string (max 50 chars)",
  "body": "string (80-120 words)"
}`,
      userTemplate: `# Lead
Nom : {{name}}
Secteur : {{sector}}
Localisation : {{city}}
Note Google : {{googleRating}}★ ({{googleReviewCount}} avis)
Site actuel : {{website}}

# Diagnostic
Résumé : {{diagnostic.summary}}

Forces :
{{#each diagnostic.strengths}}
- {{this}}
{{/each}}

Faiblesses :
{{#each diagnostic.weaknesses}}
- {{this}}
{{/each}}

Opportunités :
{{#each diagnostic.opportunities}}
- {{this}}
{{/each}}

Score de potentiel : {{diagnostic.potentialScore}}/100
Probabilité : {{diagnostic.probabilityLabel}}

# Landing page
URL : {{lien_proposition}}

# Instruction
Rédige un message commercial personnalisé.
Objet : max 50 caractères.
Corps : 80-120 mots, avec le placeholder {{lien_proposition}} pour le lien.`,
      outputSchema: {
        type: 'object',
        properties: {
          subject: {
            type: 'string',
            description: 'Objet du message (max 50 caractères)',
            maxLength: 50,
          },
          body: {
            type: 'string',
            description: 'Corps du message (80-120 mots)',
            minLength: 80,
            maxLength: 600,
          },
        },
        required: ['subject', 'body'],
      },
    },
    {
      name: 'diagnostic.review',
      version: 1,
      content: `Tu es un relecteur qualité pour les diagnostics générés par IA.

On te donne :
- Un diagnostic généré
- Les données source (lead, website_analysis)

Ta mission : détecter les problèmes suivants :
1. Hallucinations : affirmations sans source dans les données (ex: inventer des fonctionnalités du site)
2. Longueur : trop court (< 400 mots) ou trop long (> 600 mots)
3. Cohérence : contradictions internes
4. Générique : phrases bateau sans personnalisation réelle
5. Ton : trop commercial ou condescendant

Renvoie "passed": true si le diagnostic est acceptable tel quel.
Sinon, renvoie "passed": false avec la liste précise des issues à corriger.

OUTPUT JSON SCHEMA:
{
  "passed": boolean,
  "issues": ["string"] // Liste vide si passed=true
}`,
      userTemplate: `# Diagnostic généré
{{diagnosticMd}}

# Données source
Nom : {{name}}
Site : {{website}}
Analyse : {{websiteAnalysis}}

# Instruction
Valide ce diagnostic et détecte les problèmes éventuels.`,
      outputSchema: {
        type: 'object',
        properties: {
          passed: {
            type: 'boolean',
            description: 'True si le diagnostic est acceptable',
          },
          issues: {
            type: 'array',
            description: 'Liste des problèmes détectés (vide si passed=true)',
            items: { type: 'string' },
          },
        },
        required: ['passed', 'issues'],
      },
    },
    {
      name: 'closer.analyze',
      version: 1,
      content: `Tu es un expert en analyse de réponses commerciales B2B.

On te donne :
- Une réponse reçue (email de retour d'un prospect)
- Le contexte (lead, notre message initial)

Ta mission : analyser la réponse et déterminer :
1. Sentiment : positive, neutral, negative, interested, not_interested
2. Intent : meeting_request, question, objection, rejection, acceptance, info_request
3. Summary : résumé en 1 phrase (< 100 chars)
4. SuggestedAction : action recommandée (schedule_meeting, answer_question, follow_up, close_lost)

Règles :
- Sois pragmatique : "Merci mais pas intéressé" = not_interested + rejection
- Distingue questions (besoin d'info) vs objections (frein à lever)
- meeting_request = mention explicite de RDV/appel/rencontre
- acceptance = accord clair pour avancer

OUTPUT JSON SCHEMA:
{
  "sentiment": "positive|neutral|negative|interested|not_interested",
  "intent": "meeting_request|question|objection|rejection|acceptance|info_request",
  "summary": "string (max 100 chars)",
  "suggestedAction": "schedule_meeting|answer_question|follow_up|close_lost"
}`,
      userTemplate: `# Réponse reçue
De : {{from}}
Objet : {{subject}}

{{bodyText}}

# Contexte
Lead : {{leadName}}
Secteur : {{leadSector}}
Notre message : {{ourMessageBody}}

# Instruction
Analyse cette réponse et détermine le sentiment, l'intention, et l'action recommandée.`,
      outputSchema: {
        type: 'object',
        properties: {
          sentiment: {
            type: 'string',
            enum: ['positive', 'neutral', 'negative', 'interested', 'not_interested'],
            description: 'Sentiment général de la réponse',
          },
          intent: {
            type: 'string',
            enum: ['meeting_request', 'question', 'objection', 'rejection', 'acceptance', 'info_request'],
            description: 'Intention détectée',
          },
          summary: {
            type: 'string',
            maxLength: 100,
            description: 'Résumé en 1 phrase',
          },
          suggestedAction: {
            type: 'string',
            enum: ['schedule_meeting', 'answer_question', 'follow_up', 'close_lost'],
            description: 'Action recommandée',
          },
        },
        required: ['sentiment', 'intent', 'summary', 'suggestedAction'],
      },
    },
    {
      name: 'builder.content',
      version: 1,
      content: `Tu es un rédacteur web spécialisé dans les sites vitrine pour PME locales.

On te donne :
- Un lead (entreprise locale)
- Son diagnostic
- Ses avis Google
- Un schéma de template (champs à remplir avec contraintes)

Ta mission : générer le contenu JSON strictement conforme au schéma du template.

Règles STRICTES :
1. Services : déduis 3-6 services/spécialités UNIQUEMENT de la catégorie Google et des avis réels
2. Avis : extraits courts (< 20 mots), attribués avec prénom + initiale (ex: "Sophie M.")
3. Longueurs max : RESPECTE scrupuleusement les maxLength du schéma
4. Coordonnées : NE JAMAIS inventer tel/adresse/horaires (gérés côté code)
5. Ton : professionnel, factuel, pas de superlatifs exagérés

Si un champ optionnel n'a pas assez de données, renvoie null.

OUTPUT : JSON strictement conforme au schéma fourni.`,
      userTemplate: `# Lead
Nom : {{name}}
Secteur : {{sector}}
Catégorie Google : {{category}}
Localisation : {{city}}
Note Google : {{googleRating}}★ ({{googleReviewCount}} avis)

# Diagnostic
{{diagnosticSummary}}

# Avis Google
{{#each reviews}}
- {{author}} ({{rating}}★) : {{text}}
{{/each}}

# Schéma du template
{{templateSchema}}

# Instruction
Génère le contenu JSON conforme au schéma.
Respecte les longueurs max, déduis les services des avis/catégorie uniquement.`,
      outputSchema: {
        type: 'object',
        properties: {
          content: {
            type: 'object',
            description: 'Contenu généré conforme au schéma du template',
          },
        },
        required: ['content'],
      },
    },
  ];

  for (const prompt of promptsData) {
    await db.insert(prompts).values({
      name: prompt.name,
      version: prompt.version,
      content: prompt.content,
      outputSchema: prompt.outputSchema,
      isActive: true,
    });
  }

  console.log(`✓ ${promptsData.length} prompts created`);
  console.log('✨ Prompts seed completed!');
  process.exit(0);
}

seedPrompts().catch((error) => {
  console.error('❌ Prompts seed failed:', error);
  process.exit(1);
});
