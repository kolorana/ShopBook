// src/page/Cart.tsx
import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import './TablePages.css';

interface CartItem {
  id_cart: number;
  id_book: number;
  quantity: number;
  book_name: string;
  price: number;
  authors: string;
}

function Cart() {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [customerId, setCustomerId] = useState<number | null>(null);

  useEffect(() => {
    loadCustomerId();
  }, []);

  useEffect(() => {
    if (customerId) {
      loadCart();
    }
  }, [customerId]);

  async function loadCustomerId() {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        const profile = await invoke<any>('get_user_profile', { userId: user.id });
        if (profile.id_customer) {
          setCustomerId(profile.id_customer);
        }
      }
    } catch (err) {
      console.error('Ошибка получения customer_id:', err);
    }
  }

  async function loadCart() {
    if (!customerId) return;
    
    try {
      setLoading(true);
      const data = await invoke<CartItem[]>('get_cart', { customerId });
      setCartItems(data);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function updateQuantity(cartId: number, newQuantity: number) {
    if (newQuantity < 1) return;
    
    try {
      await invoke('update_cart_item', { cartId, quantity: newQuantity });
      await loadCart();
    } catch (err) {
      alert(`Ошибка: ${err}`);
    }
  }

  async function removeItem(cartId: number, bookName: string) {
    if (confirm(`Удалить "${bookName}" из корзины?`)) {
      try {
        await invoke('remove_from_cart', { cartId });
        await loadCart();
      } catch (err) {
        alert(`Ошибка: ${err}`);
      }
    }
  }

  async function clearCart() {
    if (!customerId) return;
    if (confirm('Очистить всю корзину?')) {
      try {
        await invoke('clear_cart', { customerId });
        await loadCart();
      } catch (err) {
        alert(`Ошибка: ${err}`);
      }
    }
  }

  const totalSum = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  if (loading) return <div className="loading">Загрузка корзины...</div>;
  if (error) return <div className="error">Ошибка: {error}</div>;

  return (
    <div className="page-container">
      <div className="page-content">
        <h1>🛒 Корзина</h1>
        
        {cartItems.length > 0 && (
          <button className="clear-cart-btn" onClick={clearCart}>
            🗑️ Очистить корзину
          </button>
        )}
        
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Книга</th>
                <th>Автор</th>
                <th>Цена</th>
                <th>Количество</th>
                <th>Сумма</th>
                <th>Действие</th>
              </tr>
            </thead>
            <tbody>
              {cartItems.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={6}>
                    <div className="empty-state">
                      <span className="empty-icon">🛒</span>
                      <span>Корзина пуста</span>
                      <span className="empty-hint">Добавьте книги из каталога</span>
                    </div>
                  </td>
                </tr>
              ) : (
                cartItems.map(item => (
                  <tr key={item.id_cart}>
                    <td className="name-cell">{item.book_name}</td>
                    <td className="authors-cell">{item.authors || '—'}</td>
                    <td className="price-cell">{item.price} ₽</td>
                    <td>
                      <div className="quantity-controls">
                        <button 
                          className="quantity-btn"
                          onClick={() => updateQuantity(item.id_cart, item.quantity - 1)}
                        >-</button>
                        <span className="quantity">{item.quantity}</span>
                        <button 
                          className="quantity-btn"
                          onClick={() => updateQuantity(item.id_cart, item.quantity + 1)}
                        >+</button>
                      </div>
                    </td>
                    <td className="price-cell">{item.price * item.quantity} ₽</td>
                    <td>
                      <button 
                        className="remove-btn"
                        onClick={() => removeItem(item.id_cart, item.book_name)}
                      >
                        🗑️ Удалить
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {cartItems.length > 0 && (
          <div className="cart-footer">
            <div className="total-sum">
              <span>Итого:</span>
              <strong>{totalSum.toLocaleString()} ₽</strong>
            </div>
            <button className="checkout-btn">
              Оформить заказ 🚀
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default Cart;