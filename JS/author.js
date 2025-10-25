import { $, $$, escapeHTML, generateId, getCurrentTime, appState } from './main.js';
import { storage } from './storage.js';
import { renderLibrary } from './library.js';

// Show message popup
function showMessage(message, type = 'ok', onConfirm) {
    let modal = $('#message-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'message-modal';
        modal.innerHTML = `
            <div class="message-overlay"></div>
            <div class="message-box">
                <p id="message-text"></p>
                <div id="message-buttons" style="display:flex; justify-content:center; gap:1rem; margin-top:1rem;"></div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    $('#message-text').textContent = message;
    const buttonsEl = $('#message-buttons');
    buttonsEl.innerHTML = '';

    if (type === 'ok') {
        const btn = document.createElement('button');
        btn.className = 'btn primary';
        btn.textContent = 'OK';
        btn.addEventListener('click', () => {
            modal.style.display = 'none';
            document.body.classList.remove('blurred');
        });
        buttonsEl.appendChild(btn);
    } else if (type === 'confirm') {
        const yesBtn = document.createElement('button');
        yesBtn.className = 'btn danger';
        yesBtn.textContent = 'Yes';
        yesBtn.addEventListener('click', () => {
            modal.style.display = 'none';
            document.body.classList.remove('blurred');
            if (onConfirm) onConfirm();
        });
        
        const noBtn = document.createElement('button');
        noBtn.className = 'btn';
        noBtn.textContent = 'No';
        noBtn.addEventListener('click', () => {
            modal.style.display = 'none';
            document.body.classList.remove('blurred');
        });
        
        buttonsEl.appendChild(yesBtn);
        buttonsEl.appendChild(noBtn);
    }

    modal.style.display = 'flex';
    document.body.classList.add('blurred');
}

// Add CSS for modal
const style = document.createElement('style');
style.textContent = `
    #message-modal { 
        display: none; 
        position: fixed; 
        inset: 0; 
        justify-content: center; 
        align-items: center; 
        z-index: 9999; 
    }
    #message-modal .message-overlay { 
        position: absolute; 
        inset: 0; 
        background: rgba(0, 0, 0, 0.5); 
        backdrop-filter: blur(6px); 
    }
    #message-modal .message-box { 
        position: relative; 
        background: #fff; 
        padding: 2rem; 
        border-radius: 1rem; 
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3); 
        width: 360px; 
        text-align: center; 
        font-size: 1.1rem; 
        animation: popIn 0.25s ease; 
    }
    @keyframes popIn { 
        from { transform: scale(0.9); opacity: 0; } 
        to { transform: scale(1); opacity: 1; } 
    }
    body.blurred > *:not(#message-modal) { 
        filter: blur(5px); 
        pointer-events: none; 
        user-select: none; 
    }
