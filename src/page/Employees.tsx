// src/page/Employees.tsx
import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import './Employees.css';

interface Employee {
  id_employee: number;
  name: string;
  id_role: number;
  role_name: string;
}

interface Role {
  id_role: number;
  name: string;
}

interface EmployeeWithUser {
  id_employee: number;
  name: string;
  id_role: number;
  role_name: string;
  username: string;
  email: string;
}

function Employees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    id_role: 2,
    username: '',
    email: '',
    password: ''
  });

  useEffect(() => {
    loadEmployees();
    loadRoles();
  }, []);

  async function loadEmployees() {
    try {
      setLoading(true);
      const data = await invoke<Employee[]>('get_employees');
      setEmployees(data);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function loadRoles() {
    try {
      const data = await invoke<Role[]>('get_roles');
      setRoles(data);
    } catch (err) {
      console.error('Ошибка загрузки ролей:', err);
    }
  }

  async function loadEmployeeForEdit(id: number) {
    try {
      const data = await invoke<EmployeeWithUser>('get_employee_with_user', { idEmployee: id });
      setFormData({
        name: data.name,
        id_role: data.id_role,
        username: data.username,
        email: data.email,
        password: ''
      });
    } catch (err) {
      console.error('Ошибка загрузки данных сотрудника:', err);
    }
  }

  const handleAdd = () => {
    setEditingEmployee(null);
    setFormData({
      name: '',
      id_role: 2,
      username: '',
      email: '',
      password: ''
    });
    setShowModal(true);
  };

  const handleEdit = async (employee: Employee) => {
    setEditingEmployee(employee);
    await loadEmployeeForEdit(employee.id_employee);
    setShowModal(true);
  };

  const handleDelete = async (id: number, name: string) => {
    if (confirm(`Вы уверены, что хотите удалить сотрудника "${name}"?`)) {
      try {
        await invoke('delete_employee', { idEmployee: id });
        await loadEmployees();
        alert('Сотрудник успешно удален');
      } catch (err) {
        alert(`Ошибка: ${err}`);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      alert('Введите имя сотрудника');
      return;
    }
    if (!formData.username.trim()) {
      alert('Введите логин');
      return;
    }
    if (!formData.email.trim()) {
      alert('Введите email');
      return;
    }
    if (!editingEmployee && !formData.password.trim()) {
      alert('Введите пароль');
      return;
    }

    try {
      if (editingEmployee) {
        await invoke('update_employee_user', {
          idEmployee: editingEmployee.id_employee,
          name: formData.name,
          idRole: formData.id_role,
          username: formData.username,
          email: formData.email
        });
        alert('Сотрудник обновлен');
      } else {
        const result = await invoke<string>('create_employee_user', {
          name: formData.name,
          idRole: formData.id_role,
          username: formData.username,
          email: formData.email,
          password: formData.password
        });
        alert(result);
      }
      setShowModal(false);
      await loadEmployees();
    } catch (err) {
      alert(`Ошибка: ${err}`);
    }
  };

  if (loading) return <div className="loading">Загрузка сотрудников...</div>;
  if (error) return <div className="error">Ошибка: {error}</div>;

  return (
    <div className="page-container">
      <div className="page-content">
        <div className="page-header">
          <h1>👔 Сотрудники</h1>
          <button className="add-btn" onClick={handleAdd}>
            + Добавить сотрудника
          </button>
        </div>
        
        <div className="stats-bar">
          <div className="stat-badge">
            Всего сотрудников: <strong>{employees.length}</strong>
          </div>
        </div>
        
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>ФИО</th>
                <th>Должность</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {employees.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={3}>
                    <div className="empty-state">
                      <span className="empty-icon">👔</span>
                      <span>Нет сотрудников</span>
                      <span className="empty-hint">Добавьте первого сотрудника</span>
                    </div>
                  </td>
                </tr>
              ) : (
                employees.map(emp => (
                  <tr key={emp.id_employee}>
                    <td className="name-cell">{emp.name}</td>
                    <td>
                      <span className={`role-badge role-${emp.id_role}`}>
                        {emp.role_name}
                      </span>
                    </td>
                    <td className="actions-cell">
                      <button 
                        className="edit-btn"
                        onClick={() => handleEdit(emp)}
                      >
                        ✏️ Редактировать
                      </button>
                      <button 
                        className="delete-btn"
                        onClick={() => handleDelete(emp.id_employee, emp.name)}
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

        {showModal && (
          <div className="modal" onClick={() => setShowModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h3>{editingEmployee ? 'Редактировать сотрудника' : 'Добавить сотрудника'}</h3>
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label>ФИО сотрудника:</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Введите ФИО"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Логин для входа:</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder="Введите логин"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Email:</label>
                  <input
                    type="email"
                    className="form-input"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="Введите email"
                    required
                  />
                </div>
                
                {!editingEmployee && (
                  <div className="form-group">
                    <label>Пароль:</label>
                    <input
                      type="password"
                      className="form-input"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Введите пароль"
                      required
                    />
                    <small className="form-hint">Минимум 4 символа</small>
                  </div>
                )}
                
                <div className="form-group">
                  <label>Должность:</label>
                  <select
                    className="form-select"
                    value={formData.id_role}
                    onChange={(e) => setFormData({ ...formData, id_role: Number(e.target.value) })}
                  >
                    {roles.map(role => (
                      <option key={role.id_role} value={role.id_role}>
                        {role.name}
                      </option>
                    ))}
                  </select>
                </div>
                
                {editingEmployee && (
                  <div className="form-info">
                    <p>⚠️ Для смены пароля используйте кнопку "Сброс пароля" в профиле пользователя</p>
                  </div>
                )}
                
                <div className="form-actions">
                  <button type="submit" className="save-btn">
                    {editingEmployee ? 'Сохранить' : 'Создать'}
                  </button>
                  <button type="button" className="cancel-btn" onClick={() => setShowModal(false)}>
                    Отмена
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Employees;