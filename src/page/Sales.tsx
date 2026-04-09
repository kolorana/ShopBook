// src/page/Sales.tsx
import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import './Sales.css';

interface BookForSale {
  id_book: number;
  name: string;
  price: number;
  authors: string;
  stock_quantity: number;
}

interface CartItem {
  id_book: number;
  name: string;
  price: number;
  quantity: number;
  authors: string;
  max_quantity: number;
}

interface SalesByEmployee {
  employee_name: string;
  receipts_count: number;
  total_sales: number;
  avg_check: number;
}

function Sales() {
  const [books, setBooks] = useState<BookForSale[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentType, setPaymentType] = useState('cash');
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<any>(null);
  const [employeeId, setEmployeeId] = useState<number | null>(null);
  const [userRole, setUserRole] = useState<number | null>(null);
  const [salesByEmployee, setSalesByEmployee] = useState<SalesByEmployee[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);

  useEffect(() => {
    loadBooks();
    loadEmployeeInfo();
  }, []);

  async function loadEmployeeInfo() {
    try {
      const userStr = localStorage.getItem('user');
      console.log('User from localStorage:', userStr); // Отладка
      
      if (userStr) {
        const user = JSON.parse(userStr);
        console.log('User ID:', user.id); // Отладка
        
        const profile = await invoke<any>('get_user_profile', { userId: user.id });
        console.log('User profile:', profile); // Отладка
        
        if (profile.id_employee) {
          setEmployeeId(profile.id_employee);
        }
        setUserRole(profile.id_role);
        console.log('User role ID:', profile.id_role); // Отладка
        
        // Если администратор (role_id = 1), загружаем статистику продаж
        if (profile.id_role === 1) {
          console.log('Admin detected, loading sales stats...'); // Отладка
          await loadSalesStats();
        } else {
          console.log('Not admin, role:', profile.id_role); // Отладка
        }
      }
    } catch (err) {
      console.error('Ошибка получения информации:', err);
    }
  }

  async function loadSalesStats() {
    try {
      setLoadingStats(true);
      console.log('Loading sales stats...'); // Отладка
      const stats = await invoke<SalesByEmployee[]>('get_sales_by_employee');
      console.log('Sales stats loaded:', stats); // Отладка
      setSalesByEmployee(stats);
    } catch (err) {
      console.error('Ошибка загрузки статистики продаж:', err);
    } finally {
      setLoadingStats(false);
    }
  }

  async function loadBooks() {
    try {
      setLoading(true);
      const data = await invoke<BookForSale[]>('get_books_for_sale');
      setBooks(data);
    } catch (err) {
      console.error('Ошибка загрузки книг:', err);
    } finally {
      setLoading(false);
    }
  }

  const filteredBooks = books.filter(book =>
    book.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    book.authors.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const addToCart = (book: BookForSale) => {
    const existingItem = cart.find(item => item.id_book === book.id_book);
    
    if (existingItem) {
      if (existingItem.quantity < existingItem.max_quantity) {
        setCart(cart.map(item =>
          item.id_book === book.id_book
            ? { ...item, quantity: item.quantity + 1 }
            : item
        ));
      } else {
        alert(`На складе только ${existingItem.max_quantity} шт.`);
      }
    } else {
      setCart([...cart, {
        id_book: book.id_book,
        name: book.name,
        price: book.price,
        quantity: 1,
        authors: book.authors,
        max_quantity: book.stock_quantity
      }]);
    }
  };

  const updateQuantity = (id: number, newQuantity: number) => {
    const item = cart.find(i => i.id_book === id);
    if (item && newQuantity <= item.max_quantity && newQuantity > 0) {
      setCart(cart.map(i =>
        i.id_book === id ? { ...i, quantity: newQuantity } : i
      ));
    } else if (newQuantity > (item?.max_quantity || 0)) {
      alert(`На складе только ${item?.max_quantity} шт.`);
    }
  };

  const removeFromCart = (id: number) => {
    setCart(cart.filter(item => item.id_book !== id));
  };

  const totalSum = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const completeSale = async () => {
    if (cart.length === 0) {
      alert('Добавьте товары в корзину');
      return;
    }

    if (!employeeId) {
      alert('Ошибка: идентификатор сотрудника не найден');
      return;
    }

    const items = cart.map(item => ({
      book_id: item.id_book,
      quantity: item.quantity,
      price: item.price
    }));

    try {
      const receipt = await invoke('create_sale', {
        employeeId,
        customerName: customerName || 'Гость',
        customerPhone: customerPhone || null,
        items,
        paymentType
      });
      
      setLastReceipt(receipt);
      setShowReceipt(true);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      await loadBooks();
      
      // Если администратор, обновляем статистику
      if (userRole === 1) {
        await loadSalesStats();
      }
    } catch (err) {
      alert(`Ошибка при оформлении продажи: ${err}`);
    }
  };

  if (loading) return <div className="loading">Загрузка...</div>;

  return (
    <div className="sales-container">
      <div className="sales-content">
        <h1>💰 Продажа книг</h1>
        
        {/* Таблица продаж по сотрудникам (только для администратора) */}
        {userRole === 1 && (
          <div className="admin-stats-section">
            <h2>📊 Продажи по сотрудникам</h2>
            {loadingStats ? (
              <div className="loading-stats">Загрузка статистики...</div>
            ) : salesByEmployee.length > 0 ? (
              <div className="stats-table-container">
                <table className="stats-table">
                  <thead>
                    <tr>
                      <th>Сотрудник</th>
                      <th>Количество продаж</th>
                      <th>Общая сумма (₽)</th>
                      <th>Средний чек (₽)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salesByEmployee.map((stat, index) => (
                      <tr key={index}>
                        <td className="employee-name">{stat.employee_name}</td>
                        <td className="receipts-count">{stat.receipts_count}</td>
                        <td className="total-sales">{Number(stat.total_sales).toLocaleString()} ₽</td>
                        <td className="avg-check">{Number(stat.avg_check).toLocaleString()} ₽</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="no-stats">Нет данных о продажах</div>
            )}
          </div>
        )}
        
        <div className="sales-layout">
          {/* Левая панель - каталог в виде таблицы */}
          <div className="catalog-panel">
            <div className="search-box">
              <input
                type="text"
                placeholder="🔍 Поиск книг или авторов..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            
            <div className="books-table-container">
              <table className="books-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Название</th>
                    <th>Автор(ы)</th>
                    <th>Цена (₽)</th>
                    <th>В наличии</th>
                    <th>Действие</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBooks.map(book => (
                    <tr key={book.id_book}>
                      <td className="book-id">{book.id_book}</td>
                      <td className="book-name">{book.name}</td>
                      <td className="book-authors">{book.authors}</td>
                      <td className="book-price">{book.price.toLocaleString()} ₽</td>
                      <td className="book-stock">{book.stock_quantity}</td>
                      <td>
                        <button 
                          className="add-to-cart-btn-table"
                          onClick={() => addToCart(book)}
                          disabled={book.stock_quantity === 0}
                        >
                          + В корзину
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          
          {/* Правая панель - корзина */}
          <div className="cart-panel">
            <h2>🛒 Корзина</h2>
            
            <div className="customer-info">
              <input
                type="text"
                placeholder="Имя покупателя (необязательно)"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
              <input
                type="tel"
                placeholder="Телефон (необязательно)"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />
            </div>
            
            <div className="cart-items">
              {cart.length === 0 ? (
                <div className="empty-cart">Корзина пуста</div>
              ) : (
                <>
                  <table className="cart-table">
                    <thead>
                      <tr>
                        <th>Книга</th>
                        <th>Цена</th>
                        <th>Кол-во</th>
                        <th>Сумма</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {cart.map(item => (
                        <tr key={item.id_book}>
                          <td>
                            <div className="cart-book-info">
                              <strong>{item.name}</strong>
                              <small>{item.authors}</small>
                            </div>
                          </td>
                          <td className="price-cell">{item.price} ₽</td>
                          <td>
                            <div className="quantity-controls">
                              <button onClick={() => updateQuantity(item.id_book, item.quantity - 1)}>-</button>
                              <span>{item.quantity}</span>
                              <button onClick={() => updateQuantity(item.id_book, item.quantity + 1)}>+</button>
                            </div>
                          </td>
                          <td className="price-cell">{item.price * item.quantity} ₽</td>
                          <td>
                            <button className="remove-btn" onClick={() => removeFromCart(item.id_book)}>🗑️</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  
                  <div className="cart-total">
                    <span>Итого:</span>
                    <strong>{totalSum.toLocaleString()} ₽</strong>
                  </div>
                  
                  <div className="payment-section">
                    <label>Способ оплаты:</label>
                    <select value={paymentType} onChange={(e) => setPaymentType(e.target.value)}>
                      <option value="cash">Наличные</option>
                      <option value="card">Банковская карта</option>
                      <option value="online">Онлайн оплата</option>
                    </select>
                  </div>
                  
                  <button className="complete-sale-btn" onClick={completeSale}>
                    ✅ Оформить продажу
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
        
        {/* Модальное окно с чеком */}
        {showReceipt && lastReceipt && (
          <div className="modal" onClick={() => setShowReceipt(false)}>
            <div className="modal-content receipt-modal" onClick={(e) => e.stopPropagation()}>
              <div className="receipt">
                <div className="receipt-header">
                  <h2>🧾 ЧЕК</h2>
                  <p>№ {lastReceipt.receipt.id_receipt}</p>
                  <p>Дата: {lastReceipt.receipt.date}</p>
                </div>
                
                <div className="receipt-info">
                  <p><strong>Продавец:</strong> {lastReceipt.receipt.employee_name}</p>
                  <p><strong>Покупатель:</strong> {lastReceipt.receipt.customer_name}</p>
                  {lastReceipt.receipt.customer_phone && (
                    <p><strong>Телефон:</strong> {lastReceipt.receipt.customer_phone}</p>
                  )}
                </div>
                
                <table className="receipt-table">
                  <thead>
                    <tr>
                      <th>Товар</th>
                      <th>Кол-во</th>
                      <th>Цена</th>
                      <th>Сумма</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lastReceipt.items.map((item: any) => (
                      <tr key={item.id_receipt_item}>
                        <td>{item.book_name}</td>
                        <td>{item.quantity}</td>
                        <td>{item.price_at_moment} ₽</td>
                        <td>{item.total} ₽</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                
                <div className="receipt-footer">
                  <p><strong>Способ оплаты:</strong> {lastReceipt.receipt.payment_type === 'cash' ? 'Наличные' : 
                    lastReceipt.receipt.payment_type === 'card' ? 'Банковская карта' : 'Онлайн оплата'}</p>
                  <h3>Итого: {lastReceipt.receipt.total_sum} ₽</h3>
                </div>
                
                <button className="print-btn" onClick={() => window.print()}>🖨️ Печать чека</button>
                <button className="close-btn" onClick={() => setShowReceipt(false)}>Закрыть</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Sales;