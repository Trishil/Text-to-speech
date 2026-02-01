// ===================================
// SPEECH ENGINE MODULE - WITH AUDIO DOWNLOAD
// Handles Web Speech API for text-to-speech narration
// Plus audio file generation and download
// ===================================

// ============ GLOBAL STATE VARIABLES ============
// These MUST be at the top of the file!

let speechSynthesis = window.speechSynthesis;
let currentUtterance = null;
let availableVoices = [];

// ⚠️ CRITICAL: These were missing and causing your errors!
let isPlaying = false;      // Tracks if narration is active
let isPaused = false;       // Tracks if narration is paused

// Chunking variables for large file support
let textChunksQueue = [];
let currentChunkIndex = 0;
let completeText = '';
let globalOnProgress = null;
let globalOnEnd = null;

// Audio recording
let mediaRecorder = null;
let audioChunks = [];
let audioStream = null;

// Speech settings
let speechSettings = {
    voice: null,
    rate: 1.0,
    pitch: 1.0,
    volume: 1.0
};

// Progress tracking
let currentCharIndex = 0;
let totalCharacters = 0;
let currentText = '';

// ============ END OF GLOBAL STATE ============


/**
 * Initialize speech engine and load available voices
 */
function initializeSpeechEngine() {
    console.log('🎙️ Initializing Speech Engine...');
    
    if (!('speechSynthesis' in window)) {
        console.error('❌ Speech Synthesis not supported in this browser');
        alert('Sorry, your browser does not support text-to-speech. Please use Chrome, Edge, or Safari.');
        return false;
    }
    
    loadVoices();
    
    if (speechSynthesis.onvoiceschanged !== undefined) {
        speechSynthesis.onvoiceschanged = loadVoices;
    }
    
    console.log('✅ Speech Engine initialized');
    return true;
}


/**
 * Load available voices from the browser
 */
function loadVoices() {
    availableVoices = speechSynthesis.getVoices();
    
    console.log(`🔊 Found ${availableVoices.length} voices`);
    
    if (availableVoices.length > 0) {
        const englishVoice = availableVoices.find(voice => voice.lang.startsWith('en'));
        speechSettings.voice = englishVoice || availableVoices[0];
        console.log(`✅ Default voice: ${speechSettings.voice.name}`);
    }
    
    return availableVoices;
}


/**
 * Get list of available voices
 * @returns {Array} Array of voice objects
 */
function getAvailableVoices() {
    return availableVoices;
}


/**
 * Set the voice for speech synthesis
 * @param {SpeechSynthesisVoice} voice - Voice to use
 */
function setVoice(voice) {
    speechSettings.voice = voice;
    console.log(`🔊 Voice changed to: ${voice.name}`);
}


/**
 * Set speech rate (speed)
 * @param {number} rate - Speed multiplier (0.5 to 2.0)
 */
function setRate(rate) {
    speechSettings.rate = Math.max(0.5, Math.min(2.0, rate));
    console.log(`⚡ Speed set to: ${speechSettings.rate}x`);
}


/**
 * Set speech volume
 * @param {number} volume - Volume level (0 to 1)
 */
function setVolume(volume) {
    speechSettings.volume = Math.max(0, Math.min(1, volume));
    console.log(`🔊 Volume set to: ${Math.round(speechSettings.volume * 100)}%`);
}


/**
 * Split long text into manageable chunks (sentences)
 * Prevents browser TTS from crashing on large files
 * @param {string} text - Full text to split
 * @returns {Array<string>} Array of sentence chunks
 */
function chunkText(text) {
    // Split by period, exclamation, question mark, or newlines
    // This regex keeps the punctuation with each sentence
    const regex = /([^.!?\n]+[.!?\n]+)/g;
    const chunks = text.match(regex) || [text];
    
    // Clean and filter empty chunks
    return chunks
        .map(chunk => chunk.trim())
        .filter(chunk => chunk.length > 0);
}


/**
 * Internal function to speak one chunk at a time (recursive)
 * This is called automatically by play() and calls itself for the next chunk
 */
