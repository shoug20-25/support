import { useNavigate } from 'react-router-dom';
import { FaUserCircle } from 'react-icons/fa';

import NotificationBell from '../NotificationBell';
import styles from './Header.module.css';

function Header() {
  const navigate = useNavigate();

  const username = localStorage.getItem('username') || 'المستخدم';

  return (
    <header className={styles.header} dir="rtl">
      <div className={styles.welcome}>
        <h2>مرحباً بك في نظام الدعم الفني</h2>
        <p>نسعد بخدمتك ومساعدتك</p>
      </div>

      <div className={styles.actions}>
        <NotificationBell />

        <button
          type="button"
          className={styles.userInfo}
          onClick={() => navigate('/profile')}
          aria-label="الانتقال إلى الملف الشخصي"
        >
          <FaUserCircle />
          <span>{username}</span>
        </button>
      </div>
    </header>
  );
}

export default Header;