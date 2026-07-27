/**
 * ProspectFinder - Outil de prospection pour créateurs de sites web
 * Trouve et classifie les prospects locaux selon leur potentiel
 */

// ============================================
// Configuration et État
// ============================================

const APP_CONFIG = {
    storageKeys: {
        apiKey: 'prospectfinder_api_key',
        favorites: 'prospectfinder_favorites',
        results: 'prospectfinder_results'
    },
    // Détection automatique du proxy local
    useProxy: window.location.hostname === 'localhost',
    proxyBase: '/api'
};

// Labels pour les niches (traduction API -> FR)
const NICHE_LABELS = {
    'plumber': 'Plombier',
    'electrician': 'Électricien',
    'painter': 'Peintre en bâtiment',
    'carpenter': 'Menuisier / Charpentier',
    'locksmith': 'Serrurier',
    'roofer': 'Couvreur',
    'mason': 'Maçon',
    'general_contractor': 'Rénovation',
    'hair_salon': 'Coiffeur',
    'beauty_salon': 'Institut de beauté',
    'spa': 'Spa / Bien-être',
    'physiotherapist': 'Kinésithérapeute',
    'dentist': 'Dentiste',
    'veterinary_care': 'Vétérinaire',
    'restaurant': 'Restaurant',
    'cafe': 'Café',
    'bakery': 'Boulangerie',
    'butcher': 'Boucherie',
    'florist': 'Fleuriste',
    'store': 'Commerce',
    'jewelry_store': 'Bijouterie',
    'clothing_store': 'Boutique vêtements',
    'furniture_store': 'Meubles',
    'pet_store': 'Animalerie',
    'lawyer': 'Avocat',
    'accountant': 'Comptable',
    'real_estate_agency': 'Immobilier',
    'insurance_agency': 'Assurance',
    'travel_agency': 'Agence de voyage',
    'car_repair': 'Garage auto',
    'car_dealer': 'Concessionnaire',
    'car_wash': 'Lavage auto',
    'moving_company': 'Déménagement'
};

// État de l'application
let appState = {
    apiKey: null,
    results: [],
    favorites: new Set(),
    currentFilter: 'all'
};

// ============================================
// Initialisation
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

function initializeApp() {
    // Charger les données sauvegardées
    loadSavedData();

    // Initialiser les écouteurs d'événements
    initEventListeners();

    // Vérifier si une clé API est configurée
    checkApiKey();

    // Mettre à jour l'affichage
    updateUI();
}

function loadSavedData() {
    // Charger la clé API
    appState.apiKey = localStorage.getItem(APP_CONFIG.storageKeys.apiKey);

    // Charger les favoris
    const savedFavorites = localStorage.getItem(APP_CONFIG.storageKeys.favorites);
    if (savedFavorites) {
        appState.favorites = new Set(JSON.parse(savedFavorites));
    }

    // Charger les derniers résultats
    const savedResults = localStorage.getItem(APP_CONFIG.storageKeys.results);
    if (savedResults) {
        appState.results = JSON.parse(savedResults);
    }
}

function saveFavorites() {
    localStorage.setItem(
        APP_CONFIG.storageKeys.favorites,
        JSON.stringify([...appState.favorites])
    );
}

function saveResults() {
    localStorage.setItem(
        APP_CONFIG.storageKeys.results,
        JSON.stringify(appState.results)
    );
}

// ============================================
// Écouteurs d'événements
// ============================================

function initEventListeners() {
    // Formulaire de recherche
    document.getElementById('search-form').addEventListener('submit', handleSearch);

    // Slider de rayon
    const radiusSlider = document.getElementById('radius');
    radiusSlider.addEventListener('input', (e) => {
        document.getElementById('radius-value').textContent = e.target.value;
    });

    // Boutons de configuration API
    document.getElementById('btn-config-api').addEventListener('click', openApiModal);
    document.getElementById('modal-close').addEventListener('click', closeApiModal);
    document.getElementById('btn-cancel-api').addEventListener('click', closeApiModal);
    document.getElementById('btn-save-api').addEventListener('click', saveApiKey);

    // Fermer modal en cliquant sur l'overlay
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', () => {
            closeApiModal();
            closeDetailModal();
            closeSiteGeneratorModal();
        });
    });

    // Modal génération de site
    document.getElementById('site-gen-close').addEventListener('click', closeSiteGeneratorModal);
    document.getElementById('btn-cancel-site-gen').addEventListener('click', closeSiteGeneratorModal);
    document.getElementById('btn-generate-site-prompt').addEventListener('click', handleGenerateSitePrompt);

    // Fermer modal détail
    document.getElementById('detail-close').addEventListener('click', closeDetailModal);

    // Filtres de résultats
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            appState.currentFilter = e.target.dataset.filter;
            renderResults();
        });
    });

    // Export CSV
    document.getElementById('btn-export').addEventListener('click', exportToCSV);

    // Navigation
    document.getElementById('nav-results').addEventListener('click', (e) => {
        e.preventDefault();
        if (appState.results.length > 0) {
            document.getElementById('results-section').style.display = 'block';
            document.getElementById('results-section').scrollIntoView({ behavior: 'smooth' });
        }
    });
}

// ============================================
// Gestion de l'API
// ============================================

function checkApiKey() {
    const apiNotice = document.getElementById('api-notice');
    if (appState.apiKey) {
        apiNotice.style.display = 'none';
    } else {
        apiNotice.style.display = 'block';
    }
}

function openApiModal() {
    document.getElementById('modal-api').classList.add('active');
    if (appState.apiKey) {
        document.getElementById('api-key').value = appState.apiKey;
    }
}

function closeApiModal() {
    document.getElementById('modal-api').classList.remove('active');
}

function saveApiKey() {
    const apiKey = document.getElementById('api-key').value.trim();
    if (apiKey) {
        appState.apiKey = apiKey;
        localStorage.setItem(APP_CONFIG.storageKeys.apiKey, apiKey);
        checkApiKey();
        closeApiModal();
        showNotification('Clé API enregistrée avec succès', 'success');
    } else {
        showNotification('Veuillez entrer une clé API valide', 'error');
    }
}

// ============================================
// Recherche et API Google Places
// ============================================

