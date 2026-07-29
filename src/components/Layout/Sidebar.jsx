import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Package, Users, ShoppingCart, Tag, Archive,
  BarChart2, Settings, ChevronLeft, ChevronRight, RefreshCw,
  BookOpen, Layers, Sliders, Database, UserCog, ShieldCheck, Leaf
} from 'lucide-react';
import { useConfig } from '../../contexts/ConfigContext';
import { useAuth } from '../../contexts/AuthContext';

const NAV = [
  {
    label: 'Principal',
    items: [
      { to: '/', icon: <Layers size={18} />, label: 'Inicio' },
      { to: '/dashboard', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
    ],
  },
  {
    label: 'Catálogos',
    items: [
      { to: '/articulos', icon: <Tag size={18} />, label: 'Artículos' },
      { to: '/socios', icon: <Users size={18} />, label: 'Socios de Negocio' },
      { to: '/catalogos', icon: <BookOpen size={18} />, label: 'Catálogos' },
    ],
  },
  {
    label: 'Operaciones',
    items: [
      { to: '/compras', icon: <ShoppingCart size={18} />, label: 'Compras' },
      { to: '/ventas', icon: <Layers size={18} />, label: 'Ventas' },
    ],
  },
  {
    label: 'Inventario',
    items: [
      { to: '/inventario', icon: <Archive size={18} />, label: 'Inventario' },
      { to: '/movimientos', icon: <RefreshCw size={18} />, label: 'Movimientos' },
      { to: '/ajustes', icon: <Sliders size={18} />, label: 'Ajustes' },
      { to: '/saldos', icon: <Database size={18} />, label: 'Saldos Iniciales' },
    ],
  },
  {
    label: 'Análisis',
    items: [
      { to: '/reportes', icon: <BarChart2 size={18} />, label: 'Reportes' },
    ],
  },
  {
    label: 'Sistema',
    items: [
      { to: '/configuracion', icon: <Settings size={18} />, label: 'Configuración' },
      { to: '/usuarios', icon: <UserCog size={18} />, label: 'Usuarios', adminOnly: true },
      { to: '/permisos', icon: <ShieldCheck size={18} />, label: 'Permisos', adminOnly: true },
    ],
  },
];

export default function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }) {
  const { config } = useConfig();
  const { can } = useAuth();
  const location = useLocation();

  return (
    <>
      {mobileOpen && (
        <div className="sidebar-overlay" onClick={onMobileClose} />
      )}
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        {/* Encabezado del Logo */}
        <div className="sidebar-logo" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {config.logoUrl ? (
            <img
              src={config.logoUrl}
              alt="Logo"
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                objectFit: 'cover',
                border: '1px solid var(--color-border)',
                flexShrink: 0,
              }}
            />
          ) : (
            <div style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: 'linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}>
              <Leaf size={16} color="#fff" />
            </div>
          )}

          {!collapsed && (
            <div className="sidebar-logo-text">
              <h2>{config.nombre || 'Vivero "El Profe"'}</h2>
              <span>Sistema de Gestión</span>
            </div>
          )}
        </div>

        {/* Navegación */}
        <nav className="sidebar-nav">
          {NAV.map(section => {
            const visibleItems = section.items.filter(item => !item.adminOnly || can('admin'));
            if (visibleItems.length === 0) return null;
            return (
              <div className="nav-section" key={section.label}>
                {!collapsed && (
                  <div className="nav-section-label">{section.label}</div>
                )}
                {visibleItems.map(item => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                    onClick={onMobileClose}
                    title={collapsed ? item.label : undefined}
                  >
                    {item.icon}
                    {!collapsed && <span className="nav-item-text">{item.label}</span>}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>

        {/* Footer / Colapsar */}
        <div className="sidebar-footer">
          <button
            className="btn-icon"
            onClick={onToggle}
            title={collapsed ? 'Expandir menú' : 'Colapsar menú'}
            style={{ width: '100%', justifyContent: 'center', display: 'flex' }}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>
      </aside>
    </>
  );
}