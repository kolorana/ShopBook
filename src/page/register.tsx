// pages/Register.tsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoke } from '@tauri-apps/api/core';
import './sign_in.css';

function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!username.trim()) {
      setError('Введите логин');
      return;
    }

    if (!email.trim()) {
      setError('Введите email');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError('Введите корректный email');
      return;
    }

    if (!password.trim()) {
      setError('Введите пароль');
      return;
    }

    if (password.length < 4) {
      setError('Пароль должен быть минимум 4 символа');
      return;
    }

    setIsLoading(true);

    try {
      const message = await invoke('auth_register_v1', {
        username: username.trim(),
        email: email.trim(),
        password: password,
        user_type: "customer" 
      });
      
      setSuccess(message as string);
      setTimeout(() => navigate('/signin'), 2000);
    } catch (err) {
      console.error('Ошибка регистрации:', err);
      setError('Ошибка регистрации: ' + err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="signin-container">
      <form onSubmit={handleRegister}>
        <h2>Регистрация</h2>
        {error && <div className="error">{error}</div>}
        {success && <div className="success">{success}</div>}
        
        <input
          type="text"
          placeholder="Логин"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={isLoading}
          required
        />
        
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={isLoading}
          required
        />
        
        <input
          type="password"
          placeholder="Пароль"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={isLoading}
          required
        />
        
        <button type="submit" disabled={isLoading}>
          {isLoading ? 'Регистрация...' : 'Зарегистрироваться'}
        </button>
        
        <div className="register-wrapper">
          <h4 className='label_register'>Уже есть аккаунт?</h4>
          <button 
            className='btn_register' 
            type="button" 
            onClick={() => navigate('/signin')}
            disabled={isLoading}
          >
            Войти
          </button>
        </div>
      </form>
    </div>
  );
}

export default Register;