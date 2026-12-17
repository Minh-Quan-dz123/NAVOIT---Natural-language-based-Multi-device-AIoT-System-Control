import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider} from './1_context/AuthProvider.tsx'

// cần bọc 
// BrowserRouter:	Quản lý URL, điều hướng giữa các trang, cung cấp useNavigate, useParams, useLocation...
// AuthProvider	:  Quản lý trạng thái đăng nhập, JWT, thông tin người dùng, quyền admin/user và các hàm login, logout.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
