// DOM utilities
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

// Utility functions
const escapeHTML = (str = '') =>
    str.replace(/[&<>"']/g, m => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[m]));

const generateId = () => 'capsule_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const getCurrentTime = () => new Date().toISOString();

const timeAgo = iso => {
    if (!iso) return '';
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (diff < 60) return 'a few seconds ago';
    if (diff < 3600) return Math.floor(diff / 60) + ' minutes ago';
    if (diff < 86400) return Math.floor(diff / 3600) + ' hours ago';
    const d = Math.floor(diff / 86400);
    return d + ' days ago';
};

const createSlug = s => s.trim().toLowerCase()
    .replace(/[^\w]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');

const debounce = (fn, wait = 150) => {
    let t;
    return (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), wait);
    };
};

const getLevelLabel = lvl => lvl === 'Advanced' ? 'Advanced' : (lvl === 'Intermediate' ? 'Intermediate' : 'Beginner');

// Application state
const appState = {
    currentCapsuleId: null,
    currentLearnSection: 'notes',
    flashcards: { list: [], index: 0, isFlipped: false },
    quiz: { index: 0, score: 0, answers: [] },
};

// Import other modules
import { renderLibrary } from './library.js';
import { clearAuthorForm, renderAuthor, addFlashcardRow, addQuizRow, saveCapsule, deleteCapsule } from './author.js';
import { renderLearn, updateFlashcard, markFlashcard, updateQuiz, exportCapsule, renderNotes, importCapsule } from './learn.js';
import { storage } from './storage.js';

// Initialize application
function initializeApp() {
    setupNavigation();
    setupEventListeners();
    renderLibrary();
}

// Navigation setup
function setupNavigation() {
    $$('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            $$('.tab-btn').forEach(x => x.classList.remove('active'));
            btn.classList.add('active');
            const view = btn.dataset.view;
            $$('.view').forEach(v => v.classList.remove('active'));
            document.getElementById('view-' + view).classList.add('active');
            
            if (view === 'library') renderLibrary();
            if (view === 'author') renderAuthor(appState.currentCapsuleId);
            if (view === 'learn') renderLearn(appState.currentCapsuleId);
        });
    });
}

// Event listeners setup
function setupEventListeners() {
    // Header buttons
    document.getElementById('btn-new').addEventListener('click', () => {
        appState.currentCapsuleId = null;
        document.getElementById('tab-author').click();
        clearAuthorForm();
        document.getElementById('meta-title').focus();
    });

    // Import JSON
    document.getElementById('import-file').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            const text = await file.text();
            importCapsule(text);
            alert('Imported successfully!');
            document.getElementById('tab-library').click();
            renderLibrary();
        } catch (err) {
            alert('Import error: ' + err.message);
        } finally {
            e.target.value = '';
        }
    });

    // Author actions
    document.getElementById('btn-add-fc').addEventListener('click', () => addFlashcardRow());
    document.getElementById('btn-add-q').addEventListener('click', () => addQuizRow());
    document.getElementById('btn-save').addEventListener('click', () => saveCapsule());
    document.getElementById('btn-delete').addEventListener('click', () => deleteCapsule());

    // Learn actions
    document.getElementById('learn-select').addEventListener('change', () =>
        renderLearn(document.getElementById('learn-select').value));

    // Section tabs
    $$('.seg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            $$('.seg-btn').forEach(x => x.classList.remove('active'));
            btn.classList.add('active');
            appState.currentLearnSection = btn.dataset.seg;
            $$('.seg').forEach(s => s.classList.remove('active'));
            document.getElementById('seg-' + appState.currentLearnSection).classList.add('active');
        });
    });

    // Notes search
    document.getElementById('notes-search').addEventListener('input', debounce(() => {
        const capsule = storage.readCapsule(appState.currentCapsuleId);
        if (capsule) renderNotes(capsule);
    }, 180));

    // Flashcards interactions
    document.getElementById('fc-card').addEventListener('click', () => {
        appState.flashcards.isFlipped = !appState.flashcards.isFlipped;
        updateFlashcard();
    });

    document.getElementById('fc-prev').addEventListener('click', () => {
        if (appState.flashcards.list.length) {
            appState.flashcards.index = (appState.flashcards.index - 1 + appState.flashcards.list.length) % appState.flashcards.list.length;
            appState.flashcards.isFlipped = false;
            updateFlashcard();
        }
    });

    document.getElementById('fc-next').addEventListener('click', () => {
        if (appState.flashcards.list.length) {
            appState.flashcards.index = (appState.flashcards.index + 1) % appState.flashcards.list.length;
            appState.flashcards.isFlipped = false;
            updateFlashcard();
        }
    });

    document.getElementById('fc-known').addEventListener('click', () => markFlashcard(true));
    document.getElementById('fc-unknown').addEventListener('click', () => markFlashcard(false));

    // Export capsule
    document.getElementById('btn-export').addEventListener('click', () => {
        const id = document.getElementById('learn-select').value;
        if (!id) {
            alert('Please select a capsule first.');
            return;
        }
        exportCapsule(id);
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (!document.getElementById('view-learn').classList.contains('active')) return;
        
        if (e.code === 'Space' && document.getElementById('seg-flashcards').classList.contains('active')) {
            e.preventDefault();
            appState.flashcards.isFlipped = !appState.flashcards.isFlipped;
            updateFlashcard();
        }
        
        if (e.key === '[' || e.key === ']') {
            e.preventDefault();
            const sections = ['notes', 'flashcards', 'quiz'];
            let currentIndex = sections.indexOf(appState.currentLearnSection);
            currentIndex = (currentIndex + (e.key === ']' ? 1 : -1) + sections.length) % sections.length;
            appState.currentLearnSection = sections[currentIndex];
            
            $$('.seg-btn').forEach(x => x.classList.toggle('active', x.dataset.seg === appState.currentLearnSection));
            $$('.seg').forEach(s => s.classList.remove('active'));
            document.getElementById('seg-' + appState.currentLearnSection).classList.add('active');
        }
    });
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', initializeApp);

// Export for other modules
export { $, $$, escapeHTML, generateId, getCurrentTime, timeAgo, createSlug, debounce, getLevelLabel, appState };