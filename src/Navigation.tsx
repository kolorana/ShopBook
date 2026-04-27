// src/components/Navigation.tsx
import { Link, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import './Navigation.css';

interface User {
  id: number;
  username: string;
  email: string;
  role_id: number;
  is_active: boolean;
}

function Navigation() {
  const location = useLocation();
  const [userRole, setUserRole] = useState<number | null>(null);
  const [userName, setUserName] = useState<string>('');

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user: User = JSON.parse(userStr);
        setUserRole(user.role_id);
        setUserName(user.username);
      } catch (e) {
        console.error('Ошибка парсинга user:', e);
      }
    }
  }, []);

  // Меню для покупателя (role_id = 3)
  const customerMenu = [
    { path: '/home', label: 'Каталог', icon: '📚' },
    { path: '/cart', label: 'Корзина', icon: '🛒' },
    { path: '/profile', label: 'Профиль', icon: '👤' }
  ];

  // Меню для продавца (role_id = 2)
  // В employeeMenu добавьте:
const employeeMenu = [
  { path: '/sales', label: 'Продажи', icon: '💰' },  // Страница продаж
  { path: '/inventory', label: 'Склад', icon: '🏪' },
  { path: '/supplies', label: 'Поставки', icon: '🚚' },
  { path: '/new-supply', label: 'Новая поставка', icon: '➕' },  // Новая поставка
  { path: '/customers', label: 'Покупатели', icon: '👥' },
  { path: '/profile', label: 'Профиль', icon: '👤' }
];

  // Меню для администратора (role_id = 1)
  const adminMenu = [
    { path: '/inventory', label: 'Склад', icon: '🏪' },
    { path: '/supplies', label: 'Поставки', icon: '🚚' },
    { path: '/sales', label: 'Продажи', icon: '💰' },
    { path: '/new-supply', label: 'Новая поставка', icon: '➕' },
    // { path: '/customers', label: 'Покупатели', icon: '👥' },
    { path: '/employees', label: 'Сотрудники', icon: '👔' },
    { path: '/profile', label: 'Профиль', icon: '👤' }
  ];

  let menuItems = customerMenu;
  if (userRole === 2) {
    menuItems = employeeMenu;
  } else if (userRole === 1) {
    menuItems = adminMenu;
  }

  const handleLogout = () => {
    localStorage.removeItem('user');
    window.location.href = '/signin';
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div className="logo">
          <span className="logo-icon">📖</span>
          <span className="logo-text">BookStore</span>
        </div>
        <div className="user-info">
          <span className="user-icon">👤</span>
          <span className="user-name">{userName || 'Гость'}</span>
        </div>
      </div>
      
      <nav className="sidebar-nav">
        {menuItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`sidebar-link ${location.pathname === item.path ? 'active' : ''}`}
          >
            <span className="sidebar-icon">{item.icon}</span>
            <span className="sidebar-label">{item.label}</span>
          </Link>
        ))}
      </nav>
      
      <div className="sidebar-footer">
        <button className="logout-btn" onClick={handleLogout}>
          <span className="logout-icon">🚪</span>
          <span className="logout-label">Выйти</span>
        </button>
      </div>
    </div>
  );
}

export default Navigation;