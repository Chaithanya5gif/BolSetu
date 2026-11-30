// dev/bundle.js - Inlines all scripts, CSS, and HTML into a single standalone dist/bolsetu.html

import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();

// Read all module files
const dictionaryJs = fs.readFileSync(path.join(projectRoot, 'engine/dictionary.js'), 'utf-8');
const parserJs = fs.readFileSync(path.join(projectRoot, 'engine/parser.js'), 'utf-8');
const ledgerJs = fs.readFileSync(path.join(projectRoot, 'engine/ledger.js'), 'utf-8');
const storeJs = fs.readFileSync(path.join(projectRoot, 'store.js'), 'utf-8');
const inputJs = fs.readFileSync(path.join(projectRoot, 'input.js'), 'utf-8');
const uiJs = fs.readFileSync(path.join(projectRoot, 'ui.js'), 'utf-8');
const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf-8');

// Strip export/import statements to create clean IIFE bundle
function stripModules(code) {
  return code
    .replace(/import\s+[\s\S]*?from\s+['"][^'"]+['"];?/g, '')
    .replace(/export\s+(const|let|var|function|class)\s+/g, '$1 ')
    .replace(/export\s*\{[\s\S]*?\};?/g, '')
    .replace(/export\s+default\s+/g, '');
}

const bundledJs = `
(function() {
  'use strict';

  // --- ENGINE / DICTIONARY ---
  ${stripModules(dictionaryJs)}

  // --- ENGINE / PARSER ---
  ${stripModules(parserJs)}

  // --- ENGINE / LEDGER ---
  ${stripModules(ledgerJs)}

  // --- STORE ---
  ${stripModules(storeJs)}

  // --- INPUT HANDLER ---
  ${stripModules(inputJs)}

  // --- UI ---
  ${stripModules(uiJs)}

  // --- APP STATE ---
  const ledger = new Ledger();
  let ui = null;
  let inputHandler = null;
  let selectedLang = 'hinglish';

  // --- MODAL / ONBOARDING FUNCTIONS (attached to window IMMEDIATELY, before DOMContentLoaded) ---
  window.selectModalLang = function(lang) {
    selectedLang = lang;
    document.querySelectorAll('.lang-card').forEach(function(c) {
      c.classList.remove('selected');
    });
    var card = document.querySelector('.lang-card[data-lang="' + lang + '"]');
    if (card) card.classList.add('selected');
  };

  window.saveOnboardingProfile = function() {
    var shopInput = document.getElementById('modalShopName');
    var ownerInput = document.getElementById('modalOwnerName');
    var shopName = (shopInput && shopInput.value.trim()) || 'BolSetu Vyapar';
    var ownerName = (ownerInput && ownerInput.value.trim()) || 'Shopkeeper';
    var profile = { shopName: shopName, ownerName: ownerName, lang: selectedLang };
    try { localStorage.setItem('bolsetu_shop_profile', JSON.stringify(profile)); } catch(e){}
    if (ui) ui.updateProfileDisplay(profile);
    if (inputHandler) inputHandler.setLanguage(selectedLang);
    var langTag = document.getElementById('activeLangTag');
    if (langTag) langTag.textContent = 'Lang: ' + selectedLang.toUpperCase();
    var modal = document.getElementById('onboardingModal');
    if (modal) modal.style.display = 'none';
  };

  window.openProfileModal = function() {
    var modal = document.getElementById('onboardingModal');
    if (modal) modal.style.display = 'flex';
    var closeBtn = document.getElementById('onboardingCloseBtn');
    if (closeBtn) closeBtn.style.display = 'inline-flex';
  };

  window.closeProfileModal = function() {
    var modal = document.getElementById('onboardingModal');
    if (modal) modal.style.display = 'none';
  };

  window.triggerUndo = async function() {
    var undoIntent = parseInput('galat');
    var result = ledger.addTransaction(undoIntent);
    if (result.success && result.transaction) {
      await store.saveTransaction(result.transaction);
    }
    if (result.cardTitle && ui) ui.showFeedbackCard(result.cardTitle, result.transaction);
    if (ui) ui.render();
  };

  window.simulateVoice = function(text) {
    var box = document.getElementById('voiceInputBox');
    if (box) box.value = text;
    handleVoiceInput(text, inputHandler ? inputHandler.language : 'hinglish');
    if (box) box.value = '';
  };

  // --- APP INIT ---
  async function handleVoiceInput(text, lang) {
    if (!text || !text.trim()) return;
    var existingCustomers = ledger.getAllCustomers().map(function(c) { return c.name; });
    var intent = parseInput(text, existingCustomers);
    var result = ledger.addTransaction(intent);
    if (result.success && result.transaction) {
      await store.saveTransaction(result.transaction);
    }
    if (result.cardTitle && ui) {
      ui.showFeedbackCard(result.cardTitle, result.transaction);
    }
    if (ui) ui.render();
  }

  async function initApp() {
    // 1. Load transactions from IndexedDB
    try {
      var savedTxs = await store.loadTransactions();
      if (savedTxs && savedTxs.length > 0) {
        ledger.rebuildFromTransactions(savedTxs);
      }
    } catch (err) {
      console.warn('IndexedDB load error:', err);
    }

    // 2. Setup InputHandler
    inputHandler = new InputHandler({
      textBox: document.getElementById('voiceInputBox'),
      statusEl: document.getElementById('micStatusText'),
      onProcess: handleVoiceInput
    });

    var micBtn = document.getElementById('micBtn');
    if (micBtn) {
      micBtn.addEventListener('click', function() {
        inputHandler.toggleMic();
      });
      inputHandler.onMicStateChange = function(listening) {
        if (listening) {
          micBtn.classList.add('listening');
        } else {
          micBtn.classList.remove('listening');
        }
      };
    }

    // 3. Setup UI
    ui = new UI(ledger, store, inputHandler);
    ui.init();

    // 4. Load saved profile & language
    try {
      var savedProfile = localStorage.getItem('bolsetu_shop_profile');
      if (savedProfile) {
        var prof = JSON.parse(savedProfile);
        if (prof.lang) {
          selectedLang = prof.lang;
          inputHandler.setLanguage(prof.lang);
          var langTag = document.getElementById('activeLangTag');
          if (langTag) langTag.textContent = 'Lang: ' + prof.lang.toUpperCase();
          // Reflect selection in modal
          document.querySelectorAll('.lang-card').forEach(function(c) {
            c.classList.remove('selected');
          });
          var selCard = document.querySelector('.lang-card[data-lang="' + prof.lang + '"]');
          if (selCard) selCard.classList.add('selected');
        }
        if (prof.shopName || prof.ownerName) {
          ui.updateProfileDisplay(prof);
        }
      }
    } catch(e){}

    // 5. Event delegation for lang cards (belt + suspenders approach)
    var langGrid = document.querySelector('.lang-grid');
    if (langGrid) {
      langGrid.addEventListener('click', function(e) {
        var card = e.target.closest('.lang-card');
        if (card) {
          window.selectModalLang(card.getAttribute('data-lang'));
        }
      });
    }

    // 6. Event delegation for modal submit button
    var submitBtn = document.querySelector('.modal-submit-btn');
    if (submitBtn) {
      submitBtn.addEventListener('click', window.saveOnboardingProfile);
    }

    // 7. Event delegation for profile/settings button
    var profileBtn = document.querySelector('.header-profile-btn');
    if (profileBtn) {
      profileBtn.addEventListener('click', window.openProfileModal);
    }

    var onboardingCloseBtn = document.getElementById('onboardingCloseBtn');
    if (onboardingCloseBtn) {
      onboardingCloseBtn.addEventListener('click', window.closeProfileModal);
    }

    // 8. Undo button in feedback card
    var undoBtn = document.getElementById('feedbackCardUndo');
    if (undoBtn) {
      undoBtn.addEventListener('click', window.triggerUndo);
    }

    // 9. Send button
    var sendBtn = document.getElementById('sendBtn');
    if (sendBtn) {
      sendBtn.addEventListener('click', function() {
        var box = document.getElementById('voiceInputBox');
        var text = box ? box.value.trim() : '';
        if (text) {
          handleVoiceInput(text, inputHandler ? inputHandler.language : 'hinglish');
          if (box) box.value = '';
        }
      });
    }

    // 10. Enter key sends
    var voiceBox = document.getElementById('voiceInputBox');
    if (voiceBox) {
      voiceBox.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          var text = voiceBox.value.trim();
          if (text) {
            handleVoiceInput(text, inputHandler ? inputHandler.language : 'hinglish');
            voiceBox.value = '';
          }
        }
      });
    }

    // 12. Service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(function() {});
    }

    // 11. Show onboarding modal if first time
    try {
      var existingProf = localStorage.getItem('bolsetu_shop_profile');
      if (!existingProf) {
        var modal = document.getElementById('onboardingModal');
        if (modal) modal.style.display = 'flex';
      }
    } catch(e) {
      var modal = document.getElementById('onboardingModal');
      if (modal) modal.style.display = 'flex';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})();
`;

