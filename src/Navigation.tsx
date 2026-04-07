// Navigation.tsx
import { Link, useLocation } from 'react-router-dom';
import './Navigation.css';

function Navigation() {
  const location = useLocation();
  
  const menuItems = [
    { path: '/home', label: 'Home', icon: '🏠' },
    { path: '/shope', label: 'Shope', icon: '🛒' },
    { path: '/order', label: 'Orders', icon: '📦' },
    { path: '/setting', label: 'Setting', icon: '⚙️' }
  ];

  return (
    <div className="sidebar">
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
    </div>
  );
}

export default Navigation;