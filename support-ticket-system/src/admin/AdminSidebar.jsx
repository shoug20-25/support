import { useState } from 'react';
import {
  FaHeadset,
  FaTimes,
  FaSignOutAlt,
  FaChevronDown,
  FaCog,
} from 'react-icons/fa';

import styles from './AdminSidebar.module.css';

function AdminSidebar({
  menuItems,
  activePage,
  setActivePage,
  menuOpen,
  setMenuOpen,
  onLogout,
  onSettings,
}) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const selectPage = (page) => {
    setActivePage(page);
    setMenuOpen(false);
    setProfileMenuOpen(false);
  };

  return (
    <>
      {menuOpen && (
        <button
          className={styles.overlay}
          onClick={() => setMenuOpen(false)}
          aria-label="إغلاق القائمة"
          type="button"
        />
      )}

      <aside
        className={`${styles.sidebar} ${
          menuOpen ? styles.sidebarOpen : styles.sidebarClosed
        }`}
        dir="rtl"
        aria-label="القائمة الجانبية للإدارة"
      >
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

        <div className={styles.adminProfileWrap}>
          <button
            className={styles.adminProfile}
            type="button"
            onClick={() => setProfileMenuOpen((open) => !open)}
            aria-expanded={profileMenuOpen}
            aria-label="خيارات مدير النظام"
          >
            <span className={styles.avatar}>م</span>
            <span className={styles.profileText}>
              <strong>مدير النظام</strong>
              <span>Administrator</span>
            </span>
            <FaChevronDown className={styles.profileMenuArrow} />
          </button>

          {profileMenuOpen && (
            <div className={styles.profileMenu}>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setMenuOpen(false);
                  onSettings?.();
                }}
              >
                <FaCog />
                <span>إعدادات النظام</span>
              </button>
            </div>
          )}
        </div>

        <div className={styles.menuTitle}>القائمة الرئيسية</div>

        <nav className={styles.navigation}>
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`${styles.navItem} ${
                  activePage === item.id ? styles.active : ''
                }`}
                onClick={() => selectPage(item.id)}
                type="button"
                title={item.label}
              >
                <Icon aria-hidden="true" />
                <span className={styles.navLabel}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <button
          className={styles.logoutButton}
          onClick={onLogout}
          type="button"
          title="تسجيل الخروج"
        >
          <FaSignOutAlt aria-hidden="true" />
          <span className={styles.navLabel}>تسجيل الخروج</span>
        </button>
      </aside>
    </>
  );
}

export default AdminSidebar;
