import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaTicketAlt,
  FaClock,
  FaCheckCircle,
  FaExclamationCircle,
  FaArrowLeft,
} from 'react-icons/fa';

import styles from './EmployeeDashboard.module.css';

function EmployeeDashboard() {
  const username =
    localStorage.getItem('employeeUsername') ||
    localStorage.getItem('username') ||
    'موظف الدعم الفني';

  const employeeId = localStorage.getItem('employeeId');

  const [tickets, setTickets] = useState([]);

  useEffect(() => {
    const loadTickets = () => {
      const savedTickets = JSON.parse(
        localStorage.getItem('tickets') || '[]'
      );

      setTickets(savedTickets);
    };

    loadTickets();

    window.addEventListener('storage', loadTickets);
    window.addEventListener('ticketsUpdated', loadTickets);

    return () => {
      window.removeEventListener('storage', loadTickets);
      window.removeEventListener('ticketsUpdated', loadTickets);
    };
  }, []);

  // التذاكر المرتبطة بالموظف الحالي
  const employeeTickets = tickets.filter(
    (ticket) =>
      String(ticket.assignedEmployeeId) === String(employeeId) ||
      String(ticket.handledByEmployeeId) === String(employeeId)
  );

  // إحصائيات التذاكر
  const newTickets = employeeTickets.filter(
    (ticket) => ticket.status === 'new'
  );

  const inProgressTickets = employeeTickets.filter(
    (ticket) => ticket.status === 'inProgress'
  );

  const resolvedTickets = employeeTickets.filter(
    (ticket) => ticket.status === 'resolved'
  );

  const stats = [
    {
      title: 'إجمالي التذاكر',
      count: employeeTickets.length,
      icon: <FaTicketAlt />,
      color: 'blue',
    },
    {
      title: 'التذاكر الجديدة',
      count: newTickets.length,
      icon: <FaExclamationCircle />,
      color: 'orange',
    },
    {
      title: 'قيد المعالجة',
      count: inProgressTickets.length,
      icon: <FaClock />,
      color: 'purple',
    },
    {
      title: 'بانتظار تقييم العميل',
      count: resolvedTickets.length,
      icon: <FaCheckCircle />,
      color: 'green',
    },
  ];

  const priorityLabels = {
    high: 'عالية',
    medium: 'متوسطة',
    low: 'منخفضة',
  };

  const statusLabels = {
    new: 'جديدة',
    inProgress: 'قيد المعالجة',
    resolved: 'تمت المعالجة',
    closed: 'مغلقة',
  };

  const getPriorityClass = (priority) => {
    if (priority === 'high') return styles.high;
    if (priority === 'medium') return styles.medium;
    return styles.low;
  };

  const getStatusClass = (status) => {
    if (status === 'new') return styles.new;
    if (status === 'inProgress') return styles.inProgress;

    if (status === 'resolved' || status === 'closed') {
      return styles.resolved;
    }

    return '';
  };

  // أحدث التذاكر المرتبطة بالموظف
  const recentTickets = [...employeeTickets]
    .sort((a, b) => {
      const dateA = new Date(a.createdAt || a.date || 0).getTime();
      const dateB = new Date(b.createdAt || b.date || 0).getTime();

      return dateB - dateA;
    })
    .slice(0, 5);

  return (
    <main className={styles.dashboard} dir="rtl">

      {/* عنوان الصفحة */}
      <div className={styles.pageHeader}>
        <div>
          <h1>لوحة التحكم</h1>
          <p>
            مرحبًا {username}، إليك ملخص تذاكرك في نظام الدعم الفني.
          </p>
        </div>
      </div>

      {/* الإحصائيات */}
      <section className={styles.statsGrid}>
        {stats.map((stat, index) => (
          <div className={styles.statCard} key={index}>
            <div className={`${styles.statIcon} ${styles[stat.color]}`}>
              {stat.icon}
            </div>

            <div>
              <p>{stat.title}</p>
              <h2>{stat.count}</h2>
            </div>
          </div>
        ))}
      </section>

      {/* أحدث التذاكر */}
      <section className={styles.ticketsSection}>

        <div className={styles.sectionHeader}>
          <div>
            <h2>أحدث التذاكر</h2>
            <p>آخر التذاكر المسندة إليك</p>
          </div>

          <Link
            to="/employee/tickets"
            className={styles.viewAll}
          >
            عرض الكل
            <FaArrowLeft />
          </Link>
        </div>

        {recentTickets.length > 0 ? (
          <div className={styles.tableWrapper}>
            <table className={styles.ticketsTable}>
              <thead>
                <tr>
                  <th>رقم التذكرة</th>
                  <th>عنوان المشكلة</th>
                  <th>النظام</th>
                  <th>الأولوية</th>
                  <th>الحالة</th>
                  <th>التاريخ</th>
                </tr>
              </thead>

              <tbody>
                {recentTickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td>#{ticket.id}</td>

                    <td>{ticket.title}</td>

                    <td>{ticket.system || 'غير محدد'}</td>

                    <td>
                      <span
                        className={`${styles.badge} ${getPriorityClass(ticket.priority)}`}
                      >
                        {priorityLabels[ticket.priority] || 'غير محددة'}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`${styles.badge} ${getStatusClass(ticket.status)}`}
                      >
                        {statusLabels[ticket.status] || 'غير محددة'}
                      </span>
                    </td>

                    <td>{ticket.date || 'غير محدد'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.emptyState}>
            <FaTicketAlt />
            <h3>لا توجد تذاكر مسندة إليك حتى الآن</h3>
            <p>ستظهر التذاكر هنا عند إسنادها إليك.</p>
          </div>
        )}

      </section>

    </main>
  );
}

export default EmployeeDashboard;