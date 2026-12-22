import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  FaChartPie,
  FaTicketAlt,
  FaUsers,
  FaBuilding,
  FaCreditCard,
  FaChartLine,
  FaCog,
  FaClock,
  FaCheckCircle,
  FaExclamationCircle,
  FaSyncAlt,
  FaClipboardList,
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
import ActivityLogs from './ActivityLogs';

function AdminDashboard() {
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  const navigate = useNavigate();

  const username = localStorage.getItem('username') || 'admin';

  const [activePage, setActivePage] = useState('dashboard');
  const [menuOpen, setMenuOpen] = useState(() => window.innerWidth > 768);

  // بيانات لوحة التحكم
  const [dashboardData, setDashboardData] = useState({
    totalTickets: 0,
    newTickets: 0,
    inProgressTickets: 0,
    resolvedTickets: 0,
    closedTickets: 0,
    employees: 0,
    customers: 0,
    latestTickets: [],
  });

  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');

  const menuItems = [
    { id: 'dashboard', label: 'لوحة التحكم', icon: FaChartPie },
    { id: 'tickets', label: 'إدارة التذاكر', icon: FaTicketAlt },
    { id: 'employees', label: 'إدارة الموظفين', icon: FaUsers },
    { id: 'customers', label: 'إدارة العملاء', icon: FaBuilding },
    { id: 'subscriptions', label: 'إدارة الاشتراكات', icon: FaCreditCard },
    { id: 'reports', label: 'التقارير والإحصائيات', icon: FaChartLine },
    { id: 'activity', label: 'سجل النشاطات', icon: FaClipboardList },
  ];

  // جلب بيانات لوحة التحكم
  const loadDashboardData = async () => {
    setLoading(true);
    setDashboardError('');

    try {
      const [
        ticketsResult,
        profilesResult,
      ] = await Promise.all([
        supabase
          .from('tickets')
          .select(`
            id,
            customer_id,
            assigned_employee_id,
            handled_by_employee_id,
            title,
            priority,
            status,
            created_at
          `)
          .order('created_at', { ascending: false }),

        supabase
          .from('profiles')
          .select('id, full_name, username, role, is_active'),
      ]);

      if (ticketsResult.error) {
        throw ticketsResult.error;
      }

      if (profilesResult.error) {
        throw profilesResult.error;
      }

      const tickets = ticketsResult.data || [];
      const profiles = profilesResult.data || [];

      const profileMap = new Map(
        profiles.map((profile) => [
          profile.id,
          profile.full_name || profile.username || 'غير محدد',
        ])
      );

      // حساب حالات التذاكر
      const newTickets = tickets.filter(
        (ticket) => ticket.status === 'new'
      ).length;

      const inProgressTickets = tickets.filter(
        (ticket) => ticket.status === 'inProgress'
      ).length;

      const resolvedTickets = tickets.filter(
        (ticket) => ticket.status === 'resolved'
      ).length;

      const closedTickets = tickets.filter(
        (ticket) => ticket.status === 'closed'
      ).length;

      // أحدث خمس تذاكر
      const latestTickets = tickets.slice(0, 3).map((ticket) => ({
        id: ticket.id,
        customer:
          profileMap.get(ticket.customer_id) || 'غير محدد',
        subject: ticket.title || 'بدون عنوان',
        employee:
          profileMap.get(
            ticket.assigned_employee_id ||
            ticket.handled_by_employee_id
          ) || 'غير مسندة',
        priority: getPriorityLabel(ticket.priority),
        status: getStatusLabel(ticket.status),
        statusType: getStatusType(ticket.status),
      }));

      setDashboardData({
        totalTickets: tickets.length,
        newTickets,
        inProgressTickets,
        resolvedTickets,
        closedTickets,
        employees: profiles.filter(
          (profile) => profile.role === 'employee' && profile.is_active !== false
        ).length,
        customers: profiles.filter(
          (profile) => profile.role === 'customer' && profile.is_active !== false
        ).length,
        latestTickets,
      });

    } catch (error) {
      console.error('Dashboard loading error:', error);

      setDashboardError(
        error.message || 'حدث خطأ أثناء تحميل بيانات لوحة التحكم.'
      );
    } finally {
      setLoading(false);
    }
  };

  // ترجمة الأولوية
  const getPriorityLabel = (priority) => {
    const priorities = {
      high: 'عالية',
      medium: 'متوسطة',
      low: 'منخفضة',
    };

    return priorities[priority] || 'غير محددة';
  };

  // ترجمة الحالة
  const getStatusLabel = (status) => {
    const statuses = {
      new: 'جديدة',
      inProgress: 'قيد المعالجة',
      resolved: 'تمت المعالجة',
      closed: 'مغلقة',
    };

    return statuses[status] || 'غير محددة';
  };

  // تحديد تنسيق الحالة
  const getStatusType = (status) => {
    const types = {
      new: 'new',
      inProgress: 'progress',
      resolved: 'resolved',
      closed: 'closed',
    };

    return types[status] || 'closed';
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  // إجمالي التذاكر التي تظهر في ملخص الحالات
  const totalStatusTickets =
    dashboardData.newTickets +
    dashboardData.inProgressTickets +
    dashboardData.resolvedTickets +
    dashboardData.closedTickets;

  const getPercentage = (value) => {
    if (!totalStatusTickets) return 0;

    return (value / totalStatusTickets) * 100;
  };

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

  // تغيير القسم
  const handlePageChange = (page) => {
    setActivePage(page);
    setMenuOpen(false);
  };

  const stats = [
    {
      title: 'إجمالي التذاكر',
      value: dashboardData.totalTickets,
      icon: FaTicketAlt,
      color: 'blue',
    },
    {
      title: 'التذاكر الجديدة',
      value: dashboardData.newTickets,
      icon: FaExclamationCircle,
      color: 'orange',
    },
    {
      title: 'قيد المعالجة',
      value: dashboardData.inProgressTickets,
      icon: FaClock,
      color: 'purple',
    },
    {
      title: 'التذاكر المغلقة',
      value: dashboardData.closedTickets,
      icon: FaCheckCircle,
      color: 'green',
    },
  ];

  return (
    <div className={styles.layout} dir="rtl">

      <AdminSidebar
        menuItems={menuItems}
        activePage={activePage}
        setActivePage={handlePageChange}
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        onLogout={() => setShowLogoutModal(true)}
        onSettings={() => handlePageChange('settings')}
      />

      <main className={styles.main}>

        <AdminHeader
          username={username}
          menuOpen={menuOpen}
          onMenuClick={() => setMenuOpen((open) => !open)}
        />

        <div className={styles.content}>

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

                <button
                  type="button"
                  className={styles.viewAll}
                  onClick={loadDashboardData}
                  disabled={loading}
                >
                  <FaSyncAlt />
                  تحديث البيانات
                </button>
              </div>

              {dashboardError && (
                <div className={styles.dashboardError}>
                  <p>{dashboardError}</p>
                  <button onClick={loadDashboardData}>
                    إعادة المحاولة
                  </button>
                </div>
              )}

              {/* الإحصائيات */}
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
                      </div>

                      <p>{stat.title}</p>

                      <h3>
                        {loading
                          ? '...'
                          : stat.value.toLocaleString('en-US')}
                      </h3>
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
                      <strong>
                        {dashboardData.newTickets}
                      </strong>
                    </div>

                    <div className={styles.summaryItem}>
                      <span className={styles.orangeDot}></span>
                      <span>قيد المعالجة</span>
                      <strong>
                        {dashboardData.inProgressTickets}
                      </strong>
                    </div>

                    <div className={styles.summaryItem}>
                      <span className={styles.greenDot}></span>
                      <span>تمت المعالجة</span>
                      <strong>
                        {dashboardData.resolvedTickets}
                      </strong>
                    </div>

                    <div className={styles.summaryItem}>
                      <span className={styles.greenDot}></span>
                      <span>مغلقة</span>
                      <strong>
                        {dashboardData.closedTickets}
                      </strong>
                    </div>

                  </div>

                  <div className={styles.progressTrack}>
                    <div
                      className={styles.progressNew}
                      style={{
                        width: `${getPercentage(
                          dashboardData.newTickets
                        )}%`,
                      }}
                    />

                    <div
                      className={styles.progressWorking}
                      style={{
                        width: `${getPercentage(
                          dashboardData.inProgressTickets
                        )}%`,
                      }}
                    />

                    <div
                      className={styles.progressClosed}
                      style={{
                        width: `${getPercentage(
                          dashboardData.resolvedTickets +
                          dashboardData.closedTickets
                        )}%`,
                      }}
                    />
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

                      <strong>
                        {loading
                          ? '...'
                          : dashboardData.employees}
                      </strong>
                    </div>

                    <div>
                      <div className={styles.customerStatIcon}>
                        <FaBuilding />
                      </div>

                      <span>العملاء</span>

                      <strong>
                        {loading
                          ? '...'
                          : dashboardData.customers}
                      </strong>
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

                      {loading ? (
                        <tr>
                          <td colSpan="6">
                            جاري تحميل التذاكر...
                          </td>
                        </tr>
                      ) : dashboardData.latestTickets.length > 0 ? (
                        dashboardData.latestTickets.map((ticket) => (
                          <tr key={ticket.id}>
                            <td>#{ticket.id}</td>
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
                        ))
                      ) : (
                        <tr>
                          <td colSpan="6">
                            لا توجد تذاكر مسجلة حتى الآن.
                          </td>
                        </tr>
                      )}

                    </tbody>
                  </table>
                </div>

              </section>

            </>
          )}

          {activePage === 'tickets' && <TicketsManagement />}

          {activePage === 'employees' && <EmployeesManagement />}

          {activePage === 'customers' && <CustomersManagement />}

          {activePage === 'subscriptions' && <SubscriptionsManagement />}

          {activePage === 'reports' && <ReportsManagement />}

          {activePage === 'settings' && <SettingsManagement />}

          {activePage === 'activity' && <ActivityLogs />}

          {![
            'dashboard',
            'tickets',
            'employees',
            'customers',
            'subscriptions',
            'reports',
            'settings',
          ].includes(activePage) && (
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