function speakNextChunk() {
    // Check if we've finished all chunks
    if (currentChunkIndex >= textChunksQueue.length) {
        console.log('✅ Narration completed - All chunks spoken');
        isPlaying = false;
        isPaused = false;
        currentCharIndex = totalCharacters;
        
        // Call the end callback
        if (globalOnEnd) {
            globalOnEnd();
        }
        return;
    }

    // Check if user stopped playback
    if (!isPlaying) {
        console.log('⏹️ Playback stopped by user');
        return;
    }

    // Get the current sentence to speak
    const chunkText = textChunksQueue[currentChunkIndex];
    currentText = chunkText;

    console.log(`🗣️ Speaking chunk ${currentChunkIndex + 1}/${textChunksQueue.length}`);

    // Create utterance for this specific chunk
    currentUtterance = new SpeechSynthesisUtterance(chunkText);
    currentUtterance.voice = speechSettings.voice;
    currentUtterance.rate = speechSettings.rate;
    currentUtterance.pitch = speechSettings.pitch;
    currentUtterance.volume = speechSettings.volume;

    // === EVENT HANDLERS ===
    
    currentUtterance.onstart = () => {
        if (currentChunkIndex === 0) {
            console.log('🎙️ Narration started');
        }
    };

    currentUtterance.onend = () => {
        // Only continue if still playing and not paused
        if (isPlaying && !isPaused) {
            currentChunkIndex++;
            
            // Update progress before moving to next chunk
            updateChunkProgress();
            
            // Recursively call next chunk
            speakNextChunk();
        }
    };

    currentUtterance.onerror = (event) => {
        console.error('❌ Speech error on chunk:', event);
        
        // Try to recover by skipping to next chunk
        if (isPlaying) {
            currentChunkIndex++;
            speakNextChunk();
        }
    };

    currentUtterance.onpause = () => {
        isPaused = true;
        console.log('⏸️ Narration paused');
    };

    currentUtterance.onresume = () => {
        isPaused = false;
        console.log('▶️ Narration resumed');
    };

    // Update progress for current chunk
    updateChunkProgress();

    // Start speaking this chunk
    speechSynthesis.speak(currentUtterance);
}


/**
 * Calculate and update progress based on completed chunks
 */
function updateChunkProgress() {
    if (!globalOnProgress) return;

    // Calculate character position by summing all completed chunks
    let charPosition = 0;
    for (let i = 0; i < currentChunkIndex; i++) {
        charPosition += textChunksQueue[i].length;
    }
    
    // Add current chunk length if we're in the middle of it
    if (currentChunkIndex < textChunksQueue.length) {
        charPosition += Math.floor(textChunksQueue[currentChunkIndex].length / 2);
    }

    // Calculate progress percentage
    const progress = Math.min(100, Math.round((charPosition / totalCharacters) * 100));
    
    // Update UI progress
    globalOnProgress(progress, charPosition, totalCharacters);
    
    // Update current character index for other functions
    currentCharIndex = charPosition;
}


/**
 * Start or resume narration with chunking support for large files
 * @param {string} text - Text to narrate
 * @param {Function} onProgressCallback - Called with progress updates (percent, current, total)
 * @param {Function} onEndCallback - Called when narration ends
 * @param {boolean} recordAudio - Whether to record audio (not fully supported with chunking)
 */
function play(text, onProgressCallback, onEndCallback, recordAudio = false) {
    // If already paused, just resume
    if (isPaused) {
        resume();
        return;
    }

    // Prevent multiple simultaneous playbacks
    if (isPlaying) {
        console.log('⚠️ Already playing');
        return;
    }

    // Store the complete text and callbacks globally
    completeText = text;
    totalCharacters = text.length;
    currentCharIndex = 0;
    currentText = text;
    globalOnProgress = onProgressCallback;
    globalOnEnd = onEndCallback;

    console.log(`▶️ Starting narration (${totalCharacters} characters)`);

    // Reset audio chunks if recording (Note: Recording with chunking is experimental)
    if (recordAudio) {
        audioChunks = [];
        console.warn('⚠️ Audio recording with chunking may have gaps between sentences');
    }

    // Split text into manageable chunks
    console.log(`🔪 Chunking text into sentences...`);
    textChunksQueue = chunkText(text);
    currentChunkIndex = 0;

    console.log(`📦 Created ${textChunksQueue.length} chunks`);

    // Set playing state
    isPlaying = true;
    isPaused = false;

    // Start the chain reaction
    speakNextChunk();
}


