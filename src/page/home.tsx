// src/page/home.tsx
import { invoke } from '@tauri-apps/api/core';
import { useState, useEffect } from 'react';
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

function Home() {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Состояния для поиска
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [selectedGenre, setSelectedGenre] = useState<string>('');
  const [genres, setGenres] = useState<string[]>([]);
  
  // Состояния для сортировки
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | null>(null);

  // Загрузка всех книг при старте
  useEffect(() => {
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

  // Загрузка списка жанров
  async function loadGenres() {
    try {
      const genresList = await invoke<string[]>('get_all_genres');
      setGenres(genresList);
    } catch (err) {
      console.error('Ошибка загрузки жанров:', err);
    }
  }

  // Функция поиска
  async function searchBooks() {
    try {
      setIsSearching(true);
      setError('');
      
      const data = await invoke<Book[]>('search_all', {
        searchQuery: searchQuery,
        searchBy: null, // Всегда ищем везде
        minPrice: minPrice ? parseFloat(minPrice) : null,
        maxPrice: maxPrice ? parseFloat(maxPrice) : null,
        genre: selectedGenre || null,
      });
      
      setBooks(data);
      // Сбрасываем сортировку при новом поиске
      setSortOrder(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setIsSearching(false);
    }
  }

  // Автоматический поиск при изменении фильтров
  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        searchBooks();
      }, 500); // Задержка 500ms для избежания частых запросов
      
      return () => clearTimeout(timer);
    }
  }, [searchQuery, minPrice, maxPrice, selectedGenre]);

  // Обработчик нажатия Enter
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      searchBooks();
    }
  };

  // Сброс всех фильтров
  function resetAllFilters() {
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setSelectedGenre('');
    setSortOrder(null);
    loadBooks();
  }

  // Сортировка по цене
  const handleSortByPrice = () => {
    let sortedBooks = [...books];
    
    if (sortOrder === null || sortOrder === 'desc') {
      // Сортировка по возрастанию (дешевые сначала)
      sortedBooks.sort((a, b) => a.price - b.price);
      setSortOrder('asc');
    } else if (sortOrder === 'asc') {
      // Сортировка по убыванию (дорогие сначала)
      sortedBooks.sort((a, b) => b.price - a.price);
      setSortOrder('desc');
    }
    
    setBooks(sortedBooks);
  };

  // Проверка, есть ли активные фильтры
  const hasActiveFilters = searchQuery || minPrice || maxPrice || selectedGenre;

  if (loading) {
    return (
      <div className="home-container">
        <div className="home-content">
          <div className="loading"> Загрузка книг...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="home-container">
      <div className="home-content">
        
        {/* Заголовок */}
        <div className="home-header">
          <h1>Добро пожаловать в библиотеку</h1>
        </div>

        {/* Панель поиска */}
        <div className="search-panel">
          {/* Строка поиска */}
          <div className="search-bar">
            <input
              type="text"
              className="search-input"
              placeholder=" Поиск"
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
                Сбросить
              </button>
            )}
          </div>
          
          {/* Фильтры (жанр и цена) */}
          <div className="filters-bar">
            {/* Фильтр по жанру */}
            <select 
              className="filter-select"
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              disabled={isSearching}
            >
              <option value=""> Все жанры</option>
              {genres.map(genre => (
                <option key={genre} value={genre}>{genre}</option>
              ))}
            </select>
            
            {/* Фильтр по цене */}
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
          
          {/* Информация о результатах */}
          <div className="search-info">
            <div className="results-count">
               Найдено книг: <strong>{books.length}</strong>
            </div>
            {hasActiveFilters && (
              <div className="active-filters">
                 Активные фильтры:
                {searchQuery && (
                  <span className="filter-tag">
                     "{searchQuery}"
                  </span>
                )}
                {selectedGenre && <span className="filter-tag"> {selectedGenre}</span>}
                {minPrice && <span className="filter-tag"> от {minPrice} ₽</span>}
                {maxPrice && <span className="filter-tag"> до {maxPrice} ₽</span>}
              </div>
            )}
          </div>
        </div>

        {/* Ошибка */}
        {error && (
          <div className="error">
            <span> Ошибка: {error}</span>
            <button onClick={loadBooks}>↻ Повторить</button>
          </div>
        )}

        {/* Таблица */}
        <div className="table-wrapper">
          <table className="book-table">
            <thead>
              <tr>
                <th> Название</th>
                <th> Автор</th>
                <th> Жанр</th>
                <th> Год</th>
                <th className="sortable-header" onClick={handleSortByPrice}>
                   Цена
                  {sortOrder === 'asc' && <span className="sort-icon"> ↑</span>}
                  {sortOrder === 'desc' && <span className="sort-icon"> ↓</span>}
                  {sortOrder === null && <span className="sort-icon"> ↕</span>}
                </th>
                <th> Издательство</th>
              </tr>
            </thead>
            <tbody>
              {books.length === 0 && !loading && !error ? (
                <tr className="empty-row">
                  <td colSpan={6} className="empty-state">
                    {hasActiveFilters ? (
                      <>
                        <span className="empty-icon">🔍</span>
                        <span>Ничего не найдено</span>
                        <span className="empty-hint">Попробуйте изменить параметры поиска</span>
                      </>
                    ) : (
                      <>
                        <span className="empty-icon"></span>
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