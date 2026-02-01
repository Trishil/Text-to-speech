// ===================================
// TEXT EXTRACTORS MODULE
// Handles extraction of text from different file types
// Supports: .txt, .md, .docx, .pdf
// ===================================

/**
 * Main extraction function - routes to appropriate extractor
 * @param {File} file - The file to extract text from
 * @param {string} fileType - File extension (txt, md, docx, pdf)
 * @returns {Promise<string>} Extracted text content
 */
async function extractText(file, fileType) {
    console.log(`🔍 Starting extraction for ${fileType} file...`);
    
    switch(fileType) {
        case 'txt':
        case 'md':
            return await extractTextFromPlain(file);
        case 'docx':
            return await extractTextFromDOCX(file);
        case 'pdf':
            return await extractTextFromPDF(file);
        default:
            throw new Error(`Unsupported file type: ${fileType}`);
    }
}

/**
 * Extract text from plain text files (.txt, .md)
 * @param {File} file - Text file to read
 * @returns {Promise<string>} File content as string
 */
function extractTextFromPlain(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = function(e) {
            const text = e.target.result;
            
            if (!text || text.trim().length === 0) {
                reject(new Error('File is empty'));
                return;
            }
            
            console.log(`✅ Plain text extracted: ${text.length} characters`);
            resolve(text);
        };
        
        reader.onerror = function(e) {
            console.error('❌ FileReader error:', e);
            reject(new Error('Failed to read file'));
        };
        
        reader.readAsText(file);
    });
}

/**
 * Extract text from Word documents (.docx)
 * Uses Mammoth.js library
 * @param {File} file - DOCX file to process
 * @returns {Promise<string>} Extracted text content
 */
async function extractTextFromDOCX(file) {
    return new Promise((resolve, reject) => {
        // Check if Mammoth.js is loaded
        if (typeof mammoth === 'undefined') {
            reject(new Error('Mammoth.js library not loaded. Please check your internet connection.'));
            return;
        }
        
        const reader = new FileReader();
        
        reader.onload = async function(e) {
            try {
                const arrayBuffer = e.target.result;
                
                console.log('📄 Processing DOCX with Mammoth.js...');
                
                // Extract raw text using Mammoth
                const result = await mammoth.extractRawText({ 
                    arrayBuffer: arrayBuffer 
                });
                
                const text = result.value;
                
                // Log any warnings from Mammoth
                if (result.messages && result.messages.length > 0) {
                    console.log('⚠️ Mammoth warnings:', result.messages);
                }
                
                if (!text || text.trim().length === 0) {
                    reject(new Error('No text found in DOCX file. The document may be empty or contain only images.'));
                    return;
                }
                
                console.log(`✅ DOCX extracted: ${text.length} characters`);
                resolve(text);
                
            } catch (error) {
                console.error('❌ Mammoth extraction error:', error);
                reject(new Error('Failed to extract text from DOCX: ' + error.message));
            }
        };
        
        reader.onerror = function(e) {
            console.error('❌ FileReader error:', e);
            reject(new Error('Failed to read DOCX file'));
        };
        
        // Read file as ArrayBuffer (required by Mammoth)
        reader.readAsArrayBuffer(file);
    });
}

/**
 * Extract text from PDF files (.pdf)
 * Uses PDF.js library
 * @param {File} file - PDF file to process
 * @returns {Promise<string>} Extracted text content
 */
async function extractTextFromPDF(file) {
    return new Promise((resolve, reject) => {
        // Check if PDF.js is loaded
        if (typeof pdfjsLib === 'undefined') {
            reject(new Error('PDF.js library not loaded. Please check your internet connection.'));
            return;
        }
        
        const reader = new FileReader();
        
        reader.onload = async function(e) {
            try {
                const arrayBuffer = e.target.result;
                
                console.log('📕 Processing PDF with PDF.js...');
                
                // Load PDF document
                const loadingTask = pdfjsLib.getDocument({
                    data: arrayBuffer
                });
                
                const pdf = await loadingTask.promise;
                const numPages = pdf.numPages;
                
                console.log(`📄 PDF has ${numPages} pages`);
                
                let fullText = '';
                
                // Extract text from each page
                for (let pageNum = 1; pageNum <= numPages; pageNum++) {
                    await new Promise(resolve => setTimeout(resolve, 10));
                    const page = await pdf.getPage(pageNum);
                    const textContent = await page.getTextContent();
                    
                    // Combine all text items with spaces
                    const pageText = textContent.items
                        .map(item => item.str)
                        .join(' ');
                    
                    fullText += pageText + '\n\n';
                    
                    console.log(`✅ Extracted page ${pageNum}/${numPages}`);
                }
                
                if (!fullText || fullText.trim().length === 0) {
                    reject(new Error('No text found in PDF. The document may be scanned images or contain no text.'));
                    return;
                }
                
                console.log(`✅ PDF extracted: ${fullText.length} characters from ${numPages} pages`);
                resolve(fullText.trim());
                
            } catch (error) {
                console.error('❌ PDF.js extraction error:', error);
                reject(new Error('Failed to extract text from PDF: ' + error.message));
            }
        };
        
        reader.onerror = function(e) {
            console.error('❌ FileReader error:', e);
            reject(new Error('Failed to read PDF file'));
        };
        
        // Read file as ArrayBuffer (required by PDF.js)
        reader.readAsArrayBuffer(file);
    });
}

/**
 * Verify that required libraries are loaded
 * @returns {Object} Status of each library
 */
function verifyLibraries() {
    const mammothLoaded = typeof mammoth !== 'undefined';
    const pdfLoaded = typeof pdfjsLib !== 'undefined';
    
    console.log('📚 Library Status:');
    console.log('  Mammoth.js (DOCX):', mammothLoaded ? '✅ Loaded' : '❌ Not loaded');
    console.log('  PDF.js (PDF):', pdfLoaded ? '✅ Loaded' : '❌ Not loaded');
    
    return {
        mammoth: mammothLoaded,
        pdf: pdfLoaded,
        allLoaded: mammothLoaded && pdfLoaded
    };
}

// Log when module is loaded
console.log('📦 Text Extractors Module Loaded');
console.log('   Supports: .txt, .md, .docx, .pdf');