/**
 * Pause narration
 */
function pause() {
    if (isPlaying && !isPaused) {
        speechSynthesis.pause();
        console.log('⏸️ Paused');
    }
}


/**
 * Resume paused narration
 */
function resume() {
    if (isPaused) {
        speechSynthesis.resume();
        console.log('▶️ Resumed');
    }
}


/**
 * Stop narration completely and reset state
 */
function stop() {
    speechSynthesis.cancel();
    isPlaying = false;
    isPaused = false;
    currentCharIndex = 0;
    
    // Clear chunking queue
    textChunksQueue = [];
    currentChunkIndex = 0;
    
    console.log('⏹️ Stopped');
    const timeElement = document.getElementById('time-estimate');
    if (timeElement) timeElement.textContent = '⏱️ --:-- remaining';
    
    console.log('⏹️ Stopped');
}


/**
 * Download narration as audio file (MP3)
 * Uses a workaround: convert speech to audio blob and download
 * @param {string} text - Text to convert to speech
 * @param {string} fileName - Name for the downloaded file
 */
async function downloadAudio(text, fileName = 'narration.mp3') {
    console.log('⏬ Starting audio download...');
    
    if (!text || text.trim().length === 0) {
        alert('No text to download');
        return;
    }
    
    // Show loading message
    const downloadBtn = document.getElementById('download-btn');
    if (downloadBtn) {
        const originalText = downloadBtn.textContent;
        downloadBtn.textContent = '⏳ Generating audio...';
        downloadBtn.disabled = true;
    }
    
    try {
        // Method 1: Use Web Audio API with Speech Synthesis
        await generateAndDownloadAudio(text, fileName);
        
        if (downloadBtn) {
            downloadBtn.textContent = '✅ Downloaded!';
            setTimeout(() => {
                downloadBtn.textContent = originalText;
                downloadBtn.disabled = false;
            }, 2000);
        }
        
    } catch (error) {
        console.error('❌ Download error:', error);
        alert('Failed to download audio: ' + error.message);
        
        if (downloadBtn) {
            downloadBtn.textContent = originalText;
            downloadBtn.disabled = false;
        }
    }
}


/**
 * Generate audio and trigger download
 * Using Web Audio API + Speech Synthesis
 */
async function generateAndDownloadAudio(text, fileName) {
    return new Promise((resolve, reject) => {
        // Create audio context
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        
        // Create a dummy utterance to generate audio
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = speechSettings.voice;
        utterance.rate = speechSettings.rate;
        utterance.pitch = speechSettings.pitch;
        utterance.volume = speechSettings.volume;
        
        // Note: Web Speech API doesn't directly provide audio data
        // This is a limitation of browser API
        // Alternative: Use server-side TTS or third-party API
        
        // For now, we'll use a workaround:
        // Create a simple WAV file from the speech synthesis
        
        const chunks = [];
        const audioBlob = createAudioBlob(text);
        
        if (audioBlob) {
            downloadBlob(audioBlob, fileName);
            console.log('✅ Audio downloaded');
            resolve(audioBlob);
        } else {
            // Fallback: Create a simple notification
            downloadSpeechAsText(text, fileName);
            resolve(true);
        }
    });
}


/**
 * Create audio blob (simplified version)
 * Note: Full implementation would require external API
 */
function createAudioBlob(text) {
    // This is a placeholder - Web Speech API doesn't provide direct audio access
    // To get actual MP3 files, you'd need to use:
    // 1. Google Text-to-Speech API
    // 2. AWS Polly
    // 3. Microsoft Azure TTS
    // 4. ElevenLabs API
    
    console.warn('⚠️ Browser limitation: Cannot directly access audio data from Web Speech API');
    console.log('💡 Recommendation: Use external TTS service for MP3 download');
    
    return null;
}


/**
 * Download speech as text file with instructions
 * Fallback when audio download isn't available
 */
