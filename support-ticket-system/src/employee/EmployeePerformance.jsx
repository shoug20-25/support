import { useEffect, useState } from 'react';
import {
  FaTicketAlt,
  FaCheckCircle,
  FaClock,
  FaStar,
  FaChartLine,
} from 'react-icons/fa';

import styles from './EmployeePerformance.module.css';

function EmployeePerformance() {
  const [tickets, setTickets] = useState([]);

  const employeeId = localStorage.getItem('employeeId');

  useEffect(() => {
    const loadTickets = () => {
      try {
        const savedTickets = JSON.parse(
          localStorage.getItem('tickets') || '[]'
        );

        setTickets(savedTickets);
      } catch (error) {
        console.error('Error loading performance tickets:', error);
        setTickets([]);
      }
    };

    loadTickets();

    window.addEventListener('storage', loadTickets);
    window.addEventListener('ticketsUpdated', loadTickets);

    return () => {
      window.removeEventListener('storage', loadTickets);
      window.removeEventListener('ticketsUpdated', loadTickets);
    };
  }, []);

  // جميع التذاكر المرتبطة بالموظف
  const employeeTickets = tickets.filter(
    (ticket) =>
      String(ticket.assignedEmployeeId) === String(employeeId) ||
      String(ticket.handledByEmployeeId) === String(employeeId)
  );

  // التذاكر التي تمت معالجتها
  const resolvedTickets = employeeTickets.filter(
    (ticket) =>
      ['resolved', 'closed', 'completed'].includes(ticket.status)
  );

  // التذاكر المغلقة
  const closedTickets = employeeTickets.filter(
    (ticket) => ticket.status === 'closed'
  );

  // التذاكر التي حصلت على تقييم
  const ratedTickets = employeeTickets.filter(
    (ticket) =>
      ticket.ratingSubmitted === true &&
      Number(ticket.rating) > 0
  );

  // متوسط تقييم العملاء
  const averageRating = ratedTickets.length
    ? (
        ratedTickets.reduce(
          (total, ticket) => total + Number(ticket.rating),
          0
        ) / ratedTickets.length
      ).toFixed(1)
    : '—';

  // متوسط وقت المعالجة
  const averageResolutionTime = (() => {
    const durations = resolvedTickets
      .filter((ticket) => ticket.startedAt && ticket.resolvedAt)
      .map((ticket) => {
        const start = new Date(ticket.startedAt).getTime();
        const end = new Date(ticket.resolvedAt).getTime();

        if (
          Number.isNaN(start) ||
          Number.isNaN(end) ||
          end < start
        ) {
          return null;
        }

        return end - start;
      })
      .filter((duration) => duration !== null);

    if (!durations.length) return '—';

    const average =
      durations.reduce((total, duration) => total + duration, 0) /
      durations.length;

    const hours = Math.floor(average / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;

    if (days > 0) {
      return `${days} يوم و ${remainingHours} ساعة`;
    }

    if (hours > 0) {
      return `${hours} ساعة`;
    }

    return `${Math.max(
      1,
      Math.floor(average / (1000 * 60))
    )} دقيقة`;
  })();

  // معدل الإنجاز
  const completionRate = employeeTickets.length
    ? Math.round(
        (resolvedTickets.length / employeeTickets.length) * 100
      )
    : 0;

  const statistics = [
    {
      title: 'إجمالي التذاكر المعالجة',
      value: resolvedTickets.length,
      icon: <FaTicketAlt />,
      description: 'التذاكر التي تمت معالجتها',
    },
    {
      title: 'التذاكر المغلقة',
      value: closedTickets.length,
      icon: <FaCheckCircle />,
      description: 'التذاكر التي قيّمها العملاء',
    },
    {
      title: 'متوسط وقت المعالجة',
      value: averageResolutionTime,
      icon: <FaClock />,
      description: 'من بدء المعالجة حتى انتهائها',
    },
    {
      title: 'متوسط تقييم العملاء',
      value: averageRating,
      icon: <FaStar />,
      description: `${ratedTickets.length} تقييم`,
    },
  ];

  return (
    <main className={styles.page} dir="rtl">

      {/* رأس الصفحة */}
      <div className={styles.header}>
        <div>
          <h1>الأداء</h1>
          <p>
            تابع مستوى إنجازك ومؤشرات أدائك في معالجة التذاكر.
          </p>
        </div>
      </div>

      {/* الإحصائيات */}
      <section className={styles.statsGrid}>
        {statistics.map((item, index) => (
          <div className={styles.statCard} key={index}>
            <div className={styles.statIcon}>
              {item.icon}
            </div>

            <div className={styles.statInfo}>
              <p>{item.title}</p>
              <h2>{item.value}</h2>
              <span>{item.description}</span>
            </div>
          </div>
        ))}
      </section>

      {/* معدل الإنجاز */}
      <section className={styles.progressCard}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>معدل إنجاز التذاكر</h2>
            <p>
              نسبة التذاكر التي وصلت إلى مرحلة تمت المعالجة.
            </p>
          </div>

          <FaChartLine />
        </div>

        <div className={styles.progressInfo}>
          <strong>{completionRate}%</strong>

          <span>
            {resolvedTickets.length} من {employeeTickets.length} تذكرة
          </span>
        </div>

        <div className={styles.progressTrack}>
          <div
            className={styles.progressFill}
            style={{ width: `${completionRate}%` }}
          />
        </div>
      </section>

      {/* حالة عدم وجود بيانات */}
      {employeeTickets.length === 0 && (
        <div className={styles.empty}>
          <FaChartLine />

          <h3>لا توجد بيانات أداء حتى الآن</h3>

          <p>
            ستظهر إحصائياتك هنا عند البدء في معالجة التذاكر.
          </p>
        </div>
      )}

    </main>
  );
}

export default EmployeePerformance;