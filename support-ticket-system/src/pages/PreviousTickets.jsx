import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  FaSearch,
  FaTicketAlt,
} from 'react-icons/fa';

import styles from './PreviousTickets.module.css';
import { supabase } from '../lib/supabaseClient';

const statusLabels = {
  new: 'جديدة',
  inProgress: 'قيد المعالجة',
  resolved: 'تمت المعالجة',
  closed: 'مغلقة',
};

function PreviousTickets() {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [tickets, setTickets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // جلب تذاكر العميل من Supabase
  useEffect(() => {
    let isMounted = true;

    const loadTickets = async () => {
      try {
        setLoading(true);
        setLoadError('');

        // التحقق من المستخدم الحالي
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          throw new Error('يرجى تسجيل الدخول مجددًا');
        }

        // جلب التذاكر الخاصة بالعميل فقط
        const { data, error } = await supabase
          .from('tickets')
          .select('*')
          .eq('customer_id', authData.user.id)
          .order('created_at', { ascending: false });

        if (error) throw error;

        if (isMounted) {
          const formattedTickets = (data || []).map((ticket) => ({
            ...ticket,
            date: ticket.created_at
              ? new Date(ticket.created_at).toLocaleDateString('en-CA')
              : 'غير متوفر',
          }));

          setTickets(formattedTickets);
        }
      } catch (error) {
        console.error('Loading customer tickets error:', error);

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

  // التصفية والبحث
  const filteredTickets = tickets.filter((ticket) => {
    const searchValue = search.trim().toLowerCase();

    const matchesSearch =
      String(ticket.id).includes(searchValue) ||
      ticket.title?.toLowerCase().includes(searchValue) ||
      ticket.system?.toLowerCase().includes(searchValue);

    const matchesStatus =
      selectedStatus === 'all' ||
      ticket.status === selectedStatus;

    return matchesSearch && matchesStatus;
  });

  // إحصائيات التذاكر
  const inProgressCount = tickets.filter(
    (ticket) => ticket.status === 'inProgress'
  ).length;

  const resolvedCount = tickets.filter(
    (ticket) =>
      ticket.status === 'resolved' ||
      ticket.status === 'closed'
  ).length;

  return (
    <div className={styles.ticketsPage} dir="rtl">

      <div className={styles.pageHeader}>
        <div>
          <h1>التذاكر السابقة</h1>
          <p>استعرض وتابع جميع تذاكر الدعم الفني الخاصة بك</p>
        </div>

        <button
          type="button"
          className={styles.createButton}
          onClick={() => navigate('/tickets/create')}
        >
          <FaTicketAlt />
          إنشاء تذكرة
        </button>
      </div>

      <div className={styles.statsCards}>

        <div className={styles.statCard}>
          <span>إجمالي التذاكر 🎫</span>
          <h2>{tickets.length}</h2>
        </div>

        <div className={styles.statCard}>
          <span>قيد المعالجة 🔄</span>
          <h2>{inProgressCount}</h2>
        </div>

        <div className={styles.statCard}>
          <span>تمت المعالجة ✅</span>
          <h2>{resolvedCount}</h2>
        </div>

      </div>

      <section className={styles.ticketsContainer}>

        <div className={styles.filters}>

          <div className={styles.searchBox}>
            <FaSearch />

            <input
              type="text"
              placeholder="ابحث برقم التذكرة أو عنوانها أو النظام..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={selectedStatus}
            onChange={(event) =>
              setSelectedStatus(event.target.value)
            }
            aria-label="فلترة حسب حالة التذكرة"
          >
            <option value="all">جميع الحالات</option>
            <option value="new">جديدة</option>
            <option value="inProgress">قيد المعالجة</option>
            <option value="resolved">تمت المعالجة</option>
            <option value="closed">مغلقة</option>
          </select>

        </div>

        <div className={styles.tableContainer}>

          {loading ? (
            <div className={styles.emptyState}>
              جارٍ تحميل التذاكر...
            </div>

          ) : loadError ? (
            <div className={styles.emptyState}>
              {loadError}
            </div>

          ) : (
            <>
              <table className={styles.ticketsTable}>

                <thead>
                  <tr>
                    <th>رقم التذكرة</th>
                    <th>عنوان التذكرة</th>
                    <th>النظام</th>
                    <th>تاريخ الإنشاء</th>
                    <th>الحالة</th>
                    <th>التفاصيل</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredTickets.map((ticket) => (
                    <tr key={ticket.id}>

                      <td>#{ticket.id}</td>

                      <td>
                        <div className={styles.ticketTitle}>
                          <FaTicketAlt />
                          <span>{ticket.title}</span>
                        </div>
                      </td>

                      <td>{ticket.system || 'غير محدد'}</td>

                      <td>{ticket.date}</td>

                      <td>
                        <span
                          className={`${styles.statusBadge} ${
                            styles[ticket.status]
                          }`}
                        >
                          {statusLabels[ticket.status] || 'غير محددة'}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/tickets/${ticket.id}`)
                          }
                        >
                          معاينة
                        </button>
                      </td>

                    </tr>
                  ))}
                </tbody>

              </table>

              {filteredTickets.length === 0 && (
                <div className={styles.emptyState}>
                  {tickets.length === 0
                    ? 'لا توجد تذاكر سابقة حتى الآن'
                    : 'لا توجد تذاكر مطابقة للبحث'}
                </div>
              )}
            </>
          )}

        </div>

      </section>
    </div>
  );
}

export default PreviousTickets;