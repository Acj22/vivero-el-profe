import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

const TITLES = {
  '/dashboard': 'Dashboard',
  '/articulos': 'Artículos',
  '/socios': 'Socios de Negocio',
  '/catalogos': 'Catálogos',
  '/compras': 'Compras',
  '/ventas': 'Ventas',
  '/inventario': 'Inventario',
  '/movimientos': 'Movimientos de Inventario',
  '/ajustes': 'Ajustes de Inventario',
  '/saldos': 'Saldos Iniciales',
  '/reportes': 'Reportes',
  '/configuracion': 'Configuración',
  '/usuarios': 'Usuarios del Sistema',
  '/permisos': 'Permisos por Rol',
  '/': 'Inicio',
};

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const title = Object.keys(TITLES)
    .filter(k => location.pathname.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];

  const toggleSidebar = () => {
    if (window.innerWidth <= 768) {
      setMobileOpen(o => !o);
    } else {
      setCollapsed(c => !c);
    }
  };

  return (
    <div className="app-layout">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed(c => !c)}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <div className={`main-content ${collapsed ? 'sidebar-collapsed' : ''}`}>
        <Navbar
          collapsed={collapsed}
          onMenuClick={toggleSidebar}
          title={TITLES[title] || 'Vivero El Profe'}
        />
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
