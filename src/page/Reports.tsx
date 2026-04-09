// src/page/Reports.tsx
import './Reports.css';

function Reports() {
  return (
    <div className="page-container">
      <div className="page-content">
        <h1>📈 Отчеты</h1>
        
        <div className="reports-grid">
          <div className="report-card">
            <div className="report-icon">📊</div>
            <h3>Отчет по продажам</h3>
            <p>Анализ продаж за период</p>
            <button className="report-btn">Сформировать</button>
          </div>
          
          <div className="report-card">
            <div className="report-icon">📚</div>
            <h3>Оборот книг</h3>
            <p>Популярность книг</p>
            <button className="report-btn">Сформировать</button>
          </div>
          
          <div className="report-card">
            <div className="report-icon">👥</div>
            <h3>Активность покупателей</h3>
            <p>Статистика покупателей</p>
            <button className="report-btn">Сформировать</button>
          </div>
          
          <div className="report-card">
            <div className="report-icon">🏪</div>
            <h3>Остатки на складе</h3>
            <p>Текущие остатки</p>
            <button className="report-btn">Сформировать</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Reports;