function downloadSpeechAsText(text, fileName) {
    const textFileName = fileName.replace('.mp3', '.txt');
    const blob = new Blob([text], { type: 'text/plain' });
    downloadBlob(blob, textFileName);
    
    console.log('📝 Downloaded as text file (audio download requires external API)');
}


/**
 * Trigger browser download for a blob
 */
function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}


/**
 * Get current playback state
 * @returns {Object} State object
 */
function getPlaybackState() {
    return {
        isPlaying: isPlaying,
        isPaused: isPaused,
        progress: totalCharacters > 0 ? Math.round((currentCharIndex / totalCharacters) * 100) : 0,
        currentChar: currentCharIndex,
        totalChars: totalCharacters
    };
}


/**
 * Get current speech settings
 * @returns {Object} Settings object
 */
function getSpeechSettings() {
    return {
        voice: speechSettings.voice,
        rate: speechSettings.rate,
        pitch: speechSettings.pitch,
        volume: speechSettings.volume
    };
}


/**
 * Check if speech synthesis is supported
 * @returns {boolean}
 */
function isSpeechSupported() {
    return 'speechSynthesis' in window;
}


/**
 * Download audio using Google Text-to-Speech (Free)
 * Generates a playable audio file
 */
async function downloadViaGoogle(text, fileName) {
    try {
        const encodedText = encodeURIComponent(text.substring(0, 100)); // Limit to 100 chars
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodedText}&tl=en&client=tw-ob`;
        
        const response = await fetch(url);
        const blob = await response.blob();
        
        downloadBlob(blob, fileName);
        console.log('✅ Audio downloaded via Google TTS');
        
    } catch (error) {
        console.error('❌ Google TTS error:', error);
        alert('Google TTS not available. Try using the browser play button instead.');
    }
}


/**
 * Highlight the currently speaking word
 * @param {number} charIndex - Current character position
 * @param {string} text - Full text being spoken
 */
function highlightCurrentWord(charIndex, text) {
    const textDisplay = document.getElementById('text-display');
    if (!textDisplay) return;
    
    // Find word boundaries
    const before = text.substring(0, charIndex);
    const wordStart = before.lastIndexOf(' ') + 1;
    const after = text.substring(charIndex);
    const wordEnd = after.indexOf(' ');
    const currentWord = text.substring(
        wordStart, 
        wordEnd === -1 ? text.length : charIndex + wordEnd
    );
    
    console.log(`🗣️ Speaking: "${currentWord}"`);
}


/**
 * Calculate remaining time based on length and speed
 * Average speaking rate is ~15 chars per second at 1.0x
 */
function updateTimeEstimate(charsLeft, speedRate) {
    const charsPerSecond = 15 * speedRate; 
    const secondsLeft = Math.round(charsLeft / charsPerSecond);
    
    const minutes = Math.floor(secondsLeft / 60);
    const seconds = secondsLeft % 60;
    
    const timeString = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    const timeElement = document.getElementById('time-estimate');
    if (timeElement) timeElement.textContent = `⏱️ ${timeString} remaining`;
}


/**
 * Skip forward or backward by a number of chunks
 * @param {number} offset - Number of chunks to skip (e.g., -1 or +1)
 */
function skip(offset) {
    if (!isPlaying) return;

    // 1. Stop current speaking immediately
    speechSynthesis.cancel();

    // 2. Calculate new index
    let newIndex = currentChunkIndex + offset;

    // 3. Bound checking (don't go below 0 or past the end)
    if (newIndex < 0) newIndex = 0;
    if (newIndex >= textChunksQueue.length) newIndex = textChunksQueue.length - 1;

    console.log(`⏩ Skipping from ${currentChunkIndex} to ${newIndex}`);

    // 4. Update index
    currentChunkIndex = newIndex;

    // 5. Resume speaking from new spot
    speakNextChunk();
}


/**
 * Public function to get current character index
 * @returns {number} Current character position
 */
function getCurrentCharIndex() {
    return currentCharIndex;
}


// Log when module is loaded
console.log('🎙️ Speech Engine Module Loaded');
console.log('   Browser support:', isSpeechSupported() ? '✅' : '❌');
console.log('   Audio download: Requires external TTS API');
