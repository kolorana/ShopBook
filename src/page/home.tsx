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

  // Загрузка книг
  useEffect(() => {
    loadBooks();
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

  // Если загрузка
  if (loading) {
    return (
      <div className="home-container">
        <div className="home-content">
          <div className="loading">📚 Загрузка книг...</div>
        </div>
      </div>
    );
  }

  // Если ошибка
  if (error) {
    return (
      <div className="home-container">
        <div className="home-content">
          <div className="error">
            ❌ Ошибка: {error}
            <button onClick={loadBooks}>↻ Повторить</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="home-container">
      <div className="home-content">
        
        {/* Заголовок */}
        <div className="home-header">
          <h1>📚 Welcome to the library!</h1>
        </div>

        {/* Таблица */}
        <div className="table-wrapper">
          <table className="book-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Author</th>
                <th>Genre</th>
                <th>Year</th>
                <th>Price</th>
                <th>Publishing</th>
              </tr>
            </thead>
            <tbody>
              {books.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    📖 Нет книг
                  </td>
                </tr>
              ) : (
                books.map(book => (
                  <tr key={book.id_book}>
                    <td>{book.name}</td>
                    <td>{book.authors}</td>
                    <td className="genres-cell">{book.genres}</td>
                    <td>{book.year}</td>
                    <td>{book.price} ₽</td>
                    <td>{book.publishing_name}</td>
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