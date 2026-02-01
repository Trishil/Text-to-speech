// ===================================
// MAIN APPLICATION
// Initializes all modules and handles UI controls
// ===================================

// UI Elements
const playBtn = document.getElementById('play-btn');
const pauseBtn = document.getElementById('pause-btn');
const stopBtn = document.getElementById('stop-btn');
const voiceSelect = document.getElementById('voice-select');
const speedSlider = document.getElementById('speed-slider');
const speedValue = document.getElementById('speed-value');
const volumeSlider = document.getElementById('volume-slider');
const volumeValue = document.getElementById('volume-value');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');

/**
 * Verify that all required libraries are loaded
 */
function verifyLibraries() {
    console.log('📚 Library Status:');
    
    const libraries = [
        { name: 'Mammoth.js (DOCX)', check: typeof mammoth !== 'undefined' },
        { name: 'PDF.js (PDF)', check: typeof pdfjsLib !== 'undefined' }
    ];
    
    libraries.forEach(lib => {
        const status = lib.check ? '✅' : '❌';
        console.log(`   ${status} ${lib.name}`);
    });
}

/**
 * Initialize the application
 */
function initializeApp() {
    console.log('');
    console.log('🚀 ========================================');
    console.log('🎙️ FILE NARRATION APP');
    console.log('📖 Listen to Your Documents');
    console.log('========================================');
    console.log('');
    
    // Initialize modules
    console.log('⚙️ Initializing modules...');
    
    // Initialize Speech Engine
    const speechSupported = initializeSpeechEngine();
    if (!speechSupported) {
        console.error('❌ Cannot initialize app - Speech not supported');
        return;
    }
    
    // Initialize File Handler
    initializeFileHandler();
    
    // Load voices into dropdown
    loadVoiceOptions();
    
    // Setup control event listeners
    setupControls();
    
    // Download button
    const downloadBtn = document.getElementById('download-btn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', handleDownload);
    }
    
    // Verify libraries
    verifyLibraries();
    
    console.log('');
    console.log('✅ App initialized successfully!');
    console.log('📤 Ready to accept file uploads');
    console.log('🎧 Supports: .txt, .md, .docx, .pdf');
    console.log('');
}

/**
 * Load available voices into the dropdown
 */
function loadVoiceOptions() {
    const voices = getAvailableVoices();
    
    // Clear existing options
    voiceSelect.innerHTML = '';
    
    if (voices.length === 0) {
        voiceSelect.innerHTML = '<option>Loading voices...</option>';
        // Try again after a delay
        setTimeout(loadVoiceOptions, 100);
        return;
    }
    
    // Add voice options
    voices.forEach((voice, index) => {
        const option = document.createElement('option');
        option.value = index;
        option.textContent = `${voice.name} (${voice.lang})`;
        
        // Mark default voice
        if (voice.default) {
            option.selected = true;
        }
        
        voiceSelect.appendChild(option);
    });
    
    console.log(`🔊 Loaded ${voices.length} voices into dropdown`);
}

/**
 * Setup control event listeners
 */
function setupControls() {
    // Play button
    playBtn.addEventListener('click', handlePlay);
    
    // Pause button
    pauseBtn.addEventListener('click', handlePause);
    
    // Stop button
    stopBtn.addEventListener('click', handleStop);
    
    // Voice selection
    voiceSelect.addEventListener('change', handleVoiceChange);
    
    // Speed slider
    speedSlider.addEventListener('input', handleSpeedChange);
    
    // Volume slider
    volumeSlider.addEventListener('input', handleVolumeChange);
    
    console.log('🎛️ Controls initialized successfully');
}

/**
 * Handle Play button click
 */
function handlePlay() {
    const text = getExtractedText();
    
    if (!text || text.trim().length === 0) {
        alert('No text to narrate. Please upload a document first.');
        return;
    }
    
    console.log('▶️ Play button clicked');
    
    // Start narration
    play(text, updateProgress, onNarrationEnd);
    
    // Update button states
    playBtn.disabled = true;
    pauseBtn.disabled = false;
    stopBtn.disabled = false;
}

/**
 * Handle Pause button click
 */
function handlePause() {
    console.log('⏸️ Pause button clicked');
    
    const state = getPlaybackState();
    
    if (state.isPaused) {
        // Resume
        resume();
        pauseBtn.textContent = '⏸️ Pause';
    } else {
        // Pause
        pause();
        pauseBtn.textContent = '▶️ Resume';
    }
}

/**
 * Handle Stop button click
 */
function handleStop() {
    console.log('⏹️ Stop button clicked');
    
    stop();
    
    // Reset UI
    playBtn.disabled = false;
    pauseBtn.disabled = true;
    stopBtn.disabled = true;
    pauseBtn.textContent = '⏸️ Pause';
    
    // Reset progress
    updateProgress(0, 0, 0);
}

