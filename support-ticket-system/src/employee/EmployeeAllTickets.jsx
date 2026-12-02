import { useEffect, useState } from 'react';
import { FaSearch, FaTicketAlt } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import styles from './EmployeeAllTickets.module.css';
import { supabase } from '../lib/supabaseClient';

function EmployeeAllTickets() {
  const [tickets, setTickets] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadTickets = async () => {
      try {
        setLoading(true);
        setLoadError('');

        // التحقق من الموظف المسجل
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          throw new Error('يرجى تسجيل الدخول مجددًا');
        }

        // جلب التذاكر المغلقة التي عالجها الموظف
        const { data, error } = await supabase
          .from('tickets')
          .select('*')
          .eq('handled_by_employee_id', authData.user.id)
          .eq('status', 'closed')
          .order('closed_at', { ascending: false });

        if (error) throw error;

        if (isMounted) {
          const formattedTickets = (data || []).map((ticket) => ({
            ...ticket,
            handledByEmployeeId: ticket.handled_by_employee_id,
            title: ticket.title,
            system: ticket.system,
            priority: ticket.priority,
            date: ticket.created_at
              ? new Date(ticket.created_at).toLocaleDateString('en-CA')
              : 'غير محدد',
            updatedAt: ticket.closed_at,
          }));

          setTickets(formattedTickets);
        }

      } catch (error) {
        console.error('Loading employee all tickets error:', error);

        if (isMounted) {
          setLoadError(
            error.message || 'حدث خطأ أثناء تحميل التذاكر'
          );
        }

      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadTickets();

    return () => {
      isMounted = false;
    };
  }, []);

  // التذاكر المغلقة التي عالجها الموظف
  const employeeTickets = tickets.filter(
    (ticket) =>
      ticket.status === 'closed'
  );

  // البحث والتصفية
  const filteredTickets = employeeTickets.filter((ticket) => {
    const searchValue = search.trim().toLowerCase();

    const matchesSearch =
      String(ticket.id).includes(searchValue) ||
      ticket.title?.toLowerCase().includes(searchValue);

    const matchesStatus =
      statusFilter === 'all' || ticket.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const statusLabels = {
    closed: 'مغلقة',
  };

  const priorityLabels = {
    high: 'عالية',
    medium: 'متوسطة',
    low: 'منخفضة',
  };

  return (
    <main className={styles.page} dir="rtl">

      <div className={styles.header}>
        <div>
          <h1>جميع التذاكر</h1>
          <p>
            سجل التذاكر التي تمت معالجتها وإغلاقها من قِبل العملاء.
          </p>
        </div>

        <span className={styles.count}>
          {employeeTickets.length} تذكرة
        </span>
      </div>

      <section className={styles.card}>

        <div className={styles.filters}>

          <div className={styles.searchBox}>
            <FaSearch />

            <input
              type="text"
              placeholder="ابحث برقم التذكرة أو عنوان المشكلة"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">جميع الحالات</option>
            <option value="closed">مغلقة</option>
          </select>

        </div>

        {loading ? (
          <div className={styles.empty}>
            جارٍ تحميل التذاكر...
          </div>

        ) : loadError ? (
          <div className={styles.empty}>
            {loadError}
          </div>

        ) : filteredTickets.length > 0 ? (

          <div className={styles.tableWrapper}>
            <table>

              <thead>
                <tr>
                  <th>رقم التذكرة</th>
                  <th>عنوان المشكلة</th>
                  <th>النظام</th>
                  <th>الأولوية</th>
                  <th>الحالة</th>
                  <th>تاريخ الإغلاق</th>
                  <th>الإجراء</th>
                </tr>
              </thead>

              <tbody>
                {filteredTickets.map((ticket) => (
                  <tr key={ticket.id}>

                    <td>#{ticket.id}</td>

                    <td>{ticket.title}</td>

                    <td>{ticket.system || 'غير محدد'}</td>

                    <td>
                      {priorityLabels[ticket.priority] || 'غير محددة'}
                    </td>

                    <td>
                      <span
                        className={`${styles.status} ${styles.closed}`}
                      >
                        {statusLabels[ticket.status]}
                      </span>
                    </td>

                    <td>
                      {ticket.updatedAt
                        ? new Date(ticket.updatedAt).toLocaleDateString('ar-SA')
                        : ticket.date}
                    </td>

                    <td>
                      <Link
                        to={`/employee/tickets/${ticket.id}`}
                        className={styles.detailsButton}
                      >
                        عرض التفاصيل
                      </Link>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>
          </div>

        ) : (
          <div className={styles.empty}>
            <FaTicketAlt />

            <h3>
              {employeeTickets.length === 0
                ? 'لا توجد تذاكر مغلقة في السجل'
                : 'لا توجد نتائج مطابقة'}
            </h3>

            <p>
              {employeeTickets.length === 0
                ? 'ستظهر هنا التذاكر بعد إغلاقها من قِبل العملاء.'
                : 'جرّب تغيير كلمات البحث.'}
            </p>
          </div>
        )}

      </section>
    </main>
  );
}

export default EmployeeAllTickets;