// src/page/NewSupply.tsx - исправленная версия
import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useNavigate } from 'react-router-dom';
import './NewSupply.css';

interface Book {
  id_book: number;
  name: string;
  price: number;
  authors: string;
}

interface Supplier {
  id_supplier: number;
  name: string;
  phone: string;
}

interface SupplyItem {
  id_book: number;
  name: string;
  quantity: number;
  purchase_price: number;
}

function NewSupply() {
  const [books, setBooks] = useState<Book[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selectedSupplier, setSelectedSupplier] = useState<number | null>(null);
  const [items, setItems] = useState<SupplyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [employeeId, setEmployeeId] = useState<number | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadData();
    loadEmployeeId();
  }, []);

  async function loadEmployeeId() {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        const profile = await invoke<any>('get_user_profile', { userId: user.id });
        if (profile.id_employee) {
          setEmployeeId(profile.id_employee);
        }
      }
    } catch (err) {
      console.error('Ошибка получения employee_id:', err);
    }
  }

  async function loadData() {
    try {
      setLoading(true);
      const [booksData, suppliersData] = await Promise.all([
        invoke<Book[]>('get_books_full_info'),
        invoke<Supplier[]>('get_suppliers')
      ]);
      setBooks(booksData);
      setSuppliers(suppliersData);
    } catch (err) {
      console.error('Ошибка загрузки данных:', err);
    } finally {
      setLoading(false);
    }
  }

  const addItem = () => {
    setItems([...items, {
      id_book: 0,
      name: '',
      quantity: 1,
      purchase_price: 0
    }]);
  };

  const updateItemBook = (index: number, bookId: number) => {
    const newItems = [...items];
    newItems[index].id_book = bookId;
    const book = books.find(b => b.id_book === bookId);
    if (book) {
      newItems[index].name = book.name;
    }
    setItems(newItems);
  };

  const updateItemQuantity = (index: number, quantity: number) => {
    const newItems = [...items];
    newItems[index].quantity = quantity;
    setItems(newItems);
  };

  const updateItemPrice = (index: number, price: number) => {
    const newItems = [...items];
    newItems[index].purchase_price = price;
    setItems(newItems);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const submitSupply = async () => {
    if (!selectedSupplier) {
      alert('Выберите поставщика');
      return;
    }
    
    if (items.length === 0) {
      alert('Добавьте хотя бы один товар');
      return;
    }
    
    if (!employeeId) {
      alert('Ошибка: идентификатор сотрудника не найден');
      return;
    }
    
    const invalidItems = items.filter(item => item.id_book === 0 || item.quantity <= 0 || item.purchase_price <= 0);
    if (invalidItems.length > 0) {
      alert('Заполните все поля для каждого товара');
      return;
    }
    
    try {
      await invoke('create_supply', {
        employeeId,
        supplierId: selectedSupplier,
        items: items.map(item => ({
          book_id: item.id_book,
          quantity: item.quantity,
          purchase_price: item.purchase_price
        }))
      });
      
      alert('Поставка успешно создана!');
      navigate('/supplies');
    } catch (err) {
      alert(`Ошибка: ${err}`);
    }
  };

  if (loading) return <div className="loading">Загрузка...</div>;

  return (
    <div className="page-container">
      <div className="page-content">
        <h1>🚚 Новая поставка</h1>
        
        <div className="supply-form">
          <div className="form-group">
            <label>Поставщик:</label>
            <select 
              value={selectedSupplier || ''} 
              onChange={(e) => setSelectedSupplier(Number(e.target.value))}
            >
              <option value="">Выберите поставщика</option>
              {suppliers.map(supplier => (
                <option key={supplier.id_supplier} value={supplier.id_supplier}>
                  {supplier.name} - {supplier.phone}
                </option>
              ))}
            </select>
          </div>
          
          <div className="items-section">
            <div className="items-header">
              <h3>Товары в поставке</h3>
              <button className="add-item-btn" onClick={addItem}>+ Добавить товар</button>
            </div>
            
            <div className="items-table-wrapper">
              <table className="items-table">
                <thead>
                  <tr>
                    <th>Книга</th>
                    <th>Количество</th>
                    <th>Цена закупки</th>
                    <th>Сумма</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr className="empty-row">
                      <td colSpan={5}>
                        <div className="empty-state">
                          <span>Нет товаров</span>
                          <span className="empty-hint">Нажмите "Добавить товар"</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    items.map((item, index) => (
                      <tr key={index}>
                        <td>
                          <select
                            value={item.id_book}
                            onChange={(e) => updateItemBook(index, Number(e.target.value))}
                          >
                            <option value={0}>Выберите книгу</option>
                            {books.map(book => (
                              <option key={book.id_book} value={book.id_book}>
                                {book.name} - {book.authors}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateItemQuantity(index, Number(e.target.value))}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.purchase_price}
                            onChange={(e) => updateItemPrice(index, Number(e.target.value))}
                          />
                        </td>
                        <td className="price-cell">
                          {(item.quantity * item.purchase_price).toLocaleString()} ₽
                        </td>
                        <td>
                          <button className="remove-item-btn" onClick={() => removeItem(index)}>🗑️</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          
          <div className="form-actions">
            <button className="submit-btn" onClick={submitSupply}>
              ✅ Создать поставку
            </button>
            <button className="cancel-btn" onClick={() => navigate('/supplies')}>
              Отмена
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default NewSupply;