/**
 * Handle Download button click
 */
function handleDownload() {
    const text = getExtractedText();
    const fileName = getCurrentFileName().replace(/\.[^/.]+$/, '.mp3');
    
    if (!text || text.trim().length === 0) {
        alert('No text to download. Please upload a document first.');
        return;
    }
    
    console.log('⬇️ Download button clicked');
    downloadAudio(text, fileName);
}

/**
 * Handle voice selection change
 */
function handleVoiceChange(e) {
    const voices = getAvailableVoices();
    const selectedVoice = voices[e.target.value];
    
    if (selectedVoice) {
        setVoice(selectedVoice);
        console.log(`🔊 Voice changed to: ${selectedVoice.name}`);
    }
}

/**
 * Handle speed slider change
 */
function handleSpeedChange(e) {
    const speed = parseFloat(e.target.value);
    setRate(speed);
    speedValue.textContent = speed.toFixed(1) + 'x';
}

/**
 * Handle volume slider change
 */
function handleVolumeChange(e) {
    const volume = parseFloat(e.target.value);
    setVolume(volume);
    volumeValue.textContent = Math.round(volume * 100) + '%';
}

/**
 * Update progress bar and text
 * @param {number} percent - Progress percentage
 * @param {number} current - Current character position
 * @param {number} total - Total characters
 */
function updateProgress(percent, current, total) {
    progressFill.style.width = percent + '%';
    progressText.textContent = percent + '%';
    // ✅ ADD THIS: Update time remaining
    const charsLeft = total - current;
    const currentSpeed = getSpeechSettings().rate;
    updateTimeEstimate(charsLeft, currentSpeed);
}

/**
 * Called when narration ends
 */
function onNarrationEnd() {
    console.log('✅ Narration completed');
    
    // Reset buttons
    playBtn.disabled = false;
    pauseBtn.disabled = true;
    stopBtn.disabled = true;
    pauseBtn.textContent = '⏸️ Pause';
    
    // Set progress to 100%
    updateProgress(100, 0, 0);
}

/**
 * Log startup banner
 */
function logBanner() {
    console.log('');
    console.log('╔════════════════════════════════════════╗');
    console.log('║  FILE NARRATION APP - READY            ║');
    console.log('╠════════════════════════════════════════╣');
    console.log('║  📄 Upload: .txt, .md, .docx, .pdf     ║');
    console.log('║  🎙️ Text-to-Speech: Web Speech API     ║');
    console.log('║  🔒 Privacy-First: No Server Upload    ║');
    console.log('║  ⚡ Works Offline After Load           ║');
    console.log('╚════════════════════════════════════════╝');
    console.log('');
}

// ===================================
// AUTO-SAVE PROGRESS FEATURE
// Saves narration state every 5 seconds
// ===================================

/**
 * Auto-save narration progress to localStorage
 * Saves current position, text, and file name every 5 seconds
 */
setInterval(() => {
    // 1. Safety check: Is the engine ready?
    if (typeof getPlaybackState !== 'function') return;
    
    const state = getPlaybackState(); 
    if (!state || !state.isPlaying) return;

    // 2. Safety check: Are helper functions ready?
    if (typeof window.getExtractedText !== 'function' || 
        typeof getCurrentCharIndex !== 'function' || 
        typeof window.getCurrentFileName !== 'function') {
        return;
    }

    // 3. Save state
    const savedState = {
        text: window.getExtractedText(),
        charIndex: getCurrentCharIndex(),
        fileName: window.getCurrentFileName(),
        timestamp: Date.now()
    };
    
    try {
        localStorage.setItem('narrationState', JSON.stringify(savedState));
        console.log('💾 Progress saved:', Math.round((savedState.charIndex / savedState.text.length) * 100) + '%');
    } catch (error) {
        console.warn('⚠️ Could not save progress:', error.message);
    }
}, 5000); // Save every 5 seconds

/**
 * Restore previously saved narration state (optional feature)
 * Call this function manually if you want to implement resume functionality
 */
function restoreSavedProgress() {
    try {
        const saved = localStorage.getItem('narrationState');
        if (!saved) {
            console.log('ℹ️ No saved progress found');
            return null;
        }
        
        const state = JSON.parse(saved);
        console.log('📂 Found saved progress:', {
            file: state.fileName,
            position: state.charIndex,
            timestamp: new Date(state.timestamp).toLocaleString()
        });
        
        return state;
    } catch (error) {
        console.error('❌ Error restoring progress:', error);
        return null;
    }
}

// ===================================
// INITIALIZATION
// Wait for DOM and libraries to load
// ===================================

window.addEventListener('load', () => {
    // Small delay to ensure all libraries are loaded
    setTimeout(() => {
        initializeApp();
        logBanner();
    }, 100);
});

// Log when this module loads
console.log('📱 App Module Loaded');
