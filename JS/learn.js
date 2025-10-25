import { $, $$, escapeHTML, timeAgo, getLevelLabel, appState } from './main.js';
import { storage } from './storage.js';

// Export capsule
export function exportCapsule(id) {
    const capsule = storage.readCapsule(id);
    if (!capsule) return alert('Capsule not found.');
    
    const data = JSON.stringify(capsule, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `capsule_${capsule.meta.title.replace(/[^a-z0-9]/gi, '_')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Import capsule
export function importCapsule(text) {
    try {
        const capsule = JSON.parse(text);
        if (!capsule.schema || !capsule.meta || !capsule.meta.title) throw new Error('Invalid capsule format.');
        
        const index = storage.readIndex();
        const existing = index.find(x => x.id === capsule.id);
        if (existing) {
            if (!confirm('A capsule with this ID already exists. Overwrite?')) return;
        } else {
            index.push({ id: capsule.id, ...capsule.meta });
        }
        
        storage.writeCapsule(capsule.id, capsule);
        storage.writeIndex(index);
    } catch (err) {
        throw new Error('Invalid capsule file: ' + err.message);
    }
}

// Render notes
export function renderNotes(capsule) {
    const search = $('#notes-search').value.toLowerCase();
    const notes = capsule.notes || [];
    const filtered = search ? notes.filter(n => n.toLowerCase().includes(search)) : notes;
    
    const list = $('#notes-list');
    if (!filtered.length) {
        list.innerHTML = '<li>No notes found.</li>';
        return;
    }
    
    list.innerHTML = filtered.map(note => {
        const escaped = escapeHTML(note);
        const highlighted = search ? escaped.replace(
            new RegExp(`(${search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'),
            '<mark>$1</mark>'
        ) : escaped;
        return `<li>${highlighted}</li>`;
    }).join('');
}

// Update flashcard display
export function updateFlashcard() {
    const card = $('#fc-card');
    const counter = $('#fc-counter');
    const { list, index, isFlipped } = appState.flashcards;
    
    if (!list.length) {
        card.innerHTML = '<div class="face">No flashcards available.</div>';
        counter.textContent = '0/0';
        return;
    }
    
    const fc = list[index];
    card.innerHTML = `
        <div class="face">${escapeHTML(fc.front)}</div>
        <div class="face back">${escapeHTML(fc.back)}</div>
    `;
    card.classList.toggle('flipped', isFlipped);
    counter.textContent = `${index + 1}/${list.length}`;
}

// Mark flashcard as known/unknown
export function markFlashcard(known) {
    const { list, index } = appState.flashcards;
    if (!list.length) return;
    
    const progress = storage.readProgress(appState.currentCapsuleId);
    const fcId = list[index].front + '|' + list[index].back;
    
    if (known) {
        if (!progress.knownFlashcards.includes(fcId)) {
            progress.knownFlashcards.push(fcId);
        }
    } else {
        progress.knownFlashcards = progress.knownFlashcards.filter(id => id !== fcId);
    }
    
    storage.writeProgress(appState.currentCapsuleId, progress);
    
    // Move to next card
    appState.flashcards.index = (index + 1) % list.length;
    appState.flashcards.isFlipped = false;
    updateFlashcard();
}

// Update quiz display
export function updateQuiz() {
    const quizBox = $('#quiz-box');
    const quizStatus = $('#quiz-status');
    const { quiz } = appState;
    const capsule = storage.readCapsule(appState.currentCapsuleId);
    
    if (!capsule || !capsule.quiz.length) {
        quizBox.innerHTML = '<div class="quiz-q">No quiz questions available.</div>';
        quizStatus.textContent = '';
        return;
    }
    
    const question = capsule.quiz[quiz.index];
    const isAnswered = quiz.answers[quiz.index] !== undefined;
    
    quizBox.innerHTML = `
        <div class="quiz-q">${escapeHTML(question.text)}</div>
        <div class="quiz-opts">
            ${question.choices.map((choice, i) => `
                <button class="quiz-opt ${isAnswered ? (i === question.correctIndex ? 'correct' : (i === quiz.answers[quiz.index] ? 'wrong' : '')) : ''}" 
                        data-index="${i}" ${isAnswered ? 'disabled' : ''}>
                    ${escapeHTML(choice)}
                </button>
            `).join('')}
        </div>
        ${isAnswered && question.explanation ? `<div style="margin-top: 1rem; padding: 1rem; background: #f0f8f0; border-radius: 8px;">${escapeHTML(question.explanation)}</div>` : ''}
    `;
    
    // Add event listeners
    if (!isAnswered) {
        $$('.quiz-opt').forEach(btn => {
            btn.addEventListener('click', () => {
                const selectedIndex = Number(btn.dataset.index);
                quiz.answers[quiz.index] = selectedIndex;
                if (selectedIndex === question.correctIndex) {
                    quiz.score++;
                }
                updateQuiz();
            });
        });
    }
    
    quizStatus.textContent = `Question ${quiz.index + 1} of ${capsule.quiz.length} | Score: ${quiz.score}/${quiz.answers.filter(a => a !== undefined).length}`;
}

// Render learn view
export function renderLearn(capsuleId) {
    if (!capsuleId) return;
    
    appState.currentCapsuleId = capsuleId;
    const capsule = storage.readCapsule(capsuleId);
    if (!capsule) return;
    
    // Update capsule selector
    const select = $('#learn-select');
    const index = storage.readIndex();
    select.innerHTML = index.map(item => 
        `<option value="${item.id}" ${item.id === capsuleId ? 'selected' : ''}>${escapeHTML(item.title)}</option>`
    ).join('');
    
    // Update metadata
    const meta = $('#learn-meta');
    meta.innerHTML = `
        <span>${escapeHTML(capsule.meta.subject)}</span> • 
        <span>${getLevelLabel(capsule.meta.level)}</span> • 
        <span>Updated ${timeAgo(capsule.meta.updated)}</span>
    `;
    
    // Reset state
    appState.flashcards = { list: capsule.flashcards || [], index: 0, isFlipped: false };
    appState.quiz = { index: 0, score: 0, answers: [] };
    
    // Render current section
    switch (appState.currentLearnSection) {
        case 'notes':
            renderNotes(capsule);
            break;
        case 'flashcards':
            updateFlashcard();
            break;
        case 'quiz':
            updateQuiz();
            break;
    }
}