// Now build the HTML — strip module script and replace with IIFE
// Also remove onclick attributes from HTML since we use event delegation
let standaloneHtml = indexHtml.replace(
  /<script type="module">[\s\S]*?<\/script>/,
  `<script>\n${bundledJs}\n</script>`
);

// Replace inline onclick on lang cards with data-lang only (event delegation handles clicks)
standaloneHtml = standaloneHtml.replace(
  /onclick="selectModalLang\('[^']+',\s*this\)"/g,
  ''
);

// Replace inline onclick on modal submit button
standaloneHtml = standaloneHtml.replace(
  / onclick="saveOnboardingProfile\(\)"/g,
  ''
);

// Replace inline onclick on profile/settings button
standaloneHtml = standaloneHtml.replace(
  / onclick="openProfileModal\(\)"/g,
  ''
);

// Replace inline onclick on voice chips with data-voice attribute
standaloneHtml = standaloneHtml.replace(
  /class="voice-chip" onclick="simulateVoice\('([^']+)'\)"/g,
  'class="voice-chip" data-voice="$1"'
);

// Also handle double-quote variants
standaloneHtml = standaloneHtml.replace(
  /class="voice-chip" onclick='simulateVoice\("([^"]+)"\)'/g,
  'class="voice-chip" data-voice="$1"'
);

// Ensure dist directory exists
fs.mkdirSync(path.join(projectRoot, 'dist'), { recursive: true });

// Write dist/bolsetu.html
fs.writeFileSync(path.join(projectRoot, 'dist/bolsetu.html'), standaloneHtml, 'utf-8');

const sizeKB = (Buffer.byteLength(standaloneHtml, 'utf-8') / 1024).toFixed(1);
console.log('✓ Successfully generated standalone dist/bolsetu.html');
console.log(`  File size: ${sizeKB} KB`);
console.log('  Fixes applied:');
console.log('  - window.selectModalLang defined BEFORE DOMContentLoaded (immediate)');
console.log('  - Inline onclick removed; event delegation added in initApp()');
console.log('  - selectedLang state included in IIFE');
console.log('  - Modal auto-shows on first launch');
console.log('  - Lang card click syncs to modal submit correctly');
