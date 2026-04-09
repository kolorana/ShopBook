// src/page/Customers.tsx
import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import './TablePages.css';

interface Customer {
  id_customer: number;
  full_name: string;
  phone: string | null;
  orders_count: number | null;
  total_spent: number;
}

function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadCustomers();
  }, []);

  async function loadCustomers() {
    try {
      setLoading(true);
      const data = await invoke<Customer[]>('get_customers');
      setCustomers(data);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <div className="loading">Загрузка покупателей...</div>;
  if (error) return <div className="error">Ошибка: {error}</div>;

  return (
    <div className="page-container">
      <div className="page-content">
        <h1>👥 Покупатели</h1>
        
        <div className="stats-bar">
          <div className="stat-badge">
            Всего покупателей: <strong>{customers.length}</strong>
          </div>
        </div>
        
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>ФИО</th>
                <th>Телефон</th>
                <th>Заказов</th>
                <th>Сумма покупок</th>
                <th>Действие</th>
              </tr>
            </thead>
            <tbody>
              {customers.map(customer => (
                <tr key={customer.id_customer}>
                  <td className="name-cell">{customer.full_name}</td>
                  <td>{customer.phone || '—'}</td>
                  <td>{customer.orders_count || 0}</td>
                  <td className="price-cell">{Number(customer.total_spent).toLocaleString()} ₽</td>
                  <td>
                    <button className="action-btn">История</button>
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

export default Customers;