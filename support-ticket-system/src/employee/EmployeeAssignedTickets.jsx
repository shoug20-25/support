import { useEffect, useState } from 'react';
import { FaSearch, FaTicketAlt } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import styles from './EmployeeAssignedTickets.module.css';
import { supabase } from '../lib/supabaseClient';

function EmployeeAssignedTickets() {
  const [tickets, setTickets] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // جلب التذاكر المسندة للموظف من Supabase
  useEffect(() => {
    let isMounted = true;

    const loadTickets = async () => {
      try {
        setLoading(true);
        setLoadError('');

        // التحقق من المستخدم المسجل دخوله
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          throw new Error('يرجى تسجيل الدخول مجددًا');
        }

        // جلب التذاكر المسندة للموظف
        const { data, error } = await supabase
          .from('tickets')
          .select('*')
          .eq('assigned_employee_id', authData.user.id)
          .in('status', ['new', 'inProgress', 'resolved'])
          .order('created_at', { ascending: false });

        if (error) {
          throw error;
        }

        if (isMounted) {
          const formattedTickets = (data || []).map((ticket) => ({
            ...ticket,
            assignedEmployeeId: ticket.assigned_employee_id,
            title: ticket.title,
            date: new Date(ticket.created_at).toLocaleDateString('en-CA'),
            priority: ticket.priority,
          }));

          setTickets(formattedTickets);
        }
      } catch (error) {
        console.error('Loading employee tickets error:', error);

        if (isMounted) {
          setLoadError(error.message || 'حدث خطأ أثناء تحميل التذاكر');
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

  // جميع التذاكر المسندة للموظف باستثناء التذاكر المغلقة
  const assignedTickets = tickets.filter((ticket) =>
    ['new', 'inProgress', 'resolved'].includes(ticket.status)
  );

  // البحث والتصفية
  const filteredTickets = assignedTickets.filter((ticket) => {
    const searchValue = search.trim().toLowerCase();

    const matchesSearch =
      String(ticket.id).includes(searchValue) ||
      ticket.title?.toLowerCase().includes(searchValue);

    const matchesStatus =
      statusFilter === 'all' || ticket.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // أسماء الحالات
  const statusLabels = {
    new: 'جديدة',
    inProgress: 'قيد المعالجة',
    resolved: 'تمت المعالجة',
  };

  // أسماء الأولويات
  const priorityLabels = {
    high: 'عالية',
    medium: 'متوسطة',
    low: 'منخفضة',
  };

  return (
    <main className={styles.page} dir="rtl">

      <div className={styles.header}>
        <div>
          <h1>التذاكر المسندة</h1>
          <p>
            جميع التذاكر المسندة إليك حتى إغلاقها من قِبل العميل.
          </p>
        </div>

        <span className={styles.count}>
          {assignedTickets.length} تذكرة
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
            <option value="new">جديدة</option>
            <option value="inProgress">قيد المعالجة</option>
            <option value="resolved">تمت المعالجة</option>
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
                  <th>التاريخ</th>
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
                      {statusLabels[ticket.status] || 'غير محددة'}
                    </td>

                    <td>{ticket.date}</td>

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
              {assignedTickets.length === 0
                ? 'لا توجد تذاكر مسندة إليك'
                : 'لا توجد نتائج مطابقة'}
            </h3>

            <p>
              {assignedTickets.length === 0
                ? 'ستظهر هنا جميع التذاكر المسندة إليك حتى إغلاقها.'
                : 'جرّب تغيير كلمات البحث أو حالة التذكرة.'}
            </p>
          </div>

        )}

      </section>
    </main>
  );
}

export default EmployeeAssignedTickets;