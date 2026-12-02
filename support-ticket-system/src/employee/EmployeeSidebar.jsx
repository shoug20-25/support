import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';

import {
  FaThLarge,
  FaTicketAlt,
  FaClipboardList,
  FaChartBar,
  FaSignOutAlt,
} from 'react-icons/fa';

import styles from './EmployeeSidebar.module.css';

function EmployeeSidebar({ isOpen, onClose }) {
  const navigate = useNavigate();
  const username = localStorage.getItem('username');
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const menuItems = [
  {
    title: 'لوحة التحكم',
    path: '/employee/dashboard',
    icon: <FaThLarge />,
  },
  {
    title: 'التذاكر المسندة',
    path: '/employee/tickets',
    icon: <FaTicketAlt />,
  },
  {
    title: 'جميع التذاكر',
    path: '/employee/all-tickets',
    icon: <FaClipboardList />,
  },
  {
    title: 'الأداء',
    path: '/employee/performance',
    icon: <FaChartBar />,
  },
  {
    title: 'التقييمات',
    path: '/employee/reviews',
    icon: <FaChartBar />,
  },
];

  const handleLogout = () => {
    localStorage.removeItem('username');
    localStorage.removeItem('role');
    localStorage.removeItem('employeeId');

    setShowLogoutModal(false);
    navigate('/login');
  };

  return (
    <>
      <aside
        className={`${styles.sidebar} ${
          isOpen ? styles.sidebarOpen : styles.sidebarCollapsed
        }`}
        dir="rtl"
      >
        {/* الشعار */}
        <div className={styles.logo}>
          <h2>ماتركس</h2>
          <span>بوابة الدعم الفني</span>
        </div>

        {/* بيانات الموظف */}
        <div className={styles.profile}>
          <div className={styles.avatar}>
            {username?.charAt(0).toUpperCase() || '?'}
          </div>

          <div className={styles.profileInfo}>
            <h4>{username || 'الموظف'}</h4>
            <span>موظف الدعم الفني</span>
          </div>
        </div>

        {/* القائمة الرئيسية */}
        <nav className={styles.navigation}>
          <p className={styles.menuTitle}>القائمة الرئيسية</p>

          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end
              className={({ isActive }) =>
                `${styles.menuItem} ${isActive ? styles.active : ''}`
              }
              onClick={onClose}
            >
              {item.icon}
              <span>{item.title}</span>
            </NavLink>
          ))}
        </nav>

        {/* تسجيل الخروج */}
        <button
          type="button"
          className={styles.logout}
          onClick={() => setShowLogoutModal(true)}
        >
          <FaSignOutAlt />
          <span>تسجيل الخروج</span>
        </button>
      </aside>

      {/* نافذة تأكيد تسجيل الخروج */}
      {showLogoutModal && (
        <div
          className={styles.modalOverlay}
          onClick={() => setShowLogoutModal(false)}
        >
          <div
            className={styles.modal}
            onClick={(event) => event.stopPropagation()}
            dir="rtl"
          >
            <div className={styles.modalIcon}>
              <FaSignOutAlt />
            </div>

            <h3>تسجيل الخروج</h3>

            <p>هل أنت متأكد من رغبتك في تسجيل الخروج؟</p>

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.confirmButton}
                onClick={handleLogout}
              >
                تسجيل الخروج
              </button>

              <button
                type="button"
                className={styles.cancelButton}
                onClick={() => setShowLogoutModal(false)}
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default EmployeeSidebar;