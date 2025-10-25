import { $, $$, escapeHTML, timeAgo, getLevelLabel, appState } from './main.js';
import { storage } from './storage.js';

// Render library view
export function renderLibrary() {
    const index = storage.readIndex();
    const grid = $('#library-grid');
    const empty = $('#library-empty');
    
    if (!index.length) {
        grid.classList.add('hidden');
        empty.classList.remove('hidden');
        return;
    }
    
    grid.classList.remove('hidden');
    empty.classList.add('hidden');
    
    grid.innerHTML = index.map(item => {
        const capsule = storage.readCapsule(item.id);
        const progress = storage.readProgress(item.id);
        
        const notesCount = (capsule?.notes?.length || 0);
        const fcCount = (capsule?.flashcards?.length || 0);
        const quizCount = (capsule?.quiz?.length || 0);
        
        const knownCount = progress.knownFlashcards.length;
        const fcProgress = fcCount > 0 ? Math.round((knownCount / fcCount) * 100) : 0;
        
        return `
            <div class="card" role="listitem">
                <div class="title">${escapeHTML(item.title)}</div>
                <div class="badges">
                    <span class="badge">${escapeHTML(item.subject)}</span>
                    <span class="badge">${getLevelLabel(item.level)}</span>
                    <span class="badge">${notesCount} notes</span>
                    <span class="badge">${fcCount} cards</span>
                    <span class="badge">${quizCount} quiz</span>
                </div>
                ${fcCount > 0 ? `
                    <div class="progress">
                        <span style="width: ${fcProgress}%"></span>
                    </div>
                    <div style="font-size: 0.875rem; color: #666;">Flashcards: ${fcProgress}% mastered</div>
                ` : ''}
                <div style="font-size: 0.875rem; color: #888;">Updated ${timeAgo(item.updated)}</div>
                <div class="card-actions">
                    <button class="btn primary" data-id="${item.id}" data-action="learn">Learn</button>
                    <button class="btn" data-id="${item.id}" data-action="edit">Edit</button>
                </div>
            </div>
        `;
    }).join('');
    
    // Add event listeners
    $$('[data-action="learn"]').forEach(btn => {
        btn.addEventListener('click', () => {
            appState.currentCapsuleId = btn.dataset.id;
            document.getElementById('tab-learn').click();
        });
    });
    
    $$('[data-action="edit"]').forEach(btn => {
        btn.addEventListener('click', () => {
            appState.currentCapsuleId = btn.dataset.id;
            document.getElementById('tab-author').click();
        });
    });
}