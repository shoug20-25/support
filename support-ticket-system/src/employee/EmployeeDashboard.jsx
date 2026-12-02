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
import { supabase } from '../lib/supabaseClient';

function EmployeeDashboard() {
  const [username, setUsername] = useState('موظف الدعم الفني');
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadDashboard = async () => {
      try {
        setLoading(true);
        setLoadError('');

        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          throw new Error('يرجى تسجيل الدخول مجددًا');
        }

        const employeeId = authData.user.id;

        const { data: profile, error: profileError } =
          await supabase
            .from('profiles')
            .select('username, full_name')
            .eq('id', employeeId)
            .single();

        if (profileError) throw profileError;

        const employeeName =
          profile?.full_name ||
          profile?.username ||
          authData.user.email ||
          'موظف الدعم الفني';

        const { data, error } = await supabase
          .from('tickets')
          .select('*')
          .or(
            `assigned_employee_id.eq.${employeeId},handled_by_employee_id.eq.${employeeId}`
          )
          .order('created_at', { ascending: false });

        if (error) throw error;

        if (isMounted) {
          setUsername(employeeName);

          setTickets(
            (data || []).map((ticket) => ({
              ...ticket,
              date: ticket.created_at
                ? new Date(ticket.created_at).toLocaleDateString('en-CA')
                : 'غير محدد',
            }))
          );
        }
      } catch (error) {
        console.error('Employee dashboard error:', error);

        if (isMounted) {
          setLoadError(
            error.message || 'حدث خطأ أثناء تحميل لوحة التحكم'
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  // إحصائيات التذاكر
  const newTickets = tickets.filter(
    (ticket) => ticket.status === 'new'
  );

  const inProgressTickets = tickets.filter(
    (ticket) => ticket.status === 'inProgress'
  );

  const resolvedTickets = tickets.filter(
    (ticket) => ticket.status === 'resolved'
  );

  const stats = [
    {
      title: 'إجمالي التذاكر',
      count: tickets.length,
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

  // أحدث التذاكر
  const recentTickets = [...tickets]
    .sort((a, b) => {
      const dateA = new Date(a.created_at || 0).getTime();
      const dateB = new Date(b.created_at || 0).getTime();

      return dateB - dateA;
    })
    .slice(0, 5);

  return (
    <main className={styles.dashboard} dir="rtl">

      <div className={styles.pageHeader}>
        <div>
          <h1>لوحة التحكم</h1>
          <p>
            مرحبًا {username}، إليك ملخص تذاكرك في نظام الدعم الفني.
          </p>
        </div>
      </div>

      {loading ? (
        <div className={styles.emptyState}>
          جارٍ تحميل بيانات لوحة التحكم...
        </div>
      ) : loadError ? (
        <div className={styles.emptyState}>
          {loadError}
        </div>
      ) : (
        <>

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

                        <td>{ticket.date}</td>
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

        </>
      )}
    </main>
  );
}

export default EmployeeDashboard;