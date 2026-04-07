// Navigation.tsx
import { Link } from 'react-router-dom';

function Navigation() {
  return (
    <nav style={{ 
      background: '#FEEDD0', 
      padding: '10px', 
      display: 'flex', 
      gap: '20px' 
    }}>
      <Link to="/home" style={{ color: '#6C2B2B', textDecoration: 'none' }}>
        Главная
      </Link>
      <Link to="/shope" style={{ color: '#6C2B2B', textDecoration: 'none' }}>
        Магазин
      </Link>
      <Link to="/order" style={{ color: '#6C2B2B', textDecoration: 'none' }}>
        Заказы
      </Link>
      <Link to="/setting" style={{ color: '#6C2B2B', textDecoration: 'none' }}>
        Настройки
      </Link>
    </nav>
  );
}

export default Navigation;