// ===================================
// FILE HANDLER MODULE
// Manages file upload, validation, and UI updates
// ===================================

// Global state
let extractedText = '';
let currentFileName = '';

// DOM elements
const uploadArea = document.getElementById('upload-area');
const fileInput = document.getElementById('file-input');
const fileInfo = document.getElementById('file-info');
const textDisplay = document.getElementById('text-display');

/**
 * Initialize file handler - set up event listeners
 */
function initializeFileHandler() {
    console.log('📤 Initializing File Handler...');
    
    // Click to browse
    uploadArea.addEventListener('click', () => {
        fileInput.click();
    });
    
    // Drag and drop events
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);
    
    // File selection
    fileInput.addEventListener('change', handleFileSelect);
    
    console.log('✅ File Handler initialized');
}

/**
 * Handle drag over event
 */
function handleDragOver(e) {
    e.preventDefault();
    uploadArea.classList.add('dragover');
}

/**
 * Handle drag leave event
 */
function handleDragLeave() {
    uploadArea.classList.remove('dragover');
}

/**
 * Handle file drop
 */
function handleDrop(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        fileInput.files = files;
        handleFileSelect({ target: { files: files } });
    }
}

/**
 * Main file selection handler
 * @param {Event} e - File input change event
 */
async function handleFileSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    console.log('📁 File selected:', file.name);
    currentFileName = file.name;
    
    // Show file info
    showFileInfo(file);
    
    // Detect file type and extract text
    try {
        const fileType = getFileType(file);
        console.log('📋 Detected type:', fileType);
        
        updateStatus('processing', '⏳ Processing...');
        
        // Extract text based on type
        extractedText = await extractText(file, fileType);
        
        // Display extracted text
        displayText(extractedText);
        
        updateStatus('success', '✅ Ready to narrate');
        
        console.log(`✅ Extracted ${extractedText.length} characters`);
        
        // Enable narration controls
        enableNarrationControls();
        
    } catch (error) {
        console.error('❌ Error processing file:', error);
        updateStatus('error', '❌ Error processing file');
        alert('Error processing file: ' + error.message);
    }
}

/**
 * Detect file type from extension
 * @param {File} file - File object
 * @returns {string} File type (txt, md, docx, pdf)
 */
function getFileType(file) {
    const extension = file.name.split('.').pop().toLowerCase();
    
    const supportedTypes = {
        'docx': 'docx',
        'pdf': 'pdf',
        'txt': 'txt',
        'md': 'md'
    };
    
    if (!supportedTypes[extension]) {
        throw new Error(`Unsupported file type: .${extension}`);
    }
    
    return supportedTypes[extension];
}

/**
 * Show file information in UI
 * @param {File} file - File object
 */
function showFileInfo(file) {
    // Show file info section
    fileInfo.classList.add('active');
    
    // Update file details
    document.getElementById('file-name').textContent = file.name;
    document.getElementById('file-size').textContent = formatFileSize(file.size);
    document.getElementById('file-type').textContent = '.' + file.name.split('.').pop().toUpperCase();
}

/**
 * Format file size for display
 * @param {number} bytes - File size in bytes
 * @returns {string} Formatted size string
 */
function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

/**
 * Update status badge
 * @param {string} type - Status type (processing, success, error)
 * @param {string} message - Status message to display
 */
function updateStatus(type, message) {
    const statusBadge = document.getElementById('file-status');
    
    // Safety check: Element exists?
    if (!statusBadge) {
        console.warn('⚠️ Status badge element not found');
        return;
    }
    
    statusBadge.className = 'status-badge ' + type;
    statusBadge.textContent = message;
}

/**
 * Display extracted text in UI with clickable paragraphs
 * @param {string} text - Text to display
 */
function displayText(text) {
    // Safety check: Element exists?
    if (!textDisplay) {
        console.error('❌ Text display element not found');
        return;
    }
    
    // Split text into paragraphs
    const paragraphs = text.split('\n\n').filter(p => p.trim().length > 0);
    
    // Clear previous content
    textDisplay.innerHTML = '';
    
    // Create clickable paragraphs
    paragraphs.forEach((paragraph, index) => {
        const p = document.createElement('p');
        p.textContent = paragraph;
        p.dataset.index = index;
        p.dataset.charStart = text.indexOf(paragraph);
        
        // Add click listener to each paragraph
        p.addEventListener('click', function() {
            handleTextClick(this, text);
        });
        
        textDisplay.appendChild(p);
    });
    
    textDisplay.classList.add('active');
}

/**
 * Handle click on text - start narration from clicked position
 * @param {HTMLElement} element - Clicked paragraph element
 * @param {string} fullText - Complete document text
 */
