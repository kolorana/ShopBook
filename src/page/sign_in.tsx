// pages/SignIn.tsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoke } from '@tauri-apps/api/core';
import './sign_in.css';

function SignIn() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false); // добавляем состояние загрузки
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    
    e.preventDefault();
    setError('');
    
    if (!username.trim()) {
      setError('Пожалуйста, введите логин или email');
      return;
    }
    
    if (!password.trim()) {
      setError('Пожалуйста, введите пароль');
      return;
    }
    
    setIsLoading(true); // начинаем загрузку
    
    try {
      console.log('Отправляем:', { username_or_email: username, password });
      
      const response = await invoke('auth_login_v1', { 
        params: {
          username_or_email: username,
          password: password 
        }
      });
      
      localStorage.setItem('user', JSON.stringify(response));
      navigate('/home');
    } catch (err) {
      console.error('Ошибка:', err);
      setError('Неверный логин или пароль');
    } finally {
      setIsLoading(false); // заканчиваем загрузку
    }
  };

  const handleRegister = () => {
    navigate('/register');
  };

  return (
    <div className="signin-container">
      <form onSubmit={handleSubmit}>
        <h2>Log in</h2>
        {error && <div className="error">{error}</div>}
        <input
          type="text"
          placeholder="Login or Email"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={isLoading} // блокируем во время загрузки
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={isLoading} // блокируем во время загрузки
        />
        <button type="submit" disabled={isLoading}>
          {isLoading ? 'Loading...' : 'Sign in'}
        </button>
        <div className="register-wrapper">
          <h4 className='label_register'>Don't have an account?</h4>
          <button 
            className='btn_register' 
            type="button" 
            onClick={handleRegister}
            disabled={isLoading}
          >
            Register
          </button>
        </div>
      </form>
    </div>
  );
}

export default SignIn;