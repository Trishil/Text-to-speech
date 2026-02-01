const express = require('express');
const path = require('path');
const app = express();
const PORT = 5501;

// ============================================
// CRITICAL: Set correct MIME types for files
// ============================================
app.use(express.static('.', {
    setHeaders: (res, filePath) => {
        // Get file extension
        const ext = path.extname(filePath).toLowerCase();
        
        // Set correct MIME type based on extension
        const mimeTypes = {
            '.html': 'text/html',
            '.css': 'text/css',           // ✅ CSS files
            '.js': 'application/javascript', // ✅ JS files
            '.json': 'application/json',
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.gif': 'image/gif',
            '.svg': 'image/svg+xml',
            '.ico': 'image/x-icon',
            '.txt': 'text/plain',
            '.pdf': 'application/pdf',
            '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            '.md': 'text/markdown'
        };
        
        // Apply MIME type if we have a mapping
        if (mimeTypes[ext]) {
            res.setHeader('Content-Type', mimeTypes[ext]);
        }
    }
}));

// Serve index.html as the root
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log('');
    console.log('╔════════════════════════════════════════╗');
    console.log('║  🚀 FILE NARRATION APP SERVER          ║');
    console.log('╠════════════════════════════════════════╣');
    console.log(`║  🌐 URL: http://localhost:${PORT}       ║`);
    console.log('║  📂 Serving: Current Directory         ║');
    console.log('║  🔒 Privacy: Files stay on your device ║');
    console.log('╚════════════════════════════════════════╝');
    console.log('');
    console.log('✅ Server is running!');
    console.log(`📖 Open http://localhost:${PORT} in your browser`);
    console.log('⏹️  Press Ctrl+C to stop the server');
    console.log('');
});

// Handle server errors
app.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use!`);
        console.log('💡 Try closing other servers or use a different port');
    } else {
        console.error('❌ Server error:', error);
    }
});
