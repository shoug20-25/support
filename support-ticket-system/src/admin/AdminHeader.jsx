import {
  FaBell,
  FaBars,
} from 'react-icons/fa';

import styles from './AdminDashboard.module.css';

function AdminHeader({ username, onMenuClick }) {
  return (
    <header className={styles.header}>
      <div className={styles.headerRight}>
        <button
          className={styles.menuToggle}
          onClick={onMenuClick}
          aria-label="فتح القائمة"
        >
          <FaBars />
        </button>

        <div>
          <h1>لوحة التحكم</h1>
          <p>
            مرحباً {username}، إليك ملخص أداء النظام.
          </p>
        </div>
      </div>

      <div className={styles.headerLeft}>
        <button
          className={styles.notificationButton}
          aria-label="الإشعارات"
        >
          <FaBell />
          <span></span>
        </button>

        <div className={styles.headerAvatar}>م</div>
      </div>
    </header>
  );
}

export default AdminHeader;