async function handleSearch(e) {
    e.preventDefault();

    // Vérifier la clé API
    if (!appState.apiKey) {
        openApiModal();
        return;
    }

    // Récupérer les valeurs du formulaire
    const niche = document.getElementById('niche').value;
    const location = document.getElementById('location').value;
    const radius = document.getElementById('radius').value;
    const maxResults = document.getElementById('max-results').value;
    const emailRequired = document.getElementById('email-required').checked;

    if (!niche || !location) {
        showNotification('Veuillez remplir tous les champs obligatoires', 'error');
        return;
    }

    // Afficher la section résultats et le loading
    showLoading(true);

    try {
        // Étape 1: Géocoder la ville
        const coordinates = await geocodeLocation(location);

        if (!coordinates) {
            throw new Error('Impossible de trouver cette localisation');
        }

        // Étape 2: Rechercher les commerces
        const places = await searchPlaces(niche, coordinates, radius * 1000, maxResults, emailRequired);

        // Étape 3: Enrichir et classifier les résultats
        const prospects = await processProspects(places, niche, emailRequired);

        // Sauvegarder et afficher
        appState.results = prospects;
        saveResults();
        updateUI();
        renderResults();

        showNotification(`${prospects.length} prospects trouvés`, 'success');

    } catch (error) {
        console.error('Erreur de recherche:', error);
        showNotification(error.message || 'Erreur lors de la recherche', 'error');
        showEmptyState();
    } finally {
        showLoading(false);
    }
}

async function geocodeLocation(address) {
    let apiUrl;

    if (APP_CONFIG.useProxy) {
        apiUrl = `${APP_CONFIG.proxyBase}/geocode?address=${encodeURIComponent(address)}&key=${appState.apiKey}`;
    } else {
        apiUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${appState.apiKey}`;
    }

    const response = await fetch(apiUrl);
    const data = await response.json();

    if (data.status === 'OK' && data.results.length > 0) {
        return data.results[0].geometry.location;
    }

    return null;
}

async function searchPlaces(type, location, radius, maxResults, emailRequired = false) {
    const allPlaces = [];
    let nextPageToken = null;

    // L'API retourne max 20 résultats par page, donc on peut avoir besoin de paginer
    do {
        let apiUrl;
        const params = new URLSearchParams({
            location: `${location.lat},${location.lng}`,
            radius: radius,
            type: type,
            key: appState.apiKey
        });

        if (nextPageToken) {
            params.append('pagetoken', nextPageToken);
            // Google demande un délai avant d'utiliser le token
            await new Promise(resolve => setTimeout(resolve, 2000));
        }

        if (APP_CONFIG.useProxy) {
            apiUrl = `${APP_CONFIG.proxyBase}/places/nearbysearch/json?${params.toString()}`;
        } else {
            apiUrl = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?${params.toString()}`;
        }

        try {
            const response = await fetch(apiUrl);
            const data = await response.json();

            if (data.status === 'OK' || data.status === 'ZERO_RESULTS') {
                allPlaces.push(...(data.results || []));
                nextPageToken = data.next_page_token;
            } else if (data.status === 'REQUEST_DENIED') {
                throw new Error('Clé API invalide ou restrictions non configurées');
            } else {
                throw new Error(`Erreur API: ${data.status}`);
            }
        } catch (fetchError) {
            // En cas d'erreur CORS, utiliser des données de démonstration
            console.warn('Erreur fetch (probablement CORS), utilisation de données de démo');
            return generateDemoData(type, location, parseInt(maxResults), emailRequired);
        }

    } while (nextPageToken && allPlaces.length < maxResults);

    return allPlaces.slice(0, maxResults);
}

async function getPlaceDetails(placeId) {
    if (!placeId || placeId.startsWith('prospect_')) {
        return null; // Données de démo
    }

    let apiUrl;
    const params = new URLSearchParams({
        place_id: placeId,
        fields: 'formatted_phone_number,website,editorial_summary,email',
        key: appState.apiKey
    });

    if (APP_CONFIG.useProxy) {
        apiUrl = `${APP_CONFIG.proxyBase}/places/details/json?${params.toString()}`;
    } else {
        apiUrl = `https://maps.googleapis.com/maps/api/place/details/json?${params.toString()}`;
    }

    try {
        const response = await fetch(apiUrl);
        const data = await response.json();

        if (data.status === 'OK') {
            return data.result;
        }
    } catch (error) {
        console.warn('Erreur lors de la récupération des détails:', error);
    }

    return null;
}

