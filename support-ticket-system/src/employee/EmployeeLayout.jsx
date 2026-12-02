import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { FaBell, FaChevronDown, FaSignOutAlt } from 'react-icons/fa';

import EmployeeSidebar from './EmployeeSidebar';
import styles from './EmployeeLayout.module.css';

function EmployeeLayout() {
  const navigate = useNavigate();

  const username =
    localStorage.getItem('employeeUsername') || 'employee01';

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const toggleMenu = () => {
    setMenuOpen((previous) => !previous);
  };

  const closeMenu = () => {
    if (window.innerWidth <= 768) {
      setMenuOpen(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('username');
    localStorage.removeItem('employeeUsername');
    localStorage.removeItem('employeeId');
    localStorage.removeItem('role');

    navigate('/login', { replace: true });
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

            <div className={styles.headerHeading}>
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

            <div className={styles.profileWrapper}>
              <button
                type="button"
                className={styles.profileButton}
                onClick={() =>
                  setProfileOpen((previous) => !previous)
                }
                aria-expanded={profileOpen}
              >
                <span className={styles.username}>
                  مرحبًا، {username}
                </span>

                <FaChevronDown
                  className={`${styles.profileArrow} ${
                    profileOpen ? styles.profileArrowOpen : ''
                  }`}
                />
              </button>

              {profileOpen && (
                <div className={styles.profileDropdown}>
                  <button
                    type="button"
                    onClick={handleLogout}
                  >
                    <FaSignOutAlt />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              )}
            </div>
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