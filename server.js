const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const ROOT_DIR = __dirname;
const START_PORT = Number(process.env.PORT) || 3000;
const SHOULD_OPEN = !process.argv.includes('--no-open') && process.env.NO_OPEN !== '1';

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff'
};

function openBrowser(url) {
    if (process.platform === 'win32') {
        exec(`cmd /c start "" "${url}"`);
    } else if (process.platform === 'darwin') {
        exec(`open "${url}"`);
    } else {
        exec(`xdg-open "${url}"`);
    }
}

function createStaticServer() {
    return http.createServer((req, res) => {
        const reqPath = (req.url || '/').split('?')[0];
        const relativePath = reqPath === '/' ? 'index.html' : decodeURIComponent(reqPath).replace(/^\/+/, '');
        const resolvedPath = path.resolve(ROOT_DIR, relativePath);

        // Prevent directory traversal outside workspace root
        if (!resolvedPath.startsWith(ROOT_DIR + path.sep) && resolvedPath !== ROOT_DIR) {
            res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Forbidden');
            return;
        }

        fs.stat(resolvedPath, (statErr, stats) => {
            if (statErr || !stats.isFile()) {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Not Found');
                return;
            }

            const ext = path.extname(resolvedPath).toLowerCase();
            const contentType = MIME_TYPES[ext] || 'application/octet-stream';

            res.writeHead(200, {
                'Content-Type': contentType,
                'Cache-Control': 'no-store'
            });
            fs.createReadStream(resolvedPath).pipe(res);
        });
    });
}

function startServer(port, attemptsLeft = 10) {
    const server = createStaticServer();

    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
            startServer(port + 1, attemptsLeft - 1);
            return;
        }
        console.error('Failed to start dev server:', err.message);
        process.exit(1);
    });

    server.listen(port, '127.0.0.1', () => {
        const url = `http://localhost:${port}`;
        console.log(`\n  Nexus Expense Tracker dev server running at:\n  > ${url}\n`);
        console.log('  Press Ctrl+C to stop.\n');
        if (SHOULD_OPEN) {
            openBrowser(url);
        }
    });

    const shutdown = () => {
        server.close(() => process.exit(0));
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}

startServer(START_PORT);