async function analyzeWebsitePerformance(url) {
    if (!url || !appState.apiKey) {
        return null;
    }

    try {
        // Utiliser l'API PageSpeed Insights
        const apiUrl = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&key=${appState.apiKey}&category=PERFORMANCE&category=ACCESSIBILITY&category=SEO&strategy=MOBILE`;

        const response = await fetch(apiUrl);
        const data = await response.json();

        if (data.lighthouseResult) {
            const lighthouse = data.lighthouseResult;
            const audits = lighthouse.audits;

            return {
                scores: {
                    performance: Math.round(lighthouse.categories.performance.score * 100),
                    accessibility: Math.round(lighthouse.categories.accessibility.score * 100),
                    seo: Math.round(lighthouse.categories.seo.score * 100)
                },
                metrics: {
                    firstContentfulPaint: audits['first-contentful-paint']?.displayValue || 'N/A',
                    speedIndex: audits['speed-index']?.displayValue || 'N/A',
                    largestContentfulPaint: audits['largest-contentful-paint']?.displayValue || 'N/A',
                    totalBlockingTime: audits['total-blocking-time']?.displayValue || 'N/A',
                    cumulativeLayoutShift: audits['cumulative-layout-shift']?.displayValue || 'N/A'
                },
                issues: {
                    seo: extractIssues(audits, ['meta-description', 'document-title', 'crawlable-anchors', 'canonical']),
                    accessibility: extractIssues(audits, ['image-alt', 'color-contrast', 'aria-roles']),
                    performance: extractIssues(audits, ['unused-css-rules', 'unminified-css', 'unminified-javascript', 'uses-optimized-images'])
                },
                screenshot: lighthouse.fullPageScreenshot?.screenshot?.data || null
            };
        }
    } catch (error) {
        console.warn('Erreur lors de l\'analyse PageSpeed:', error);
    }

    return null;
}

function extractIssues(audits, auditIds) {
    const issues = [];
    for (const id of auditIds) {
        if (audits[id] && audits[id].score !== null && audits[id].score < 1) {
            issues.push({
                id: id,
                title: audits[id].title,
                description: audits[id].description,
                score: Math.round(audits[id].score * 100)
            });
        }
    }
    return issues;
}

// ============================================
// Traitement et Classification des Prospects
// ============================================

async function processProspects(places, niche, emailRequired = false) {
    const prospects = [];

    for (const place of places) {
        // Récupérer les détails complets pour avoir l'email
        const details = await getPlaceDetails(place.place_id);

        const prospect = {
            id: place.place_id || generateId(),
            name: place.name,
            address: place.vicinity || place.formatted_address || 'Adresse non disponible',
            phone: place.formatted_phone_number || details?.formatted_phone_number || null,
            website: place.website || details?.website || null,
            email: details?.email || place.email || null,
            rating: place.rating || null,
            reviewCount: place.user_ratings_total || 0,
            types: place.types || [],
            niche: niche,
            nicheLabel: NICHE_LABELS[niche] || niche,
            location: place.geometry?.location || null,
            photos: place.photos || [],
            openNow: place.opening_hours?.open_now || null,
            websiteAnalysis: null // Sera chargé à la demande dans la modal
        };

        // Si l'email est requis et que le prospect n'en a pas, on passe au suivant
        if (emailRequired && !prospect.email) {
            continue;
        }

        // Classifier le prospect
        const classification = classifyProspect(prospect);
        prospect.category = classification.category;
        prospect.score = classification.score;
        prospect.criteria = classification.criteria;

        prospects.push(prospect);
    }

    // Trier par score (meilleurs en premier)
    prospects.sort((a, b) => b.score - a.score);

    return prospects;
}

function classifyProspect(prospect) {
    let score = 50; // Score de base
    const criteria = [];

    // Critère 1: Présence d'un site web (MAJEUR)
    if (!prospect.website) {
        score += 30;
        criteria.push({
            type: 'positive',
            icon: 'fa-globe',
            text: 'Pas de site web détecté'
        });
    } else {
        score -= 20;
        criteria.push({
            type: 'negative',
            icon: 'fa-globe',
            text: 'A déjà un site web'
        });
    }

    // Critère 2: Nombre d'avis
    if (prospect.reviewCount === 0) {
        score += 10;
        criteria.push({
            type: 'positive',
            icon: 'fa-comment',
            text: 'Aucun avis - Faible présence en ligne'
        });
    } else if (prospect.reviewCount < 10) {
        score += 5;
        criteria.push({
            type: 'neutral',
            icon: 'fa-comment',
            text: 'Peu d\'avis - Présence limitée'
        });
    } else if (prospect.reviewCount > 50) {
        score -= 5;
        criteria.push({
            type: 'neutral',
            icon: 'fa-comment',
            text: 'Beaucoup d\'avis - Activité établie'
        });
    }

    // Critère 3: Note moyenne
    if (prospect.rating && prospect.rating >= 4.0) {
        score += 10;
        criteria.push({
            type: 'positive',
            icon: 'fa-star',
            text: `Bonne réputation (${prospect.rating}/5)`
        });
    } else if (prospect.rating && prospect.rating < 3.5) {
        score += 5;
        criteria.push({
            type: 'neutral',
            icon: 'fa-star',
            text: 'Peut améliorer son image'
        });
    }

    // Critère 4: Téléphone disponible
    if (prospect.phone) {
        score += 5;
        criteria.push({
            type: 'positive',
            icon: 'fa-phone',
            text: 'Contact téléphonique disponible'
        });
    }

    // Critère 5: Secteur d'activité favorable
    const highPotentialNiches = [
        'plumber', 'electrician', 'general_contractor', 'roofer',
        'hair_salon', 'beauty_salon', 'restaurant', 'bakery'
    ];

    if (highPotentialNiches.includes(prospect.niche)) {
        score += 5;
        criteria.push({
            type: 'positive',
            icon: 'fa-briefcase',
            text: 'Secteur à fort potentiel digital'
        });
    }

    // Normaliser le score entre 0 et 100
    score = Math.max(0, Math.min(100, score));

    // Déterminer la catégorie
    let category;
    if (score >= 70) {
        category = 'hot';
    } else if (score >= 45) {
        category = 'warm';
    } else {
        category = 'cold';
    }

    return { score, category, criteria };
}

// ============================================
// Données de démonstration (pour éviter les problèmes CORS)
// ============================================

function generateDemoData(niche, location, count, emailRequired = false) {
    const demoNames = {
        'plumber': ['Plomberie Martin', 'ABC Plomberie', 'Plombier Express', 'Ets Dupont Plomberie', 'Plomberie Services Plus', 'SOS Plombier', 'Artisan Plombier Pro'],
        'electrician': ['Électricité Générale', 'Élec Pro Services', 'Artisan Électricien', 'Flash Électricité', 'Électricien Express'],
        'hair_salon': ['Salon Coiffure Élégance', 'L\'Atelier Coiffure', 'Style & Beauté', 'Coiff\'Hair', 'Le Salon de Marie'],
        'beauty_salon': ['Institut Beauté Nature', 'Espace Bien-Être', 'Beauty Center', 'L\'Institut de Sophie'],
        'restaurant': ['Le Petit Bistrot', 'Restaurant du Lac', 'La Table Gourmande', 'Chez Marcel', 'L\'Auberge du Coin'],
        'bakery': ['Boulangerie Artisanale', 'Au Pain Doré', 'La Mie Câline', 'Boulangerie Pâtisserie Martin'],
        'car_repair': ['Garage Central', 'Auto Service Plus', 'Mécanique Générale', 'Garage du Centre'],
        'dentist': ['Dr. Martin - Dentiste', 'Cabinet Dentaire du Centre', 'Clinique Dentaire Moderne'],
        'general_contractor': ['Rénovation Habitat', 'Travaux & Co', 'Artisan Rénovation', 'Multi-Services BTP']
    };

    const defaultNames = ['Entreprise Locale', 'Commerce du Centre', 'Artisan Pro', 'Services Plus', 'Expert Local'];
    const names = demoNames[niche] || defaultNames;

    const streets = ['rue du Commerce', 'avenue de la République', 'place du Marché', 'boulevard Victor Hugo', 'rue des Artisans', 'rue Principale'];

    const demoPlaces = [];

    for (let i = 0; i < count; i++) {
        const hasWebsite = Math.random() > 0.6; // 40% ont un site
        const hasEmail = emailRequired ? true : Math.random() > 0.5; // Si email requis, tous en ont, sinon 50%
        const rating = (3 + Math.random() * 2).toFixed(1);
        const reviewCount = Math.floor(Math.random() * 80);
        const businessName = names[i % names.length] + (i >= names.length ? ` ${Math.floor(i / names.length) + 1}` : '');

        demoPlaces.push({
            place_id: generateId(),
            name: businessName,
            vicinity: `${Math.floor(Math.random() * 100) + 1} ${streets[Math.floor(Math.random() * streets.length)]}`,
            formatted_phone_number: Math.random() > 0.3 ? `0${Math.floor(Math.random() * 9) + 1} ${String(Math.floor(Math.random() * 100)).padStart(2, '0')} ${String(Math.floor(Math.random() * 100)).padStart(2, '0')} ${String(Math.floor(Math.random() * 100)).padStart(2, '0')} ${String(Math.floor(Math.random() * 100)).padStart(2, '0')}` : null,
            website: hasWebsite ? `https://www.example-${i}.com` : null,
            email: hasEmail ? `contact@${businessName.toLowerCase().replace(/[^a-z0-9]/g, '')}.fr` : null,
            rating: parseFloat(rating),
            user_ratings_total: reviewCount,
            types: [niche],
            geometry: { location: location },
            opening_hours: { open_now: Math.random() > 0.3 }
        });
    }

    return demoPlaces;
}

