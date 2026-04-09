// src/page/home.tsx
import { invoke } from '@tauri-apps/api/core';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './home.css';

interface Book {
  id_book: number;
  name: string;
  year: number;
  price: number;
  publishing_name: string;
  authors: string;
  genres: string;
}

interface User {
  id: number;
  role_id: number;
}

function Home() {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState<number | null>(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [selectedGenre, setSelectedGenre] = useState<string>('');
  const [genres, setGenres] = useState<string[]>([]);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | null>(null);
  
  const navigate = useNavigate();

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user: User = JSON.parse(userStr);
        setUserRole(user.role_id);
      } catch (e) {
        console.error('Ошибка:', e);
      }
    }
    loadBooks();
    loadGenres();
  }, []);

  async function loadBooks() {
    try {
      setLoading(true);
      setError('');
      const data = await invoke<Book[]>('get_books_full_info');
      setBooks(data);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function loadGenres() {
    try {
      const genresList = await invoke<string[]>('get_all_genres');
      setGenres(genresList);
    } catch (err) {
      console.error('Ошибка загрузки жанров:', err);
    }
  }

  async function searchBooks() {
    try {
      setIsSearching(true);
      setError('');
      
      const data = await invoke<Book[]>('search_all', {
        searchQuery: searchQuery,
        searchBy: null,
        minPrice: minPrice ? parseFloat(minPrice) : null,
        maxPrice: maxPrice ? parseFloat(maxPrice) : null,
        genre: selectedGenre || null,
      });
      
      setBooks(data);
      setSortOrder(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setIsSearching(false);
    }
  }

  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        searchBooks();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [searchQuery, minPrice, maxPrice, selectedGenre]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      searchBooks();
    }
  };

  function resetAllFilters() {
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setSelectedGenre('');
    setSortOrder(null);
    loadBooks();
  }

  const handleSortByPrice = () => {
    let sortedBooks = [...books];
    
    if (sortOrder === null || sortOrder === 'desc') {
      sortedBooks.sort((a, b) => a.price - b.price);
      setSortOrder('asc');
    } else if (sortOrder === 'asc') {
      sortedBooks.sort((a, b) => b.price - a.price);
      setSortOrder('desc');
    }
    
    setBooks(sortedBooks);
  };

  // Добавление в корзину
  // В Home.tsx, обновите функцию addToCart

// В Home.tsx обновите функцию addToCart
const addToCart = async (book: Book) => {
  try {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      alert('Пожалуйста, войдите в систему');
      navigate('/signin');
      return;
    }
    
    const user = JSON.parse(userStr);
    const profile = await invoke<any>('get_user_profile', { userId: user.id });
    
    if (!profile.id_customer) {
      alert('Ошибка: профиль покупателя не найден');
      return;
    }
    
    await invoke('add_to_cart_db', {
      customerId: profile.id_customer,
      bookId: book.id_book,
      quantity: 1
    });
    
    alert(`Книга "${book.name}" добавлена в корзину!`);
  } catch (err) {
    alert(`Ошибка: ${err}`);
  }
};

  const hasActiveFilters = searchQuery || minPrice || maxPrice || selectedGenre;

  if (loading) {
    return (
      <div className="home-container">
        <div className="home-content">
          <div className="loading">📚 Загрузка книг...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="home-container">
      <div className="home-content">
        
        <div className="home-header">
          <h1>Добро пожаловать в библиотеку</h1>
        </div>

        <div className="search-panel">
          <div className="search-bar">
            <input
              type="text"
              className="search-input"
              placeholder="🔍 Поиск книг, авторов, жанров..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={isSearching}
            />
            
            {hasActiveFilters && (
              <button 
                className="reset-btn"
                onClick={resetAllFilters}
                disabled={isSearching}
              >
                Сбросить все
              </button>
            )}
          </div>
          
          <div className="filters-bar">
            <select 
              className="filter-select"
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              disabled={isSearching}
            >
              <option value="">📚 Все жанры</option>
              {genres.map(genre => (
                <option key={genre} value={genre}>{genre}</option>
              ))}
            </select>
            
            <div className="price-filters">
              <input
                type="number"
                className="price-input"
                placeholder="Мин. цена"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                disabled={isSearching}
              />
              <span className="price-separator">-</span>
              <input
                type="number"
                className="price-input"
                placeholder="Макс. цена"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                disabled={isSearching}
              />
              <span className="price-currency">₽</span>
            </div>
          </div>
          
          <div className="search-info">
            <div className="results-count">
              📖 Найдено книг: <strong>{books.length}</strong>
            </div>
            {hasActiveFilters && (
              <div className="active-filters">
                🏷️ Активные фильтры:
                {searchQuery && <span className="filter-tag">🔍 "{searchQuery}"</span>}
                {selectedGenre && <span className="filter-tag">📚 {selectedGenre}</span>}
                {minPrice && <span className="filter-tag">💰 от {minPrice} ₽</span>}
                {maxPrice && <span className="filter-tag">💰 до {maxPrice} ₽</span>}
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="error">
            <span>⚠️ Ошибка: {error}</span>
            <button onClick={loadBooks}>🔄 Повторить</button>
          </div>
        )}

        <div className="table-wrapper">
          <table className="book-table">
            <thead>
              <tr>
                <th>Название</th>
                <th>Автор</th>
                <th>Жанр</th>
                <th>Год</th>
                <th className="sortable-header" onClick={handleSortByPrice}>
                  Цена
                  {sortOrder === 'asc' && <span className="sort-icon">↑</span>}
                  {sortOrder === 'desc' && <span className="sort-icon">↓</span>}
                  {sortOrder === null && <span className="sort-icon">↕</span>}
                </th>
                <th>Издательство</th>
                {userRole === 3 && <th>Действие</th>}
              </tr>
            </thead>
            <tbody>
              {books.length === 0 && !loading && !error ? (
                <tr className="empty-row">
                  <td colSpan={userRole === 3 ? 7 : 6} className="empty-state">
                    {hasActiveFilters ? (
                      <>
                        <span className="empty-icon">🔍</span>
                        <span>Ничего не найдено</span>
                        <span className="empty-hint">Попробуйте изменить параметры поиска</span>
                      </>
                    ) : (
                      <>
                        <span className="empty-icon">📚</span>
                        <span>В библиотеке пока нет книг</span>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                books.map(book => (
                  <tr key={book.id_book}>
                    <td className="name-book">{book.name}</td>
                    <td className="authors-cell">{book.authors || '—'}</td>
                    <td className="genres-cell">{book.genres || '—'}</td>
                    <td className="year-cell">{book.year}</td>
                    <td className="price-cell">{book.price} ₽</td>
                    <td className="publisher-cell">{book.publishing_name || '—'}</td>
                    {userRole === 3 && (
                      <td className="action-cell">
                        <button 
                          className="add-to-cart-btn"
                          onClick={() => addToCart(book)}
                        >
                          🛒 В корзину
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
      </div>
    </div>
  );
}

export default Home;