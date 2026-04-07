// App.tsx
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import SignIn from "./page/sign_in";
import Register from "./page/register";  
import Home from "./page/home";
import Navigation from './Navigation';
import "./App.css";

function AppContent() {
  const location = useLocation();
  const hideNavigation = location.pathname === '/' ||      
                        location.pathname === '/sign_in' || 
                        location.pathname === '/register';  
  return (
    <>
      {!hideNavigation && <Navigation />}
      <Routes>
       <Route path="/" element={<SignIn />} />
        <Route path="/sign_in" element={<SignIn />} />  
        <Route path="/register" element={<Register />} />
        <Route path="/home" element={<Home />} />
        <Route path="/shope" element={<div>Магазин</div>} />
        <Route path="/order" element={<div>Заказы</div>} />
        <Route path="/setting" element={<div>Настройки</div>} />
      </Routes>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;