import {
  FaHeadset,
  FaTimes,
  FaSignOutAlt,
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
  return (
    <>
      {menuOpen && (
        <div
          className={styles.overlay}
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        className={`${styles.sidebar} ${
          menuOpen ? styles.sidebarOpen : ''
        }`}
      >
        <div className={styles.brand}>
          <div className={styles.brandIcon}>
            <FaHeadset />
          </div>

          <div>
            <h2>الدعم الفني</h2>
            <span>لوحة الإدارة</span>
          </div>

          <button
            className={styles.closeMenu}
            onClick={() => setMenuOpen(false)}
          >
            <FaTimes />
          </button>
        </div>

        <div className={styles.menuTitle}>
          القائمة الرئيسية
        </div>

        <nav className={styles.navigation}>
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`${styles.navItem} ${
                  activePage === item.id ? styles.active : ''
                }`}
                onClick={() => {
                  setActivePage(item.id);
                  setMenuOpen(false);
                }}
              >
                <Icon />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.adminProfile}>
            <div className={styles.avatar}>م</div>

            <div>
              <strong>مدير النظام</strong>
              <span>Administrator</span>
            </div>
          </div>

          <button
            className={styles.logoutButton}
            onClick={onLogout}
          >
            <FaSignOutAlt />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
