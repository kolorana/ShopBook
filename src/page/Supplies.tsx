// src/page/Supplies.tsx
import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import './TablePages.css';

interface Supply {
  id_supply: number;
  date: string;
  id_supplier: number;
  supplier_name: string;
  id_employee: number;
  employee_name: string;
  items_count: number | null;
  total_sum: number | null;
}

interface SupplyItem {
  id_supply_item: number;
  id_supply: number;
  id_book: number;
  book_name: string;
  quantity: number;
  purchase_price: number;
  total: number;
}

function Supplies() {
  const [supplies, setSupplies] = useState<Supply[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSupply, setSelectedSupply] = useState<number | null>(null);
  const [supplyItems, setSupplyItems] = useState<SupplyItem[]>([]);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    loadSupplies();
  }, []);

  async function loadSupplies() {
    try {
      setLoading(true);
      const data = await invoke<Supply[]>('get_supplies');
      setSupplies(data);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function loadSupplyItems(supplyId: number) {
    try {
      const items = await invoke<SupplyItem[]>('get_supply_items', { supplyId: supplyId });
      setSupplyItems(items);
      setSelectedSupply(supplyId);
      setShowModal(true);
    } catch (err) {
      console.error('Ошибка:', err);
    }
  }

  if (loading) return <div className="loading">Загрузка поставок...</div>;
  if (error) return <div className="error">Ошибка: {error}</div>;

  return (
    <div className="page-container">
      <div className="page-content">
        <h1>🚚 Поставки</h1>
        
        <button className="add-btn">+ Новая поставка</button>
        
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Дата</th>
                <th>Поставщик</th>
                <th>Сотрудник</th>
                <th>Книг</th>
                <th>Сумма</th>
                <th>Действие</th>
              </tr>
            </thead>
            <tbody>
              {supplies.map(supply => (
                <tr key={supply.id_supply}>
                  <td>{supply.date}</td>
                  <td>{supply.supplier_name}</td>
                  <td>{supply.employee_name}</td>
                  <td>{supply.items_count || 0}</td>
                  <td className="price-cell">{Number(supply.total_sum || 0).toLocaleString()} ₽</td>
                  <td>
                    <button 
                      className="action-btn"
                      onClick={() => loadSupplyItems(supply.id_supply)}
                    >
                      Детали
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showModal && selectedSupply && (
          <div className="modal" onClick={() => setShowModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h3>Детали поставки #{selectedSupply}</h3>
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Книга</th>
                      <th>Количество</th>
                      <th>Цена закупки</th>
                      <th>Сумма</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplyItems.map(item => (
                      <tr key={item.id_supply_item}>
                        <td className="name-cell">{item.book_name}</td>
                        <td>{item.quantity}</td>
                        <td>{Number(item.purchase_price).toLocaleString()} ₽</td>
                        <td className="price-cell">{Number(item.total).toLocaleString()} ₽</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button className="close-btn" onClick={() => setShowModal(false)}>Закрыть</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Supplies;