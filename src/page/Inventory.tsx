// src/page/Inventory.tsx
import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import './TablePages.css';

interface StockItem {
  id_stock: number;
  id_book: number;
  quantity: number;
  book_name: string;
  price: number;
  authors: string;
}

function Inventory() {
  const [inventory, setInventory] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadInventory();
  }, []);

  async function loadInventory() {
    try {
      setLoading(true);
      const data = await invoke<StockItem[]>('get_inventory');
      setInventory(data);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <div className="loading">Загрузка склада...</div>;
  if (error) return <div className="error">Ошибка: {error}</div>;

  return (
    <div className="page-container">
      <div className="page-content">
        <h1>🏪 Склад</h1>
        
        <div className="stats-bar">
          <div className="stat-badge">
            Всего позиций: <strong>{inventory.length}</strong>
          </div>
          <div className="stat-badge">
            Общее количество: <strong>{inventory.reduce((sum, item) => sum + item.quantity, 0)}</strong>
          </div>
        </div>
        
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Название</th>
                <th>Автор</th>
                <th>Цена</th>
                <th>Количество</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map(item => (
                <tr key={item.id_stock}>
                  <td className="name-cell">{item.book_name}</td>
                  <td className="authors-cell">{item.authors || '—'}</td>
                  <td className="price-cell">{Number(item.price).toLocaleString()} ₽</td>
                  <td>
                    <span className={`quantity ${item.quantity < 10 ? 'low' : ''}`}>
                      {item.quantity}
                    </span>
                  </td>
                  <td>
                    {item.quantity === 0 && <span className="status out-of-stock">Нет в наличии</span>}
                    {item.quantity > 0 && item.quantity < 10 && <span className="status low-stock">Мало</span>}
                    {item.quantity >= 10 && <span className="status in-stock">В наличии</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Inventory;