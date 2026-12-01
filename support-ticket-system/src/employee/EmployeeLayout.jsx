import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { FaBell } from 'react-icons/fa';

import EmployeeSidebar from './EmployeeSidebar';
import styles from './EmployeeLayout.module.css';

function EmployeeLayout() {
  const username = localStorage.getItem('username');

  const [menuOpen, setMenuOpen] = useState(
    () => window.innerWidth > 768
  );

  const toggleMenu = () => {
    setMenuOpen((previous) => !previous);
  };

  const closeMenu = () => {
    if (window.innerWidth <= 768) {
      setMenuOpen(false);
    }
  };

  return (
    <div className={styles.layout} dir="rtl">

      {menuOpen && (
        <div
          className={styles.menuOverlay}
          onClick={closeMenu}
        />
      )}

      <EmployeeSidebar
        isOpen={menuOpen}
        onClose={closeMenu}
      />

      <div className={styles.main}>

        <header className={styles.header}>

          <div className={styles.headerTitle}>
            <button
              type="button"
              className={styles.menuButton}
              onClick={toggleMenu}
              aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? '✕' : '☰'}
            </button>

            <div>
              <h3>بوابة الموظف</h3>
              <span>إدارة ومتابعة تذاكر الدعم الفني</span>
            </div>
          </div>

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.notification}
              aria-label="الإشعارات"
            >
              <FaBell />
            </button>

            <span className={styles.username}>
              {username}
            </span>
          </div>

        </header>

        <section className={styles.content}>
          <Outlet />
        </section>

      </div>
    </div>
  );
}

export default EmployeeLayout;