import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// Contexts
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ConfigProvider } from './contexts/ConfigContext';
import { ToastProvider } from './contexts/ToastContext';

// Layout
import AppLayout from './components/Layout/AppLayout';
import PrivateRoute from './components/Auth/PrivateRoute';

// Modules
import Login from './modules/auth/Login';
import Inicio from './modules/inicio/Inicio';
import Dashboard from './modules/dashboard/Dashboard';
import Articulos from './modules/articulos/Articulos';
import Socios from './modules/socios/Socios';
import Catalogos from './modules/catalogos/Catalogos';
import Compras from './modules/compras/Compras';
import Ventas from './modules/ventas/Ventas';
import Inventario from './modules/inventario/Inventario';
import Movimientos from './modules/movimientos/Movimientos';
import AjustesInventario from './modules/ajustes/AjustesInventario';
import SaldosIniciales from './modules/saldos/SaldosIniciales';
import Reportes from './modules/reportes/Reportes';
import Configuracion from './modules/configuracion/Configuracion';
import Usuarios from './modules/usuarios/Usuarios';
import Permisos from './modules/usuarios/Permisos';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <ConfigProvider>
            <BrowserRouter>
              <Routes>
                {/* Ruta pública */}
                <Route path="/login" element={<Login />} />

                {/* Rutas del sistema (Protegidas) */}
                <Route
                  path="/"
                  element={
                    <PrivateRoute>
                      <AppLayout />
                    </PrivateRoute>
                  }
                >
                  <Route index element={<Inicio />} />
                  <Route path="dashboard" element={<Dashboard />} />
                  <Route path="articulos" element={<Articulos />} />
                  <Route path="socios" element={<Socios />} />
                  <Route path="catalogos" element={<Catalogos />} />
                  <Route path="compras" element={<Compras />} />
                  <Route path="ventas" element={<Ventas />} />
                  <Route path="inventario" element={<Inventario />} />
                  <Route path="movimientos" element={<Movimientos />} />
                  <Route path="ajustes" element={<AjustesInventario />} />
                  <Route path="saldos" element={<SaldosIniciales />} />
                  <Route path="reportes" element={<Reportes />} />
                  <Route path="configuracion" element={<Configuracion />} />
                  <Route path="usuarios" element={<Usuarios />} />
                  <Route path="permisos" element={<Permisos />} />
                </Route>

                {/* Redirección por defecto */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </ConfigProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
