/**
 * BookWise Application Logic
 * Powered by Google Books API
 */

const API_BASE_URL = 'https://www.googleapis.com/books/v1/volumes';

// State Management
const state = {
    searchQuery: '',
    results: [],
    favorites: JSON.parse(localStorage.getItem('bookWise_favorites')) || [],
    isLoading: false,
    activeBook: null
};

// DOM Elements
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const bookGrid = document.getElementById('book-grid');
const sectionTitle = document.getElementById('section-title');
const emptyState = document.getElementById('empty-state');
const navHome = document.getElementById('nav-home');
const navFavorites = document.getElementById('nav-favorites');
const modal = document.getElementById('book-modal');
const modalBody = document.getElementById('modal-body');

// Event Listeners
searchBtn.addEventListener('click', handleSearch);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSearch();
});

navHome.addEventListener('click', () => {
    switchView('home');
});

navFavorites.addEventListener('click', () => {
    switchView('favorites');
});

document.querySelector('.close-btn').addEventListener('click', closeModal);
modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
});

// Initialization
init();

function init() {
    // Initial load: show trending or random books
    // Since Google Books doesn't have a simple "trending" endpoint without query,
    // we'll search for a general term like "subject:fiction" or "bestsellers"
    searchBooks('subject:fiction', 'Top Picks for You');
}

async function handleSearch() {
    const query = searchInput.value.trim();
    if (!query) return;

    // UI Update
    switchView('home');
    await searchBooks(query, `Results for "${query}"`);
}

async function searchBooks(query, title) {
    setState({ isLoading: true });
    renderLoading();

    try {
        const response = await fetch(`${API_BASE_URL}?q=${encodeURIComponent(query)}&maxResults=20&printType=books`);
        const data = await response.json();

        setState({
            results: data.items || [],
            isLoading: false
        });

        sectionTitle.textContent = title;
        renderBooks(state.results);

    } catch (error) {
        console.error('API Error:', error);
        setState({ isLoading: false, results: [] });
        bookGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--text-secondary);">Something went wrong. Please try again.</p>';
    }
}

function renderBooks(books) {
    bookGrid.innerHTML = '';

    if (!books || books.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');

    books.forEach(book => {
        const info = book.volumeInfo;
        const thumbnail = info.imageLinks?.thumbnail || 'https://via.placeholder.com/128x192.png?text=No+Cover';
        const secureThumbnail = thumbnail.replace('http://', 'https://');

        const card = document.createElement('div');
        card.className = 'book-card';
        card.innerHTML = `
            <div class="book-cover">
                <img src="${secureThumbnail}" alt="${info.title}" loading="lazy">
            </div>
            <div class="book-info">
                <h3 class="book-title">${info.title}</h3>
                <p class="book-author">${info.authors ? info.authors.join(', ') : 'Unknown Author'}</p>
            </div>
        `;

        card.addEventListener('click', () => openBookDetails(book));
        bookGrid.appendChild(card);
    });
}

function openBookDetails(book) {
    const info = book.volumeInfo;
    const thumbnail = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || 'https://via.placeholder.com/128x192.png?text=No+Cover';
    const hdThumbnail = thumbnail.replace('http://', 'https://').replace('&zoom=1', '&zoom=2'); // Try to get higher res

    const isFav = isFavorite(book.id);

    modalBody.innerHTML = `
        <div class="modal-inner">
            <img class="modal-cover" src="${hdThumbnail}" alt="${info.title}">
            <div class="modal-details">
                <div class="modal-header">
                    <h2>${info.title}</h2>
                    <button id="modal-fav-btn" class="fav-icon-btn ${isFav ? 'active' : ''}" aria-label="Toggle Favorite">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                        </svg>
                    </button>
                </div>
                <p class="authors">By ${info.authors ? info.authors.join(', ') : 'Unknown'}</p>
                
                <div class="tag-container">
                    ${info.categories ? info.categories.map(cat => `<span class="tag">${cat}</span>`).join('') : ''}
                    <span class="tag">${info.pageCount} pages</span>
                    <span class="tag">${info.publishedDate || 'N/A'}</span>
                </div>
                
                <div class="description">
                    ${info.description || 'No description available for this book.'}
                </div>
                
                <div class="actions">
                    <a href="${info.previewLink}" target="_blank" class="btn-primary">Read Preview</a>
                    <a href="https://www.google.com/search?q=${encodeURIComponent(info.title + ' ' + (info.authors ? info.authors.join(' ') : ''))}" target="_blank" class="btn-primary" style="margin-left: 1rem; background-color: #4285F4;">Google Search</a>
                </div>
            </div>
        </div>
    `;

    document.getElementById('modal-fav-btn').addEventListener('click', () => toggleFavorite(book));

    modal.classList.add('active');
    state.activeBook = book;
}

function renderLoading() {
    bookGrid.innerHTML = Array(8).fill('<div class="shimmer-card"></div>').join('');
}

function closeModal() {
    modal.classList.remove('active');
    state.activeBook = null;
}

// Utility & Helper functions

function setState(newState) {
    Object.assign(state, newState);
}

function toggleFavorite(book) {
    const index = state.favorites.findIndex(b => b.id === book.id);
    if (index === -1) {
        state.favorites.push(book);
    } else {
        state.favorites.splice(index, 1);
    }

    localStorage.setItem('bookWise_favorites', JSON.stringify(state.favorites));

    // Update button if in modal
    if (state.activeBook && state.activeBook.id === book.id) {
        openBookDetails(book); // Re-render modal to update button state
    }

    // If in favorites view, re-render
    if (navFavorites.classList.contains('active')) {
        renderBooks(state.favorites);
    }
}

function isFavorite(id) {
    return state.favorites.some(b => b.id === id);
}

function switchView(viewName) {
    if (viewName === 'home') {
        navHome.classList.add('active');
        navFavorites.classList.remove('active');
        sectionTitle.textContent = state.searchQuery ? `Results for "${state.searchQuery}"` : 'Top Picks for You';

        if (state.results.length === 0 && !state.isLoading) {
            init(); // Go back to default if no results
        } else {
            renderBooks(state.results);
        }
    } else if (viewName === 'favorites') {
        navFavorites.classList.add('active');
        navHome.classList.remove('active');
        sectionTitle.textContent = 'Your Favorites';
        renderBooks(state.favorites);
    }
}
