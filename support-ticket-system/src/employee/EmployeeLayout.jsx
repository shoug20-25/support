import { Outlet } from 'react-router-dom';
import { FaBell } from 'react-icons/fa';

import EmployeeSidebar from './EmployeeSidebar';
import styles from './EmployeeLayout.module.css';

function EmployeeLayout() {
  const username = localStorage.getItem('username');

  return (
    <div className={styles.layout} dir="rtl">

      <EmployeeSidebar />

      <div className={styles.main}>

        <header className={styles.header}>
          <div>
            <h3>بوابة الموظف</h3>
            <span>إدارة ومتابعة تذاكر الدعم الفني</span>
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