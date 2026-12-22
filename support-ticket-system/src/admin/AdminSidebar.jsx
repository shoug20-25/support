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
        {/* الشعار */}
        <div className={styles.logo}>
          <div className={styles.logoIcon}>
            <FaHeadset />
          </div>

          <div className={styles.logoText}>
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

        {/* زر التصغير والتوسيع */}
        <button
          className={styles.collapseButton}
          onClick={toggleCollapsed}
          type="button"
          title={collapsed ? 'توسيع القائمة' : 'تصغير القائمة'}
        >
          {collapsed ? <FaChevronLeft /> : <FaChevronRight />}

          <span>
            {collapsed ? 'توسيع القائمة' : 'تصغير القائمة'}
          </span>
        </button>

        {/* بيانات المدير */}
        <div className={styles.profile}>
          <div className={styles.avatar}>م</div>

          <div className={styles.profileInfo}>
            <h4>مدير النظام</h4>
            <span>Administrator</span>
          </div>
        </div>

        {/* القائمة الرئيسية */}
        <nav className={styles.navigation}>
          <div className={styles.menuTitle}>
            القائمة الرئيسية
          </div>

          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`
                  ${styles.menuItem}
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

                <span className={styles.menuLabel}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* تسجيل الخروج */}
        <button
          className={styles.logout}
          onClick={onLogout}
          type="button"
          title={collapsed ? 'تسجيل الخروج' : ''}
        >
          <FaSignOutAlt />

          <span>تسجيل الخروج</span>
        </button>
      </aside>
    </>
  );
}

export default AdminSidebar;
