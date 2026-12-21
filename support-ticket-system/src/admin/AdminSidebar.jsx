import { useState } from 'react';

import {
  FaHeadset,
  FaTimes,
  FaSignOutAlt,
  FaChevronLeft,
  FaChevronRight,
} from 'react-icons/fa';

import styles from './AdminSidebar.module.css';

function AdminSidebar({
  menuItems,
  activePage,
  setActivePage,
  menuOpen,
  setMenuOpen,
  onLogout,
}) {
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem('adminSidebarCollapsed') === 'true';
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('adminSidebarCollapsed', String(next));
      return next;
    });
  };

  return (
    <>
      {menuOpen && (
        <div
          className={styles.overlay}
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        className={`
          ${styles.sidebar}
          ${collapsed ? styles.collapsed : ''}
          ${menuOpen ? styles.sidebarOpen : ''}
        `}
        dir="rtl"
      >
        {/* Header */}
        <div className={styles.brand}>
          <div className={styles.brandIcon}>
            <FaHeadset />
          </div>

          <div className={styles.brandText}>
            <h2>الدعم الفني</h2>
            <span>لوحة الإدارة</span>
          </div>

          <button
            className={styles.closeMenu}
            onClick={() => setMenuOpen(false)}
            aria-label="إغلاق القائمة"
            type="button"
          >
            <FaTimes />
          </button>
        </div>

        {/* Collapse Button */}
        <button
          className={styles.collapseButton}
          onClick={toggleCollapsed}
          type="button"
          aria-label={collapsed ? 'توسيع القائمة' : 'تصغير القائمة'}
          title={collapsed ? 'توسيع القائمة' : 'تصغير القائمة'}
        >
          {collapsed ? <FaChevronLeft /> : <FaChevronRight />}
          <span>
            {collapsed ? 'توسيع القائمة' : 'تصغير القائمة'}
          </span>
        </button>

        {/* Navigation Title */}
        <div className={styles.menuTitle}>
          القائمة الرئيسية
        </div>

        {/* Navigation */}
        <nav className={styles.navigation}>
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`
                  ${styles.navItem}
                  ${activePage === item.id ? styles.active : ''}
                `}
                onClick={() => {
                  setActivePage(item.id);
                  setMenuOpen(false);
                }}
                type="button"
                title={collapsed ? item.label : ''}
              >
                <Icon />

                <span className={styles.navLabel}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className={styles.sidebarFooter}>
          <div className={styles.adminProfile}>
            <div className={styles.avatar}>م</div>

            <div className={styles.profileText}>
              <strong>مدير النظام</strong>
              <span>Administrator</span>
            </div>
          </div>

          <button
            className={styles.logoutButton}
            onClick={onLogout}
            type="button"
            title={collapsed ? 'تسجيل الخروج' : ''}
          >
            <FaSignOutAlt />

            <span className={styles.navLabel}>
              تسجيل الخروج
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;

