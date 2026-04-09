// src/page/Dashboard.tsx
import './Dashboard.css';

function Dashboard() {
  const stats = {
    totalBooks: 1250,
    totalSales: 34200,
    totalCustomers: 89,
    lowStock: 5
  };

  return (
    <div className="page-container">
      <div className="page-content">
        <h1>📊 Панель управления</h1>
        
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon">📚</div>
            <div className="stat-info">
              <h3>Всего книг</h3>
              <p>{stats.totalBooks}</p>
            </div>
          </div>
          
          <div className="stat-card">
            <div className="stat-icon">💰</div>
            <div className="stat-info">
              <h3>Продажи</h3>
              <p>{stats.totalSales} ₽</p>
            </div>
          </div>
          
          <div className="stat-card">
            <div className="stat-icon">👥</div>
            <div className="stat-info">
              <h3>Покупатели</h3>
              <p>{stats.totalCustomers}</p>
            </div>
          </div>
          
          <div className="stat-card">
            <div className="stat-icon">⚠️</div>
            <div className="stat-info">
              <h3>Мало на складе</h3>
              <p>{stats.lowStock}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;