function generateId() {
    return 'prospect_' + Math.random().toString(36).slice(2, 11);
}

// ============================================
// Affichage des résultats
// ============================================

function renderResults() {
    const grid = document.getElementById('results-grid');
    const emptyState = document.getElementById('empty-state');

    // Filtrer les résultats selon le filtre actif
    let filteredResults = appState.results;
    if (appState.currentFilter !== 'all') {
        filteredResults = appState.results.filter(p => p.category === appState.currentFilter);
    }

    if (filteredResults.length === 0) {
        grid.innerHTML = '';
        emptyState.style.display = 'block';
        return;
    }

    emptyState.style.display = 'none';

    // Générer les cartes
    grid.innerHTML = filteredResults.map((prospect, index) => createProspectCard(prospect, index)).join('');

    // Ajouter les écouteurs d'événements aux cartes
    grid.querySelectorAll('.prospect-card').forEach(card => {
        const id = card.dataset.id;

        card.querySelector('.btn-detail').addEventListener('click', () => openDetailModal(id));
        card.querySelector('.btn-favorite').addEventListener('click', (e) => toggleFavorite(id, e.currentTarget));
    });
}

function createProspectCard(prospect, index) {
    const categoryLabels = {
        'hot': 'Chaud',
        'warm': 'Tiède',
        'cold': 'Froid'
    };

    const categoryIcons = {
        'hot': 'fa-fire',
        'warm': 'fa-sun',
        'cold': 'fa-snowflake'
    };

    const isFavorite = appState.favorites.has(prospect.id);

    // Créer les indicateurs visuels (max 3)
    const indicators = prospect.criteria.slice(0, 3).map(c => `
        <span class="indicator ${c.type}">
            <i class="fas ${c.icon}"></i>
            ${c.text.length > 25 ? c.text.substring(0, 25) + '...' : c.text}
        </span>
    `).join('');

    return `
        <div class="prospect-card ${prospect.category}" data-id="${prospect.id}" style="animation-delay: ${index * 0.05}s">
            <div class="card-header">
                <div class="card-info">
                    <h3>${escapeHtml(prospect.name)}</h3>
                    <span class="category">${prospect.nicheLabel}</span>
                </div>
                <span class="card-badge ${prospect.category}">
                    <i class="fas ${categoryIcons[prospect.category]}"></i>
                    ${categoryLabels[prospect.category]}
                </span>
            </div>

            <div class="card-body">
                <div class="card-detail">
                    <i class="fas fa-map-marker-alt"></i>
                    <span>${escapeHtml(prospect.address)}</span>
                </div>

                ${prospect.phone ? `
                <div class="card-detail">
                    <i class="fas fa-phone"></i>
                    <a href="tel:${prospect.phone}">${prospect.phone}</a>
                </div>
                ` : ''}

                ${prospect.email ? `
                <div class="card-detail">
                    <i class="fas fa-envelope"></i>
                    <a href="mailto:${prospect.email}">${prospect.email}</a>
                </div>
                ` : ''}

                ${prospect.website ? `
                <div class="card-detail">
                    <i class="fas fa-globe"></i>
                    <a href="${prospect.website}" target="_blank">Voir le site</a>
                </div>
                ` : `
                <div class="card-detail">
                    <i class="fas fa-globe"></i>
                    <span style="color: var(--success)">Pas de site web</span>
                </div>
                `}

                ${prospect.rating ? `
                <div class="card-detail">
                    <i class="fas fa-star"></i>
                    <span>${prospect.rating}/5 (${prospect.reviewCount} avis)</span>
                </div>
                ` : ''}

                <div class="card-indicators">
                    ${indicators}
                </div>
            </div>

            <div class="card-actions">
                <button class="btn-favorite ${isFavorite ? 'favorited' : ''}">
                    <i class="fas fa-star"></i>
                    ${isFavorite ? 'Favori' : 'Ajouter aux favoris'}
                </button>
                <button class="btn-detail">
                    <i class="fas fa-eye"></i>
                    Détails
                </button>
            </div>
        </div>
    `;
}

// ============================================
// Modal Détail
// ============================================