function handleTextClick(element, fullText) {
    const charStart = parseInt(element.dataset.charStart);
    
    // Get text from clicked position to end
    const textFromClickedPosition = fullText.substring(charStart);
    
    console.log(`🖱️ Clicked at character ${charStart}`);
    console.log(`📖 Will read ${textFromClickedPosition.length} characters`);
    
    // Stop any current narration
    if (typeof stop === 'function') {
        stop();
    }
    
    // Highlight clicked paragraph
    document.querySelectorAll('.text-display p').forEach(p => {
        p.classList.remove('active-sentence');
    });
    element.classList.add('active-sentence');
    
    // Start playing from this position
    if (typeof play === 'function') {
        play(textFromClickedPosition, updateProgressCallback, onNarrationEndCallback);
    }
    
    // Update button states
    const playBtn = document.getElementById('play-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const stopBtn = document.getElementById('stop-btn');
    
    if (playBtn) playBtn.disabled = true;
    if (pauseBtn) pauseBtn.disabled = false;
    if (stopBtn) stopBtn.disabled = false;
    
    // Auto-scroll to active paragraph
    autoScrollToActive(element);
}

/**
 * Callback for progress updates (used by handleTextClick)
 */
function updateProgressCallback(percent, current, total) {
    // Call the global updateProgress if it exists
    if (typeof updateProgress === 'function') {
        updateProgress(percent, current, total);
    }
    
    // Auto-scroll to active paragraph
    const activeParagraph = document.querySelector('.active-sentence');
    if (activeParagraph) {
        autoScrollToActive(activeParagraph);
    }
}

/**
 * Callback when narration ends (used by handleTextClick)
 */
function onNarrationEndCallback() {
    // Call the global onNarrationEnd if it exists
    if (typeof onNarrationEnd === 'function') {
        onNarrationEnd();
    }
}

/**
 * Enable narration controls after successful extraction
 */
function enableNarrationControls() {
    const controlsContainer = document.getElementById('controls-container');
    
    // Safety check: Element exists?
    if (!controlsContainer) {
        console.error('❌ Controls container not found in HTML');
        console.error('   Make sure your HTML has: <div id="controls-container">');
        return;
    }
    
    controlsContainer.classList.add('active');
    
    // Enable play button
    const playBtn = document.getElementById('play-btn');
    if (playBtn) {
        playBtn.disabled = false;
    }
    
    console.log('✅ Narration controls enabled');
}

/**
 * Auto-scroll to the currently active sentence
 * @param {HTMLElement} element - The active paragraph element
 */
function autoScrollToActive(element) {
    if (!element) return;
    
    element.scrollIntoView({
        behavior: 'smooth',
        block: 'center' // Keeps the reading line in the middle of the screen
    });
}

/**
 * Get current extracted text
 * @returns {string} Extracted text
 */
function getExtractedText() {
    return extractedText;
}

/**
 * Get current file name
 * @returns {string} File name
 */
function getCurrentFileName() {
    return currentFileName;
}

// ===================================
// CAPTURE SPEECH SYNTHESIS AUDIO
// Uses Chrome's getDisplayMedia to capture system audio
// ===================================

/**
 * Record entire document and download as WebM audio file
 * User must select "Share system audio" when prompted
 */
async function recordFullDocument() {
    if (!extractedText || extractedText.length === 0) {
        alert('Please upload a document first');
        return;
    }
    
    try {
        // Request system audio capture (Chrome feature)
        console.log('📺 Requesting system audio...');
        const stream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: {
                echoCancellation: false,
                noiseSuppression: false,
                sampleRate: 44100
            }
        });
        
        // Get audio track
        const audioTrack = stream.getAudioTracks()[0];
        if (!audioTrack) {
            throw new Error('No audio track. Select "Share system audio"!');
        }
        
        // Stop video tracks (we only need audio)
        stream.getVideoTracks().forEach(track => track.stop());
        const audioStream = new MediaStream([audioTrack]);
        
        // Setup MediaRecorder
        const mediaRecorder = new MediaRecorder(audioStream, {
            mimeType: 'audio/webm;codecs=opus',
            audioBitsPerSecond: 128000
        });
        
        const chunks = [];
        
        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) chunks.push(event.data);
        };
        
        mediaRecorder.onstop = () => {
            // Cleanup
            stream.getTracks().forEach(track => track.stop());
            audioStream.removeTrack(audioTrack);
            
            // Create downloadable file
            const audioBlob = new Blob(chunks, { type: 'audio/webm' });
            const fileName = `narration-${Date.now()}.webm`;
            
            // Download
            const url = URL.createObjectURL(audioBlob);
            const link = document.createElement('a');
            link.href = url;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            
            console.log('✅ Downloaded:', fileName);
        };
        
        // Start recording
        mediaRecorder.start();
        console.log('🔴 Recording...');
        
        // Speak and record
        const utterance = new SpeechSynthesisUtterance(extractedText);
        
        utterance.onend = () => {
            setTimeout(() => mediaRecorder.stop(), 500);
        };
        
        utterance.onerror = (e) => {
            console.error('Speech error:', e);
            mediaRecorder.stop();
        };
        
        window.speechSynthesis.speak(utterance);
        
    } catch (error) {
        console.error('Recording failed:', error);
        alert('Make sure to:\n1. Select "Share system audio"\n2. Use Chrome/Edge browser');
    }
}

// ===================================
// EXPOSE FUNCTIONS GLOBALLY
// Makes functions accessible from app.js
// ===================================

// Make sure these are accessible globally for app.js
window.getExtractedText = getExtractedText;
window.getCurrentFileName = getCurrentFileName;

// Log when module is loaded
console.log('📤 File Handler Module Loaded');
