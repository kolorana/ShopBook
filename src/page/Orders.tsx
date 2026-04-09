// src/page/Orders.tsx
import './TablePages.css';

function Orders() {
  // Временно заглушка, потом подключите реальные данные
  const orders = [
    { id: 1, date: '2024-01-15', total: 1250, status: 'Доставлен' },
    { id: 2, date: '2024-01-20', total: 890, status: 'В обработке' },
  ];

  return (
    <div className="page-container">
      <div className="page-content">
        <h1>📦 Мои заказы</h1>
        
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>№ заказа</th>
                <th>Дата</th>
                <th>Сумма</th>
                <th>Статус</th>
                <th>Действие</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={5}>
                    <div className="empty-state">
                      <span className="empty-icon">📦</span>
                      <span>У вас пока нет заказов</span>
                    </div>
                  </td>
                </tr>
              ) : (
                orders.map(order => (
                  <tr key={order.id}>
                    <td>#{order.id}</td>
                    <td>{order.date}</td>
                    <td className="price-cell">{order.total} ₽</td>
                    <td>
                      <span className={`status ${order.status === 'Доставлен' ? 'delivered' : 'processing'}`}>
                        {order.status}
                      </span>
                    </td>
                    <td>
                      <button className="action-btn">Подробнее</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Orders;