function openDetailModal(prospectId) {
    const prospect = appState.results.find(p => p.id === prospectId);
    if (!prospect) return;

    const modal = document.getElementById('modal-detail');
    const nameEl = document.getElementById('detail-name');
    const bodyEl = document.getElementById('detail-body');

    nameEl.innerHTML = escapeHtml(prospect.name);

    const categoryLabels = {
        'hot': 'Prospect Chaud - Forte probabilité de conversion',
        'warm': 'Prospect Tiède - Potentiel intéressant',
        'cold': 'Prospect Froid - Conversion difficile'
    };

    bodyEl.innerHTML = `
        <div class="detail-section">
            <h4>Classification</h4>
            <div class="detail-item" style="background: var(--${prospect.category}-bg); color: var(--${prospect.category});">
                <i class="fas fa-${prospect.category === 'hot' ? 'fire' : prospect.category === 'warm' ? 'sun' : 'snowflake'}"></i>
                <span>${categoryLabels[prospect.category]}</span>
            </div>
            <p style="margin-top: var(--space-sm); font-size: 0.875rem; color: var(--text-secondary);">
                Score de potentiel: <strong>${prospect.score}/100</strong>
            </p>
            <div class="score-bar">
                <div class="score-fill ${prospect.category}" style="width: ${prospect.score}%"></div>
            </div>
        </div>

        <div class="detail-section">
            <h4>Informations de contact</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <i class="fas fa-map-marker-alt"></i>
                    <span>${escapeHtml(prospect.address)}</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-briefcase"></i>
                    <span>${prospect.nicheLabel}</span>
                </div>
                ${prospect.phone ? `
                <div class="detail-item">
                    <i class="fas fa-phone"></i>
                    <a href="tel:${prospect.phone}">${prospect.phone}</a>
                </div>
                ` : `
                <div class="detail-item">
                    <i class="fas fa-phone"></i>
                    <span style="color: var(--text-muted)">Non disponible</span>
                </div>
                `}
                ${prospect.email ? `
                <div class="detail-item">
                    <i class="fas fa-envelope"></i>
                    <a href="mailto:${prospect.email}">${prospect.email}</a>
                </div>
                ` : `
                <div class="detail-item">
                    <i class="fas fa-envelope"></i>
                    <span style="color: var(--text-muted)">Non disponible</span>
                </div>
                `}
                <div class="detail-item">
                    <i class="fas fa-globe"></i>
                    ${prospect.website
                        ? `<a href="${prospect.website}" target="_blank">Visiter le site</a>`
                        : '<span style="color: var(--success)">Pas de site web</span>'
                    }
                </div>
            </div>
        </div>

        ${prospect.rating ? `
        <div class="detail-section">
            <h4>Réputation en ligne</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <i class="fas fa-star"></i>
                    <span>Note: ${prospect.rating}/5</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-comment"></i>
                    <span>${prospect.reviewCount} avis</span>
                </div>
            </div>
        </div>
        ` : ''}

        <div class="detail-section">
            <h4>Critères d'évaluation</h4>
            <div class="criteria-list">
                ${prospect.criteria.map(c => `
                    <div class="criteria-item ${c.type}">
                        <i class="fas ${c.icon}"></i>
                        <span>${c.text}</span>
                    </div>
                `).join('')}
            </div>
        </div>

        <div class="detail-section">
            <h4>Conseils de prospection</h4>
            <div style="background: var(--bg-tertiary); padding: var(--space-md); border-radius: var(--radius-md); font-size: 0.875rem; color: var(--text-secondary);">
                ${getProspectingTips(prospect)}
            </div>
        </div>

        <div class="prompt-actions">
            <button class="btn-prompt btn-prompt-prospection" id="btn-prompt-prospection">
                <i class="fas fa-envelope"></i>
                Prompt Prospection
            </button>
            <button class="btn-prompt btn-prompt-site" id="btn-prompt-site">
                <i class="fas fa-code"></i>
                Prompt Creation Site
            </button>
        </div>
    `;

    modal.classList.add('active');

    // Ajouter les event listeners pour les boutons
    document.getElementById('btn-prompt-prospection').addEventListener('click', () => {
        copyPromptToClipboard(prospectId);
    });

    document.getElementById('btn-prompt-site').addEventListener('click', () => {
        closeDetailModal();
        openSiteGeneratorModal(prospectId);
    });
}

function closeDetailModal() {
    document.getElementById('modal-detail').classList.remove('active');
}

function getProspectingTips(prospect) {
    const tips = [];

    if (!prospect.website) {
        tips.push('✓ <strong>Point d\'accroche principal:</strong> Ce commerce n\'a pas de site web. Proposez un site vitrine pour améliorer sa visibilité locale.');
    }

    if (prospect.rating && prospect.rating >= 4) {
        tips.push('✓ Mettez en avant ses bonnes notes pour créer une page "Témoignages" attractive.');
    }

    if (prospect.reviewCount < 10) {
        tips.push('✓ Proposez d\'intégrer Google Reviews sur le site pour encourager les avis.');
    }

    if (prospect.phone) {
        tips.push('✓ Privilégiez un appel téléphonique direct pour une approche personnalisée.');
    }

    if (['restaurant', 'bakery', 'cafe'].includes(prospect.niche)) {
        tips.push('✓ Proposez une intégration de menu en ligne et de réservation.');
    }

    if (['plumber', 'electrician', 'general_contractor'].includes(prospect.niche)) {
        tips.push('✓ Mettez en avant le formulaire de demande de devis et les zones d\'intervention.');
    }

    if (['hair_salon', 'beauty_salon', 'spa'].includes(prospect.niche)) {
        tips.push('✓ Proposez un système de réservation en ligne et une galerie de réalisations.');
    }

    if (tips.length === 0) {
        tips.push('✓ Adoptez une approche personnalisée basée sur le secteur d\'activité.');
    }

    return tips.join('<br><br>');
}

// ============================================
// Favoris
// ============================================

function toggleFavorite(prospectId, button) {
    if (appState.favorites.has(prospectId)) {
        appState.favorites.delete(prospectId);
        button.classList.remove('favorited');
        button.innerHTML = '<i class="fas fa-star"></i> Ajouter aux favoris';
    } else {
        appState.favorites.add(prospectId);
        button.classList.add('favorited');
        button.innerHTML = '<i class="fas fa-star"></i> Favori';
    }
    saveFavorites();
}

// ============================================
// Export CSV
// ============================================

