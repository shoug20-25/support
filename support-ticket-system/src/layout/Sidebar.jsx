import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';

import {
FaHome,
FaUser,
FaPlusSquare,
FaFolderOpen,
FaCreditCard,
FaSignOutAlt,
} from 'react-icons/fa';

import styles from './Sidebar.module.css';
import logo from '../assets/support-logo.png';

function Sidebar({ isOpen, onClose }) {
const navigate = useNavigate();
const [showLogoutModal, setShowLogoutModal] = useState(false);

const getNavClass = ({ isActive }) =>
  `${styles.navItem} ${isActive ? styles.active : ''}`;

const handleLogout = () => {
setShowLogoutModal(false);
onClose();
navigate('/login');
};

return (
<aside
  className={`${styles.sidebar} ${
    isOpen ? styles.sidebarOpen : styles.sidebarCollapsed
  }`}
  dir="rtl"
>
{/* الشعار */}
<div className={styles.sidebarLogo}>
<img src={logo} alt="شعار الدعم الفني" />
</div>

  <div className={styles.logo}>
    <h2>نظام الدعم الفني</h2>
  </div>

  {/* القائمة الجانبية */}
  <nav className={styles.navigation}>

    <NavLink
      to="/dashboard"
      className={getNavClass}
      onClick={onClose}
    >
      <FaHome />
      <span>الرئيسية</span>
    </NavLink>

    <NavLink
      to="/profile"
      className={getNavClass}
      onClick={onClose}
    >
      <FaUser />
      <span>الملف الشخصي</span>
    </NavLink>

    <NavLink
      to="/subscriptions"
      className={getNavClass}
      onClick={onClose}
    >
      <FaCreditCard />
      <span>اشتراكاتي</span>
    </NavLink>

    {/* إنشاء تذكرة - رابط مستقل */}
    <NavLink
      to="/tickets/create"
      className={getNavClass}
      onClick={onClose}
    >
      <FaPlusSquare />
      <span>إنشاء تذكرة</span>
    </NavLink>

    {/* تذاكر الدعم الفني - رابط مستقل */}
    <NavLink
      to="/tickets"
      end 
      className={getNavClass}
      onClick={onClose}
    >
      <FaFolderOpen />
      <span>تذاكر الدعم الفني</span>
    </NavLink>

  </nav>

  {/* تسجيل الخروج */}
  <button
    type="button"
    className={styles.logoutButton}
    onClick={() => setShowLogoutModal(true)}
  >
    <FaSignOutAlt />
    <span>تسجيل الخروج</span>
  </button>

  {/* نافذة تأكيد تسجيل الخروج */}
  {showLogoutModal && (
    <div className={styles.modalOverlay}>
      <div className={styles.logoutModal} dir="rtl">

        <h3>تسجيل الخروج</h3>

        <p>هل أنت متأكد من تسجيل الخروج؟</p>

        <div className={styles.modalActions}>

          <button
            type="button"
            className={styles.confirmLogout}
            onClick={handleLogout}
          >
            نعم، تسجيل الخروج
          </button>

          <button
            type="button"
            className={styles.cancelLogout}
            onClick={() => setShowLogoutModal(false)}
          >
            لا، إلغاء
          </button>

        </div>
      </div>
    </div>
  )}
</aside>
);
}
export default Sidebar;