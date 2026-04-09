// src/page/Profile.tsx
import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import './Profile.css';

interface UserProfile {
  id_app_user: number;
  username: string;
  email: string;
  id_role: number;
  role_name: string;
  id_customer: number | null;
  full_name: string | null;
  phone: string | null;
  id_employee: number | null;
  employee_name: string | null;
}

function Profile() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    email: ''
  });

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    try {
      setLoading(true);
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        throw new Error('Пользователь не авторизован');
      }
      const user = JSON.parse(userStr);
      
      const data = await invoke<UserProfile>('get_user_profile', { userId: user.id });
      setProfile(data);
      
      // Для администраторов и продавцов используем employee_name
      // Для покупателей используем full_name
      const displayName = data.id_role === 1 || data.id_role === 2 
        ? data.employee_name 
        : data.full_name;
      
      setFormData({
        full_name: displayName || '',
        phone: data.phone || '',
        email: data.email
      });
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    if (profile) {
      const displayName = profile.id_role === 1 || profile.id_role === 2 
        ? profile.employee_name 
        : profile.full_name;
      
      setFormData({
        full_name: displayName || '',
        phone: profile.phone || '',
        email: profile.email
      });
    }
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      const userStr = localStorage.getItem('user');
      if (!userStr) throw new Error('Пользователь не авторизован');
      const user = JSON.parse(userStr);
      
      await invoke('update_user_profile', {
        userId: user.id,
        fullName: formData.full_name,
        phone: formData.phone || null,
        email: formData.email
      });
      
      await loadProfile();
      setIsEditing(false);
      alert('Профиль успешно обновлен!');
    } catch (err) {
      alert(`Ошибка: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const getRoleDisplay = () => {
    if (!profile) return '';
    switch (profile.id_role) {
      case 1: return 'Администратор';
      case 2: return 'Продавец';
      case 3: return 'Покупатель';
      default: return profile.role_name;
    }
  };

  const getDisplayName = () => {
    if (!profile) return '';
    if (profile.id_role === 1 || profile.id_role === 2) {
      return profile.employee_name || profile.username;
    }
    return profile.full_name || profile.username;
  };

  if (loading) return <div className="loading">Загрузка профиля...</div>;
  if (error) return <div className="error">Ошибка: {error}</div>;
  if (!profile) return <div className="error">Профиль не найден</div>;

  return (
    <div className="page-container">
      <div className="page-content">
        <h1>👤 Мой профиль</h1>
        
        <div className="profile-card">
          <div className="profile-avatar">
            <div className="avatar-icon">
              {getDisplayName().charAt(0).toUpperCase()}
            </div>
          </div>
          
          <div className="profile-info">
            <div className="info-group">
              <label>Имя пользователя:</label>
              <span className="info-value">{profile.username}</span>
            </div>
            
            <div className="info-group">
              <label>Роль:</label>
              <span className={`role-badge role-${profile.id_role}`}>
                {getRoleDisplay()}
              </span>
            </div>
            
            <div className="info-group">
              <label>{(profile.id_role === 1 || profile.id_role === 2) ? 'ФИО сотрудника:' : 'ФИО:'}</label>
              {isEditing ? (
                <input
                  type="text"
                  name="full_name"
                  className="edit-input"
                  value={formData.full_name}
                  onChange={handleChange}
                  placeholder={profile.id_role === 1 || profile.id_role === 2 ? "Введите ФИО сотрудника" : "Введите ваше ФИО"}
                />
              ) : (
                <span className="info-value">{getDisplayName()}</span>
              )}
            </div>
            
            {profile.id_role === 3 && (
              <div className="info-group">
                <label>Телефон:</label>
                {isEditing ? (
                  <input
                    type="tel"
                    name="phone"
                    className="edit-input"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="+7 (XXX) XXX-XX-XX"
                  />
                ) : (
                  <span className="info-value">{profile.phone || '—'}</span>
                )}
              </div>
            )}
            
            <div className="info-group">
              <label>Email:</label>
              {isEditing ? (
                <input
                  type="email"
                  name="email"
                  className="edit-input"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              ) : (
                <span className="info-value">{profile.email}</span>
              )}
            </div>
          </div>
          
          <div className="profile-actions">
            {isEditing ? (
              <>
                <button className="save-btn" onClick={handleSave}>
                  💾 Сохранить
                </button>
                <button className="cancel-btn" onClick={handleCancel}>
                  ❌ Отмена
                </button>
              </>
            ) : (
              <button className="edit-btn" onClick={handleEdit}>
                ✏️ Редактировать профиль
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Profile;