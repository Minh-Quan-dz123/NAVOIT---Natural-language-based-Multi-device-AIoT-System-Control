import { useContext} from 'react'
import { AuthContext } from './1_context/AuthProvider'
import { Routes, Route, Navigate} from 'react-router-dom';
import { AuthLayout } from './2_layouts/AuthLayout';
import { LoginPage } from './3_pages/LoginRegisterPage/LoginPage';
import { RegisterPage } from './3_pages/LoginRegisterPage/RegisterPage';
import { MainLayout } from './2_layouts/MainLayout';
import { HomePage } from './3_pages/MainPages/HomePage';
import { DevicePage } from './3_pages/MainPages/DevicePage';
import { MicrocontrollerPage } from './3_pages/MainPages/MicrocontrollerPage';
import { AccountPage } from './3_pages/MainPages/AccountPage';
import { AdminLayout } from './2_layouts/AdminLayout';
import { AdminHomePage } from './3_pages/AdminPages/AdminHomePage';
import { AdminUserPage } from './3_pages/AdminPages/AdminUserPage';
import { AdminDeviceTypePage } from './3_pages/AdminPages/AdminDeviceTypePage';
import { AdminMicrocontrollerTypePage } from './3_pages/AdminPages/AdminMicrocontrollerTypePage';
import { AdminMicrocontrollerPage } from './3_pages/AdminPages/AdminMicrocontrollerPage';

// App.tsx, lấy dữ liệu từ AuthContext để quyết định hiển thị giao diện nào:

function App() {
  const authContext = useContext(AuthContext);


  // 1. nếu đang loading thì return về giao diện chờ
  if(authContext == null || authContext.isLoading)
  {
    return (
        <div className="flex flex-col items-center justify-center h-screen">
            <div className="w-12 h-12 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin"></div>
            <p className="mt-4 text-gray-600">Đang tải dữ liệu...</p>
        </div>
    );
  }

  // 2. khi loading = false và authContext ko null rồi thì trả kiểm tra xem đã xác thực chưa
  if(authContext.authInfor == null || authContext.authInfor.isAuthorized == false)
  {
    // return về router login
    return (
      <Routes>
        <Route element={<AuthLayout/>}>
          <Route path = "/login" element = {<LoginPage/>}/>
          <Route path = "/register" element = {<RegisterPage/>}/>
          <Route path = "*" element = {<Navigate to="/login" replace/>}/>
        </Route>
      </Routes>
    );

  }

  // 3. Lấy role
  const role = authContext.authInfor.userCatalog?.role;

  // 4. Giao diện dành cho Admin
  if(role === "admin")
  {
      return (
          <Routes>
              <Route element={<AdminLayout/>}>

                  <Route path="/admin/home" element={<AdminHomePage/>}/>
                  <Route path="/admin/user" element={<AdminUserPage/>}/>
                  <Route path="/admin/devicetype" element={<AdminDeviceTypePage/>}/>
                  <Route path="/admin/microcontrollertype" element={<AdminMicrocontrollerTypePage/>}/>
                  <Route path="/admin/microcontroller" element={<AdminMicrocontrollerPage/>}/>
                  <Route path="/admin/account" element={<AccountPage/>}/>
                  <Route path="*" element={<Navigate to="/admin/home" replace/>}/>

              </Route>
          </Routes>
      );
  }

  // 5. Giao diện dành cho User
  if(role === "user")
  {
      return (
          <Routes>
              <Route element={<MainLayout/>}>
                  <Route path="/home" element={<HomePage/>}/>
                  <Route path="/device" element={<DevicePage/>}/>
                  <Route path="/microcontroller" element={<MicrocontrollerPage/>}/>
                  <Route path="/account" element={<AccountPage/>}/>
                  <Route path="*" element={<Navigate to="/home" replace/>}/>
              </Route>

          </Routes>
      );
  }

  // 6. Role không hợp lệ
  return (
      <div className="flex flex-col items-center justify-center h-screen gap-4">

          <p className="text-red-500">Không xác định được quyền của tài khoản.</p>

          <button className="px-4 py-2 bg-primary text-white rounded-lg"
              onClick={() =>
              {
                  sessionStorage.removeItem("access_token");
                  authContext.setAuthInfor(null);
              }}
          >
              Quay lại đăng nhập
          </button>

      </div>
  );
}

export default App
