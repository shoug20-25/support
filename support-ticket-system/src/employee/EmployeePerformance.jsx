import { useEffect, useState } from 'react';
import {
  FaTicketAlt,
  FaCheckCircle,
  FaClock,
  FaStar,
  FaChartLine,
} from 'react-icons/fa';

import styles from './EmployeePerformance.module.css';
import { supabase } from '../lib/supabaseClient';

function EmployeePerformance() {
  const [tickets, setTickets] = useState([]);
  const [ratings, setRatings] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // جلب بيانات الأداء من Supabase
  useEffect(() => {
    let isMounted = true;

    const loadPerformance = async () => {
      try {
        setLoading(true);
        setLoadError('');

        // التحقق من الموظف الحالي
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          throw new Error('يرجى تسجيل الدخول مجددًا');
        }

        const employeeId = authData.user.id;

        // جلب جميع التذاكر المرتبطة بالموظف
        const { data: ticketData, error: ticketError } =
          await supabase
            .from('tickets')
            .select(`
              id,
              status,
              assigned_employee_id,
              handled_by_employee_id,
              started_at,
              resolved_at,
              closed_at
            `)
            .or(
              `assigned_employee_id.eq.${employeeId},handled_by_employee_id.eq.${employeeId}`
            );

        if (ticketError) throw ticketError;

        const employeeTickets = ticketData || [];

        // جلب تقييمات التذاكر المرتبطة بالموظف
        let ratingData = [];

        if (employeeTickets.length > 0) {
          const ticketIds = employeeTickets.map(
            (ticket) => ticket.id
          );

          const { data, error } = await supabase
            .from('ticket_ratings')
            .select('ticket_id, rating, created_at')
            .in('ticket_id', ticketIds);

          if (error) throw error;

          ratingData = data || [];
        }

        if (isMounted) {
          setTickets(employeeTickets);
          setRatings(ratingData);
        }

      } catch (error) {
        console.error('Loading performance error:', error);

        if (isMounted) {
          setLoadError(
            error.message || 'حدث خطأ أثناء تحميل بيانات الأداء'
          );
        }

      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadPerformance();

    return () => {
      isMounted = false;
    };
  }, []);

  // التذاكر التي تمت معالجتها
  const resolvedTickets = tickets.filter(
    (ticket) =>
      ['resolved', 'closed'].includes(ticket.status)
  );

  // التذاكر المغلقة
  const closedTickets = tickets.filter(
    (ticket) => ticket.status === 'closed'
  );

  // متوسط تقييم العملاء
  const averageRating = ratings.length
    ? (
        ratings.reduce(
          (total, item) => total + Number(item.rating),
          0
        ) / ratings.length
      ).toFixed(1)
    : '—';

  // متوسط وقت المعالجة
  const averageResolutionTime = (() => {
    const durations = resolvedTickets
      .filter(
        (ticket) =>
          ticket.started_at && ticket.resolved_at
      )
      .map((ticket) => {
        const start = new Date(ticket.started_at).getTime();
        const end = new Date(ticket.resolved_at).getTime();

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
      durations.reduce(
        (total, duration) => total + duration,
        0
      ) / durations.length;

    const hours = Math.floor(
      average / (1000 * 60 * 60)
    );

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
  const completionRate = tickets.length
    ? Math.round(
        (resolvedTickets.length / tickets.length) * 100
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
      description: `${ratings.length} تقييم`,
    },
  ];

  return (
    <main className={styles.page} dir="rtl">

      <div className={styles.header}>
        <div>
          <h1>الأداء</h1>
          <p>
            تابع مستوى إنجازك ومؤشرات أدائك في معالجة التذاكر.
          </p>
        </div>
      </div>

      {loading ? (
        <div className={styles.empty}>
          جارٍ تحميل بيانات الأداء...
        </div>
      ) : loadError ? (
        <div className={styles.empty}>
          {loadError}
        </div>
      ) : (
        <>

          {/* الإحصائيات */}
          <section className={styles.statsGrid}>
            {statistics.map((item, index) => (
              <div
                className={styles.statCard}
                key={index}
              >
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
                {resolvedTickets.length} من {tickets.length} تذكرة
              </span>
            </div>

            <div className={styles.progressTrack}>
              <div
                className={styles.progressFill}
                style={{
                  width: `${completionRate}%`,
                }}
              />
            </div>

          </section>

          {/* حالة عدم وجود بيانات */}
          {tickets.length === 0 && (
            <div className={styles.empty}>
              <FaChartLine />

              <h3>لا توجد بيانات أداء حتى الآن</h3>

              <p>
                ستظهر إحصائياتك هنا عند البدء في معالجة التذاكر.
              </p>
            </div>
          )}

        </>
      )}

    </main>
  );
}

export default EmployeePerformance;