`;
document.head.appendChild(style);

// Clear author form
export function clearAuthorForm() {
    $('#meta-title').value = '';
    $('#meta-subject').value = '';
    $('#meta-level').value = 'Beginner';
    $('#meta-desc').value = '';
    $('#notes-input').value = '';
    $('#fc-rows').innerHTML = '';
    $('#quiz-rows').innerHTML = '';
    $('#btn-delete').classList.add('hidden');
    appState.currentCapsuleId = null;
}

// Add flashcard row
export function addFlashcardRow(front = '', back = '') {
    const wrapper = document.createElement('div');
    wrapper.className = 'row';
    wrapper.innerHTML = `
        <div class="row-head">
            <span>Flashcard</span>
            <button class="btn danger">Remove</button>
        </div>
        <div class="row-body">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <input type="text" placeholder="Front" value="${escapeHTML(front)}">
                <input type="text" placeholder="Back" value="${escapeHTML(back)}">
            </div>
        </div>
    `;
    wrapper.querySelector('.btn.danger').addEventListener('click', () => wrapper.remove());
    $('#fc-rows').appendChild(wrapper);
}

// Add quiz row
export function addQuizRow(question = { text: '', choices: ['', '', '', ''], correctIndex: 0, explanation: '' }) {
    const wrapper = document.createElement('div');
    wrapper.className = 'row';
    wrapper.innerHTML = `
        <div class="row-head">
            <span>Question</span>
            <button class="btn danger">Remove</button>
        </div>
        <div class="row-body">
            <div style="display: flex; flex-direction: column; gap: 12px;">
                <div>
                    <label>Question</label>
                    <input type="text" class="question-text" placeholder="Question text" value="${escapeHTML(question.text)}">
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                    ${[0, 1, 2, 3].map(i => `
                        <div>
                            <label>Option ${'ABCD'[i]}</label>
                            <input type="text" class="question-choice" data-index="${i}" value="${escapeHTML(question.choices[i] || '')}">
                        </div>
                    `).join('')}
                </div>
                <div>
                    <label>Correct answer (0-3)</label>
                    <input type="number" class="question-correct" min="0" max="3" value="${Number(question.correctIndex) || 0}">
                </div>
                <div>
                    <label>Explanation (optional)</label>
                    <input type="text" class="question-explanation" value="${escapeHTML(question.explanation || '')}">
                </div>
            </div>
        </div>
    `;
    wrapper.querySelector('.btn.danger').addEventListener('click', () => wrapper.remove());
    $('#quiz-rows').appendChild(wrapper);
}

// Save capsule
export function saveCapsule() {
    const meta = {
        title: $('#meta-title').value.trim(),
        subject: $('#meta-subject').value.trim(),
        level: $('#meta-level').value,
        description: $('#meta-desc').value.trim()
    };

    const notes = $('#notes-input').value.split('\n').map(s => s.trim()).filter(Boolean);
    const flashcards = Array.from($('#fc-rows').children).map(row => {
        const inputs = row.querySelectorAll('input');
        return { front: inputs[0].value.trim(), back: inputs[1].value.trim() };
    }).filter(fc => fc.front || fc.back);

    const quiz = Array.from($('#quiz-rows').children).map(row => {
        const text = row.querySelector('.question-text').value.trim();
        const choices = Array.from(row.querySelectorAll('.question-choice'))
            .sort((a, b) => a.dataset.index - b.dataset.index)
            .map(x => x.value.trim());
        const correctIndex = Number(row.querySelector('.question-correct').value) || 0;
        const explanation = row.querySelector('.question-explanation').value.trim();
        return { text, choices, correctIndex, explanation };
    }).filter(q => q.text && q.choices.some(Boolean));

    if (!meta.title) return showMessage('Please enter a title.');
    if (!meta.subject) return showMessage('Please enter a subject.');
    if (!(notes.length || flashcards.length || quiz.length))
        return showMessage('Please fill at least one section: Notes, Flashcards, or Quiz.');

    const id = generateId();
    const capsule = {
        schema: 'study-capsules/v1',
        id,
        meta: { ...meta, created: getCurrentTime(), updated: getCurrentTime() },
        notes,
        flashcards,
        quiz
    };

    storage.writeCapsule(id, capsule);
    const index = storage.readIndex();
    const existing = index.findIndex(x => x.id === id);
    if (existing >= 0) {
        index[existing] = { id, ...meta };
    } else {
        index.push({ id, ...meta });
    }
    storage.writeIndex(index);

    showMessage('Capsule saved!');
    appState.currentCapsuleId = id;
    $('#btn-delete').classList.remove('hidden');
    renderLibrary();
}

// Delete capsule
export function deleteCapsule() {
    if (!appState.currentCapsuleId) return;
    showMessage('Delete this capsule? This cannot be undone.', 'confirm', () => {
        storage.removeCapsule(appState.currentCapsuleId);
        showMessage('Capsule deleted.');
        clearAuthorForm();
        renderLibrary();
        document.getElementById('tab-library').click();
    });
}

// Render author view
export function renderAuthor(capsuleId) {
    if (!capsuleId) return clearAuthorForm();
    
    const capsule = storage.readCapsule(capsuleId);
    if (!capsule) return clearAuthorForm();
    
    appState.currentCapsuleId = capsuleId;
    const { meta, notes, flashcards, quiz } = capsule;
    
    $('#meta-title').value = meta.title || '';
    $('#meta-subject').value = meta.subject || '';
    $('#meta-level').value = meta.level || 'Beginner';
    $('#meta-desc').value = meta.description || '';
    $('#notes-input').value = notes.join('\n');
    
    $('#fc-rows').innerHTML = '';
    flashcards.forEach(fc => addFlashcardRow(fc.front, fc.back));
    
    $('#quiz-rows').innerHTML = '';
    quiz.forEach(q => addQuizRow(q));
    
    $('#btn-delete').classList.remove('hidden');
}