function exportToCSV() {
    if (appState.results.length === 0) {
        showNotification('Aucun résultat à exporter', 'error');
        return;
    }

    const headers = ['Nom', 'Catégorie', 'Score', 'Adresse', 'Téléphone', 'Email', 'Site Web', 'Note', 'Nombre d\'avis', 'Secteur'];

    const rows = appState.results.map(p => [
        `"${p.name}"`,
        p.category === 'hot' ? 'Chaud' : p.category === 'warm' ? 'Tiède' : 'Froid',
        p.score,
        `"${p.address}"`,
        p.phone || '',
        p.email || '',
        p.website || 'Non',
        p.rating || '',
        p.reviewCount,
        p.nicheLabel
    ]);

    const csvContent = [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');

    // Créer et télécharger le fichier
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `prospects_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();

    showNotification('Export CSV téléchargé', 'success');
}

// ============================================
// UI Helpers
// ============================================

function updateUI() {
    // Mettre à jour le compteur de résultats
    document.getElementById('results-count').textContent = appState.results.length;

    // Mettre à jour les statistiques
    const stats = {
        hot: appState.results.filter(p => p.category === 'hot').length,
        warm: appState.results.filter(p => p.category === 'warm').length,
        cold: appState.results.filter(p => p.category === 'cold').length
    };

    document.getElementById('stat-hot').textContent = stats.hot;
    document.getElementById('stat-warm').textContent = stats.warm;
    document.getElementById('stat-cold').textContent = stats.cold;

    // Activer/désactiver le bouton d'export
    document.getElementById('btn-export').disabled = appState.results.length === 0;

    // Afficher la section résultats si des résultats existent
    if (appState.results.length > 0) {
        document.getElementById('results-section').style.display = 'block';
        renderResults();
    }
}

function showLoading(show) {
    const resultsSection = document.getElementById('results-section');
    const loadingState = document.getElementById('loading-state');
    const resultsGrid = document.getElementById('results-grid');
    const emptyState = document.getElementById('empty-state');

    resultsSection.style.display = 'block';

    if (show) {
        loadingState.style.display = 'flex';
        resultsGrid.style.display = 'none';
        emptyState.style.display = 'none';
    } else {
        loadingState.style.display = 'none';
        resultsGrid.style.display = 'grid';
    }
}

function showEmptyState() {
    document.getElementById('results-grid').style.display = 'none';
    document.getElementById('empty-state').style.display = 'block';
}

function showNotification(message, type = 'info') {
    // Créer une notification toast simple
    const existing = document.querySelector('.toast-notification');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `toast-notification toast-${type}`;
    toast.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
        <span>${message}</span>
    `;

    // Styles inline pour la notification
    Object.assign(toast.style, {
        position: 'fixed',
        bottom: '100px',
        right: '20px',
        background: type === 'success' ? 'var(--success)' : type === 'error' ? 'var(--danger)' : 'var(--primary)',
        color: 'white',
        padding: '12px 20px',
        borderRadius: '8px',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        fontSize: '14px',
        fontWeight: '500',
        boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
        zIndex: '9999',
        animation: 'slideIn 0.3s ease'
    });

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Ajouter les animations pour les toasts
const styleSheet = document.createElement('style');
styleSheet.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(styleSheet);

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ============================================
// Génération de Prompt pour IA
// ============================================

function getCompetitorStats(prospect) {
    // Calculer les stats des concurrents dans les résultats actuels
    const sameNiche = appState.results.filter(p => p.niche === prospect.niche && p.id !== prospect.id);
    const withWebsite = sameNiche.filter(p => p.website);
    const withoutWebsite = sameNiche.filter(p => !p.website);
    const avgRating = sameNiche.length > 0
        ? (sameNiche.reduce((sum, p) => sum + (p.rating || 0), 0) / sameNiche.filter(p => p.rating).length).toFixed(1)
        : null;
    const avgReviews = sameNiche.length > 0
        ? Math.round(sameNiche.reduce((sum, p) => sum + (p.reviewCount || 0), 0) / sameNiche.length)
        : null;

    return {
        total: sameNiche.length,
        withWebsite: withWebsite.length,
        withoutWebsite: withoutWebsite.length,
        percentWithWebsite: sameNiche.length > 0 ? Math.round((withWebsite.length / sameNiche.length) * 100) : 0,
        avgRating: avgRating,
        avgReviews: avgReviews
    };
}

function generateDiagnosticPrompt(prospect, websiteAnalysis) {
    const hasWebsite = !!prospect.website;
    const competitors = getCompetitorStats(prospect);

    let prompt = `Tu es un consultant senior en transformation digitale pour les PME locales.

On te donne :
- Un lead (entreprise locale)
${hasWebsite ? '- Analyse technique de son site web' : ''}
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
[Impact chiffré ou qualitatif]

---

# Lead
Nom : ${prospect.name}
Secteur : ${prospect.nicheLabel}
Adresse : ${prospect.address}
Note Google : ${prospect.rating ? prospect.rating + '★' : 'Non disponible'} (${prospect.reviewCount} avis)
Site web : ${prospect.website || 'Aucun'}
${prospect.email ? 'Email : ' + prospect.email : ''}
${prospect.phone ? 'Téléphone : ' + prospect.phone : ''}

# Score d'intérêt
Score : ${prospect.score}/100
Catégorie : ${prospect.category === 'hot' ? 'Prospect Chaud - Forte probabilité' : prospect.category === 'warm' ? 'Prospect Tiède - Potentiel intéressant' : 'Prospect Froid - Conversion difficile'}

# Contexte concurrentiel (même secteur, même zone)
${competitors.total > 0 ? `- ${competitors.total} autres ${prospect.nicheLabel.toLowerCase()}s identifiés dans la zone
- ${competitors.withWebsite} ont un site web (${competitors.percentWithWebsite}%)
- ${competitors.withoutWebsite} n'ont pas de site web
${competitors.avgRating ? `- Note moyenne du secteur : ${competitors.avgRating}/5` : ''}
${competitors.avgReviews !== null ? `- Nombre moyen d'avis : ${competitors.avgReviews}` : ''}` : 'Aucun concurrent direct identifié dans cette recherche.'}

Signaux positifs :
${prospect.criteria.filter(c => c.type === 'positive').map(c => `- ${c.text}`).join('\n')}

Signaux négatifs :
${prospect.criteria.filter(c => c.type === 'negative').map(c => `- ${c.text}`).join('\n')}

Signaux neutres :
${prospect.criteria.filter(c => c.type === 'neutral').map(c => `- ${c.text}`).join('\n')}
`;

    if (hasWebsite && websiteAnalysis) {
        prompt += `
# Analyse technique du site
Performance : ${websiteAnalysis.scores.performance}/100
Accessibilité : ${websiteAnalysis.scores.accessibility}/100
SEO : ${websiteAnalysis.scores.seo}/100

Métriques :
- First Contentful Paint : ${websiteAnalysis.metrics.firstContentfulPaint}
- Speed Index : ${websiteAnalysis.metrics.speedIndex}
- Largest Contentful Paint : ${websiteAnalysis.metrics.largestContentfulPaint}
- Total Blocking Time : ${websiteAnalysis.metrics.totalBlockingTime}
- Cumulative Layout Shift : ${websiteAnalysis.metrics.cumulativeLayoutShift}

Problèmes SEO détectés :
${websiteAnalysis.issues.seo.length > 0 ? websiteAnalysis.issues.seo.map(i => `- ${i.title} (Score: ${i.score}/100)`).join('\n') : '- Aucun problème majeur'}

Problèmes d'accessibilité :
${websiteAnalysis.issues.accessibility.length > 0 ? websiteAnalysis.issues.accessibility.map(i => `- ${i.title} (Score: ${i.score}/100)`).join('\n') : '- Aucun problème majeur'}

Problèmes de performance :
${websiteAnalysis.issues.performance.length > 0 ? websiteAnalysis.issues.performance.map(i => `- ${i.title} (Score: ${i.score}/100)`).join('\n') : '- Aucun problème majeur'}
`;
    } else if (!hasWebsite) {
        prompt += `
# Site web
Pas de site web actuellement.
`;
    }

    prompt += `
# Instruction Partie 1 : Diagnostic
Rédige un diagnostic personnalisé de 400-600 mots en Markdown.
Sois factuel, direct et orienté action.

# Instruction Partie 2 : Email de Prospection
Après le diagnostic, rédige un email commercial personnalisé pour proposer mes services de création de site web.

Contraintes pour l'email :
- Objet : court (max 50 caractères), personnalisé, intriguant
- Corps : 80-150 mots maximum
- Ton : professionnel mais chaleureux, pas de langue de bois
- Structure :
  1. Observation concrète sur leur situation actuelle
  2. Proposition de valeur claire et personnalisée
  3. Call-to-action doux (invitation à échanger, pas de pression)
- Utiliser les informations du diagnostic pour personnaliser
- Ne JAMAIS inventer de prix, délais ou coordonnées
- Éviter : "je me permets", "n'hésitez pas", "cordialement"
- Signer simplement avec un prénom (à adapter selon le contexte)

Format de l'email :
---
**OBJET:** [Objet personnalisé max 50 caractères]

**CORPS:**
[Email personnalisé 80-150 mots]

Bien à vous,
[Prénom]
---
`;

    return prompt;
}

// ============================================
// Modal Génération de Site
// ============================================

let currentSiteGenProspectId = null;

function openSiteGeneratorModal(prospectId) {
    const prospect = appState.results.find(p => p.id === prospectId);
    if (!prospect) return;

    currentSiteGenProspectId = prospectId;

    const modal = document.getElementById('modal-site-generator');
    document.getElementById('site-gen-prospect-name').textContent = prospect.name;

    // Reset le formulaire
    document.getElementById('client-brief').value = '';
    document.querySelector('input[name="brief-type"][value="complete"]').checked = true;
    document.querySelector('input[name="stack-type"][value="static"]').checked = true;

    modal.classList.add('active');
}

function closeSiteGeneratorModal() {
    document.getElementById('modal-site-generator').classList.remove('active');
    currentSiteGenProspectId = null;
}

function generateSitePrompt(prospect, briefType, stackType, clientBrief, options) {
    const competitors = getCompetitorStats(prospect);

    const briefTypeLabels = {
        'complete': 'Cahier des charges complet fourni',
        'notes': 'Notes de RDV - informations partielles',
        'vague': 'Brief vague - necessite des choix par defaut'
    };

    const stackInstructions = stackType === 'static' ? `
## Stack technique : HTML/CSS/JS (Site statique)

Structure de fichiers a generer :
\`\`\`
/
├── index.html
├── css/
│   └── styles.css
├── js/
│   └── main.js
├── images/
│   └── (placeholders)
└── pages/
    └── (autres pages si necessaire)
\`\`\`

Consignes techniques :
- HTML5 semantique (header, main, footer, nav, section, article)
- CSS moderne (Flexbox, Grid, variables CSS)
- JavaScript vanilla, pas de framework
- Mobile-first, responsive design
- Animations CSS subtiles pour l'UX
- Optimise pour le chargement (images lazy-load, CSS/JS minifiables)
` : `
## Stack technique : WordPress (Theme custom)

Structure du theme a generer :
\`\`\`
/theme-name/
├── style.css (avec header WordPress)
├── functions.php
├── index.php
├── header.php
├── footer.php
├── front-page.php
├── page.php
├── single.php
├── archive.php
├── 404.php
├── searchform.php
├── sidebar.php
├── template-parts/
│   ├── content.php
│   └── content-none.php
├── inc/
│   ├── customizer.php
│   └── template-functions.php
├── assets/
│   ├── css/
│   │   └── main.css
│   └── js/
│       └── main.js
└── screenshot.png (description)
\`\`\`

Consignes techniques :
- Theme WordPress from scratch, pas de theme parent
- Utiliser les hooks WordPress (wp_enqueue_scripts, after_setup_theme, etc.)
- Customizer API pour les options editables
- Support des blocs Gutenberg
- Menus et widgets configurables
- Traduction-ready (fonctions __() et _e())
- Securite : escaping, nonces, sanitization
`;

    let prompt = `Tu es un developpeur web senior specialise dans la creation de sites pour les PME locales.

# Mission
Generer le code complet d'un site web pour ce client, pret a etre deploye.

# Client
Nom : ${prospect.name}
Secteur : ${prospect.nicheLabel}
Adresse : ${prospect.address}
${prospect.phone ? 'Telephone : ' + prospect.phone : ''}
${prospect.email ? 'Email : ' + prospect.email : ''}
${prospect.website ? 'Site actuel : ' + prospect.website + ' (a remplacer/ameliorer)' : 'Pas de site existant'}

# Contexte du secteur
${competitors.total > 0 ? `- ${competitors.total} concurrents dans la zone
- ${competitors.percentWithWebsite}% ont un site web
${competitors.avgRating ? `- Note moyenne du secteur : ${competitors.avgRating}/5` : ''}` : 'Premier de son secteur a avoir un site dans la zone - avantage competitif !'}

${stackInstructions}

# Type de brief : ${briefTypeLabels[briefType]}

# Brief client
${clientBrief || 'Aucun brief fourni - utilise les bonnes pratiques du secteur ' + prospect.nicheLabel + ' pour proposer une structure de site adaptee.'}

# Options demandees
${options.responsive ? '- Design responsive (mobile, tablette, desktop)' : ''}
${options.seo ? '- Optimisation SEO (meta tags, structure, schema.org)' : ''}
${options.form ? '- Formulaire de contact fonctionnel' : ''}
${options.analytics ? '- Integration Google Analytics' : ''}

# Instructions de generation

${briefType === 'vague' ? `
IMPORTANT : Le brief est vague. Tu dois :
1. Proposer une structure de pages logique pour un ${prospect.nicheLabel}
2. Faire des choix de design coherents avec le secteur
3. Creer du contenu placeholder realiste
4. Expliquer tes choix en commentaires
` : briefType === 'notes' ? `
Le brief contient des notes partielles. Tu dois :
1. Completer les informations manquantes avec des choix pertinents
2. Signaler en commentaire les elements a valider avec le client
` : `
Le cahier des charges est complet. Suis-le fidelement.
`}

## Format de sortie

Pour chaque fichier :
1. Affiche le chemin du fichier
2. Affiche le code complet
3. Ajoute des commentaires explicatifs pour les parties importantes

Commence par index.html (ou front-page.php pour WordPress), puis enchaine avec les autres fichiers dans l'ordre logique.

## Style et bonnes pratiques du secteur ${prospect.nicheLabel}

${getSectorStyleGuide(prospect.niche)}
`;

    return prompt;
}

function getSectorStyleGuide(niche) {
    const guides = {
        'plumber': `- Couleurs : bleu (confiance), blanc (proprete)
- Hero avec numero de telephone bien visible (urgences)
- Section "Interventions" avec icones
- Zone d'intervention sur carte
- Formulaire de demande de devis rapide`,

        'electrician': `- Couleurs : jaune/orange (energie), bleu fonce (professionnalisme)
- Mise en avant des certifications (Qualifelec, etc.)
- Services residentiels vs professionnels
- Galerie de realisations
- Contact d'urgence visible`,

        'hair_salon': `- Couleurs : elegantes, souvent noir/or ou pastels
- Galerie de coiffures/realisations importante
- Tarifs clairs et structures
- Systeme de reservation en ligne ou lien vers outil externe
- Presentation de l'equipe avec photos`,

        'beauty_salon': `- Ambiance zen, couleurs douces (rose, beige, vert d'eau)
- Liste des soins avec descriptions
- Tarifs et forfaits
- Photos de l'institut
- Avis clients mis en avant`,

        'restaurant': `- Photos appetissantes en hero
- Menu du jour / carte accessible facilement
- Horaires et reservation
- Localisation avec carte
- Ambiance du lieu en photos`,

        'bakery': `- Couleurs chaudes (beige, marron, dore)
- Photos des produits
- Horaires d'ouverture importants
- Commandes speciales (gateaux, etc.)
- Histoire/tradition de la boulangerie`,

        'general_contractor': `- Photos de chantiers avant/apres
- Liste des corps de metier
- Zones d'intervention
- Demande de devis detaillee
- Certifications et assurances`,

        'dentist': `- Couleurs : blanc, bleu clair (medical, proprete)
- Liste des soins proposes
- Presentation du cabinet et de l'equipe
- Prise de RDV en ligne
- Informations pratiques (mutuelle, acces)`,

        'car_repair': `- Mise en avant des services (revision, reparation, CT)
- Marques prises en charge
- Demande de devis
- Horaires et acces
- Certifications constructeur`,

        'real_estate_agency': `- Recherche de biens integree ou lien vers portails
- Estimation gratuite mise en avant
- Biens a la une
- Presentation des agents
- Guides acheteur/vendeur`
    };

    return guides[niche] || `- Design professionnel et moderne
- Coordonnees bien visibles
- Presentation des services
- Formulaire de contact
- Temoignages clients`;
}

async function handleGenerateSitePrompt() {
    if (!currentSiteGenProspectId) return;

    const prospect = appState.results.find(p => p.id === currentSiteGenProspectId);
    if (!prospect) return;

    const button = document.getElementById('btn-generate-site-prompt');
    const originalText = button.innerHTML;
    button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generation...';
    button.disabled = true;

    try {
        // Récupérer les valeurs du formulaire
        const briefType = document.querySelector('input[name="brief-type"]:checked').value;
        const stackType = document.querySelector('input[name="stack-type"]:checked').value;
        const clientBrief = document.getElementById('client-brief').value.trim();

        const options = {
            responsive: document.getElementById('opt-responsive').checked,
            seo: document.getElementById('opt-seo').checked,
            form: document.getElementById('opt-form').checked,
            analytics: document.getElementById('opt-analytics').checked
        };

        // Générer le prompt
        const prompt = generateSitePrompt(prospect, briefType, stackType, clientBrief, options);

        // Copier dans le presse-papiers
        await navigator.clipboard.writeText(prompt);

        // Feedback visuel
        button.innerHTML = '<i class="fas fa-check"></i> Copie !';
        showNotification('Prompt de creation de site copie dans le presse-papiers', 'success');

        setTimeout(() => {
            button.innerHTML = originalText;
            button.disabled = false;
            closeSiteGeneratorModal();
        }, 1500);

    } catch (error) {
        console.error('Erreur lors de la generation du prompt:', error);
        showNotification('Erreur lors de la generation du prompt', 'error');
        button.innerHTML = originalText;
        button.disabled = false;
    }
}

async function copyPromptToClipboard(prospectId) {
    const prospect = appState.results.find(p => p.id === prospectId);
    if (!prospect) return;

    // Afficher un indicateur de chargement
    const button = document.getElementById('btn-prompt-prospection');
    const originalText = button.innerHTML;
    button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyse...';
    button.disabled = true;

    try {
        // Analyser le site si présent
        let websiteAnalysis = null;
        if (prospect.website) {
            websiteAnalysis = await analyzeWebsitePerformance(prospect.website);
        }

        // Générer le prompt
        const prompt = generateDiagnosticPrompt(prospect, websiteAnalysis);

        // Copier dans le presse-papiers
        await navigator.clipboard.writeText(prompt);

        // Feedback visuel
        button.innerHTML = '<i class="fas fa-check"></i> Copie !';
        showNotification('Prompt de prospection copie dans le presse-papiers', 'success');

        setTimeout(() => {
            button.innerHTML = originalText;
            button.disabled = false;
        }, 2000);

    } catch (error) {
        console.error('Erreur lors de la copie:', error);
        showNotification('Erreur lors de la generation du prompt', 'error');
        button.innerHTML = originalText;
        button.disabled = false;
    }
}
