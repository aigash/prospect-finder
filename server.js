/**
 * ProspectFinder - Serveur Proxy
 * Contourne les restrictions CORS pour l'API Google Places
 *
 * Usage: node server.js
 * L'application sera accessible sur http://localhost:3000
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 3000;

// Types MIME pour les fichiers statiques
const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;

    // Headers CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // Preflight request
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // Proxy pour l'API Google Places
    if (pathname.startsWith('/api/places/')) {
        const endpoint = pathname.replace('/api/places/', '');
        const queryString = url.parse(req.url).query || '';
        const googleUrl = `https://maps.googleapis.com/maps/api/place/${endpoint}?${queryString}`;

        console.log(`[PROXY] ${endpoint} -> ${googleUrl}`);

        try {
            const data = await fetchExternal(googleUrl);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(data);
        } catch (error) {
            console.error('[PROXY ERROR]', error.message);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: error.message }));
        }
        return;
    }

    // Proxy pour l'API Geocoding
    if (pathname.startsWith('/api/geocode')) {
        const queryString = url.parse(req.url).query || '';
        const googleUrl = `https://maps.googleapis.com/maps/api/geocode/json?${queryString}`;

        console.log(`[PROXY] geocode -> ${googleUrl}`);

        try {
            const data = await fetchExternal(googleUrl);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(data);
        } catch (error) {
            console.error('[PROXY ERROR]', error.message);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: error.message }));
        }
        return;
    }

    // Servir les fichiers statiques
    let filePath = pathname === '/' ? '/index.html' : pathname;
    filePath = path.join(__dirname, filePath);

    const extname = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[extname] || 'application/octet-stream';

    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 - Fichier non trouvé</h1>');
            } else {
                res.writeHead(500);
                res.end(`Erreur serveur: ${err.code}`);
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

function fetchExternal(url) {
    return new Promise((resolve, reject) => {
        https.get(url, (response) => {
            let data = '';

            response.on('data', (chunk) => {
                data += chunk;
            });

            response.on('end', () => {
                resolve(data);
            });
        }).on('error', (error) => {
            reject(error);
        });
    });
}

server.listen(PORT, () => {
    console.log('');
    console.log('╔════════════════════════════════════════════════════════╗');
    console.log('║                                                        ║');
    console.log('║   🎯 ProspectFinder - Serveur démarré                  ║');
    console.log('║                                                        ║');
    console.log(`║   📍 URL: http://localhost:${PORT}                        ║`);
    console.log('║                                                        ║');
    console.log('║   Appuyez sur Ctrl+C pour arrêter le serveur           ║');
    console.log('║                                                        ║');
    console.log('╚════════════════════════════════════════════════════════╝');
    console.log('');
});
