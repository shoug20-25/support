import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  FaChartPie,
  FaTicketAlt,
  FaUsers,
  FaBuilding,
  FaCreditCard,
  FaChartLine,
  FaCog,
  FaArrowUp,
  FaArrowDown,
  FaClock,
  FaCheckCircle,
  FaExclamationCircle,
} from 'react-icons/fa';

import { supabase } from '../lib/supabaseClient';

import styles from './AdminDashboard.module.css';

import AdminSidebar from './AdminSidebar';
import AdminHeader from './AdminHeader';
import LogoutModal from './LogoutModal';
import TicketsManagement from './TicketsManagement';
import EmployeesManagement from './EmployeesManagement';
import CustomersManagement from './CustomersManagement';
import SubscriptionsManagement from './SubscriptionsManagement';
import ReportsManagement from './ReportsManagement';
import SettingsManagement from './SettingsManagement';

function AdminDashboard() {
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  const navigate = useNavigate();

  const username = localStorage.getItem('username') || 'admin';

  // إدارة الصفحة والقائمة الجانبية
  const [activePage, setActivePage] = useState('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);

  // عناصر القائمة الجانبية
  const menuItems = [
    { id: 'dashboard', label: 'لوحة التحكم', icon: FaChartPie },
    { id: 'tickets', label: 'إدارة التذاكر', icon: FaTicketAlt },
    { id: 'employees', label: 'إدارة الموظفين', icon: FaUsers },
    { id: 'customers', label: 'إدارة العملاء', icon: FaBuilding },
    { id: 'subscriptions', label: 'إدارة الاشتراكات', icon: FaCreditCard },
    { id: 'reports', label: 'التقارير والإحصائيات', icon: FaChartLine },
    { id: 'settings', label: 'الإعدادات', icon: FaCog },

  ];

  // بيانات الإحصائيات الحالية
  const stats = [
    {
      title: 'إجمالي التذاكر',
      value: '1,248',
      change: '+12.5%',
      icon: FaTicketAlt,
      color: 'blue',
      positive: true,
    },
    {
      title: 'التذاكر الجديدة',
      value: '86',
      change: '+8.2%',
      icon: FaExclamationCircle,
      color: 'orange',
      positive: true,
    },
    {
      title: 'قيد المعالجة',
      value: '214',
      change: '-3.4%',
      icon: FaClock,
      color: 'purple',
      positive: false,
    },
    {
      title: 'التذاكر المغلقة',
      value: '948',
      change: '+15.8%',
      icon: FaCheckCircle,
      color: 'green',
      positive: true,
    },
  ];

  // أحدث التذاكر الحالية
  const tickets = [
    {
      id: '#1044',
      customer: 'شركة النور',
      subject: 'مشكلة في تسجيل الدخول',
      employee: 'أحمد الغامدي',
      priority: 'عاجلة',
      status: 'جديدة',
      statusType: 'new',
    },
    {
      id: '#1043',
      customer: 'مؤسسة الأفق',
      subject: 'طلب تحديث البيانات',
      employee: 'ريم الحربي',
      priority: 'متوسطة',
      status: 'قيد المعالجة',
      statusType: 'progress',
    },
    {
      id: '#1042',
      customer: 'متجر الواحة',
      subject: 'مشكلة في النظام',
      employee: 'نواف القحطاني',
      priority: 'منخفضة',
      status: 'مغلقة',
      statusType: 'closed',
    },
  ];

  // تسجيل الخروج
  const handleLogout = async () => {
    setLogoutLoading(true);

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error('Logout error:', error);
      setLogoutLoading(false);
      return;
    }

    localStorage.clear();
    navigate('/login', { replace: true });
  };

  // تغيير القسم وإغلاق القائمة على الجوال
  const handlePageChange = (page) => {
    setActivePage(page);
    setMenuOpen(false);
  };

  return (
    <div className={styles.layout} dir="rtl">

      {/* القائمة الجانبية */}
      <AdminSidebar
        menuItems={menuItems}
        activePage={activePage}
        setActivePage={handlePageChange}
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        onLogout={() => setShowLogoutModal(true)}
      />

      {/* المحتوى الرئيسي */}
      <main className={styles.main}>

        {/* Header */}
        <AdminHeader
          username={username}
          onMenuClick={() => setMenuOpen(true)}
        />

        {/* Dashboard Content */}
        <div className={styles.content}>

          {/* لوحة التحكم */}
          {activePage === 'dashboard' && (
            <>
              {/* عنوان الصفحة */}
              <div className={styles.pageHeading}>
                <div>
                  <h2>نظرة عامة</h2>
                  <p>
                    تابع أداء نظام الدعم الفني من مكان واحد.
                  </p>
                </div>

                <span className={styles.dateLabel}>
                  لوحة الإدارة
                </span>
              </div>

              {/* بطاقات الإحصائيات */}
              <section className={styles.statsGrid}>
                {stats.map((stat) => {
                  const Icon = stat.icon;

                  return (
                    <div
                      className={styles.statCard}
                      key={stat.title}
                    >
                      <div className={styles.statTop}>
                        <div
                          className={`${styles.statIcon} ${styles[stat.color]}`}
                        >
                          <Icon />
                        </div>

                        <span
                          className={`${styles.change} ${
                            stat.positive
                              ? styles.up
                              : styles.down
                          }`}
                        >
                          {stat.positive
                            ? <FaArrowUp />
                            : <FaArrowDown />
                          }

                          {stat.change}
                        </span>
                      </div>

                      <p>{stat.title}</p>
                      <h3>{stat.value}</h3>
                    </div>
                  );
                })}
              </section>

              {/* ملخص النظام */}
              <section className={styles.middleGrid}>

                {/* حالات التذاكر */}
                <div className={styles.panel}>
                  <div className={styles.panelHeader}>
                    <div>
                      <h3>حالات التذاكر</h3>
                      <p>توزيع التذاكر حسب الحالة</p>
                    </div>
                  </div>

                  <div className={styles.ticketSummary}>
                    <div className={styles.summaryItem}>
                      <span className={styles.blueDot}></span>
                      <span>جديدة</span>
                      <strong>86</strong>
                    </div>

                    <div className={styles.summaryItem}>
                      <span className={styles.orangeDot}></span>
                      <span>قيد المعالجة</span>
                      <strong>214</strong>
                    </div>

                    <div className={styles.summaryItem}>
                      <span className={styles.greenDot}></span>
                      <span>مغلقة</span>
                      <strong>948</strong>
                    </div>
                  </div>

                  <div className={styles.progressTrack}>
                    <div className={styles.progressNew}></div>
                    <div className={styles.progressWorking}></div>
                    <div className={styles.progressClosed}></div>
                  </div>
                </div>

                {/* إحصائيات المستخدمين */}
                <div className={styles.panel}>
                  <div className={styles.panelHeader}>
                    <div>
                      <h3>ملخص النظام</h3>
                      <p>إحصائيات المستخدمين</p>
                    </div>
                  </div>

                  <div className={styles.userStats}>
                    <div>
                      <div className={styles.userStatIcon}>
                        <FaUsers />
                      </div>

                      <span>الموظفون</span>
                      <strong>24</strong>
                    </div>

                    <div>
                      <div className={styles.customerStatIcon}>
                        <FaBuilding />
                      </div>

                      <span>العملاء</span>
                      <strong>312</strong>
                    </div>
                  </div>
                </div>

              </section>

              {/* أحدث التذاكر */}
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h3>أحدث التذاكر</h3>
                    <p>آخر التذاكر المسجلة في النظام</p>
                  </div>

                  <button
                    className={styles.viewAll}
                    onClick={() => handlePageChange('tickets')}
                  >
                    عرض الكل
                  </button>
                </div>

                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>رقم التذكرة</th>
                        <th>العميل</th>
                        <th>الموضوع</th>
                        <th>الموظف المسؤول</th>
                        <th>الأولوية</th>
                        <th>الحالة</th>
                      </tr>
                    </thead>

                    <tbody>
                      {tickets.map((ticket) => (
                        <tr key={ticket.id}>
                          <td>{ticket.id}</td>
                          <td>{ticket.customer}</td>
                          <td>{ticket.subject}</td>
                          <td>{ticket.employee}</td>
                          <td>{ticket.priority}</td>

                          <td>
                            <span
                              className={`${styles.status} ${
                                styles[ticket.statusType]
                              }`}
                            >
                              {ticket.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {/* إدارة التذاكر */}
          {activePage === 'tickets' && (
            <TicketsManagement />
          )}
          {activePage === 'employees' && (
  <EmployeesManagement />
)}
{activePage === 'customers' && (
  <CustomersManagement />
)}
{activePage === 'subscriptions' && (
  <SubscriptionsManagement />
)}
{activePage === 'reports' && (
  <ReportsManagement />
)}
{activePage === 'settings' &&  (<SettingsManagement />)}

          {/* الأقسام الأخرى */}
          {!['dashboard', 'tickets', 'employees', 'customers', 'subscriptions', 'reports', 'settings'].includes(activePage) && (
  <div className={styles.comingSoon}>
    <div className={styles.comingSoonIcon}>
      <FaCog />
    </div>

    <h2>
      {menuItems.find(
        (item) => item.id === activePage
      )?.label}
    </h2>

    <p>هذا القسم قيد التجهيز.</p>
    <span>سيتم توفير هذه الخدمة قريبًا.</span>
  </div>
)}

        </div>
      </main>

      {/* نافذة تأكيد تسجيل الخروج */}
      <LogoutModal
        isOpen={showLogoutModal}
        onConfirm={handleLogout}
        onCancel={() => setShowLogoutModal(false)}
        loading={logoutLoading}
      />

    </div>
  );
}

export default AdminDashboard;
