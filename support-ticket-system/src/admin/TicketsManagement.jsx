import { useEffect, useMemo, useState } from 'react';

import {
  FaTicketAlt,
  FaSearch,
  FaSyncAlt,
  FaClock,
  FaCheckCircle,
  FaExclamationCircle,
  FaTimesCircle,
  FaEye,
  FaUser,
  FaCalendarAlt,
  FaLaptop,
  FaFlag,
  FaBuilding,
  FaTimes,
  FaCalendarAlt,
} from 'react-icons/fa';

import { supabase } from '../lib/supabaseClient';
import styles from './TicketsManagement.module.css';

function TicketsManagement() {
  const [tickets, setTickets] = useState([]);
  const [profiles, setProfiles] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');

  const [selectedTicket, setSelectedTicket] = useState(null);
  const [responses, setResponses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState('');

  // تسميات الحالات
  const statusLabels = {
    new: 'جديدة',
    inProgress: 'قيد المعالجة',
    resolved: 'تمت المعالجة',
    closed: 'مغلقة',
  };

  // تسميات الأولوية
  const priorityLabels = {
    high: 'عالية',
    medium: 'متوسطة',
    low: 'منخفضة',
  };

  // جلب التذاكر والملفات الشخصية
  const loadTickets = async () => {
    try {
      setLoading(true);
      setError('');

      const { data, error: ticketsError } = await supabase
        .from('tickets')
        .select('*')
        .order('created_at', { ascending: false });

      if (ticketsError) throw ticketsError;

      const ticketsData = data || [];

      setTickets(ticketsData);

      // جمع معرفات العملاء والموظفين
      const profileIds = [
        ...new Set(
          ticketsData
            .flatMap((ticket) => [
              ticket.customer_id,
              ticket.assigned_employee_id,
              ticket.handled_by_employee_id,
            ])
            .filter(Boolean)
        ),
      ];

      if (profileIds.length > 0) {
        const { data: profilesData, error: profilesError } =
          await supabase
            .from('profiles')
            .select('id, full_name, username, phone, role')
            .in('id', profileIds);

        if (profilesError) throw profilesError;

        setProfiles(profilesData || []);
      } else {
        setProfiles([]);
      }
    } catch (err) {
      console.error('Loading admin tickets error:', err);
      setError(err.message || 'حدث خطأ أثناء تحميل التذاكر');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  // البحث عن بيانات المستخدم
  const getProfile = (id) => {
    if (!id) return null;

    return profiles.find((profile) => profile.id === id) || null;
  };

  // اسم المستخدم
  const getProfileName = (id, fallback) => {
    const profile = getProfile(id);

    return (
      profile?.full_name ||
      profile?.username ||
      fallback
    );
  };

  // التصفية والبحث
  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const searchValue = search.trim().toLowerCase();

      const customerName = getProfileName(
        ticket.customer_id,
        ''
      ).toLowerCase();

      const matchesSearch =
        !searchValue ||
        String(ticket.id).toLowerCase().includes(searchValue) ||
        ticket.title?.toLowerCase().includes(searchValue) ||
        customerName.includes(searchValue);

      const matchesStatus =
        statusFilter === 'all' ||
        ticket.status === statusFilter;

      const matchesPriority =
        priorityFilter === 'all' ||
        ticket.priority === priorityFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority
      );
    });
  }, [tickets, profiles, search, statusFilter, priorityFilter]);

  // إحصائيات التذاكر
  const stats = [
    {
      title: 'إجمالي التذاكر',
      value: tickets.length,
      icon: <FaTicketAlt />,
      color: 'blue',
    },
    {
      title: 'تذاكر جديدة',
      value: tickets.filter((t) => t.status === 'new').length,
      icon: <FaExclamationCircle />,
      color: 'orange',
    },
    {
      title: 'قيد المعالجة',
      value: tickets.filter((t) => t.status === 'inProgress').length,
      icon: <FaClock />,
      color: 'purple',
    },
    {
      title: 'تمت معالجتها',
      value: tickets.filter(
        (t) => t.status === 'resolved' || t.status === 'closed'
      ).length,
      icon: <FaCheckCircle />,
      color: 'green',
    },
  ];

  // عرض تفاصيل التذكرة
  const openTicketDetails = async (ticket) => {
    try {
      setSelectedTicket(ticket);
      setDetailsLoading(true);
      setResponses([]);

      const { data, error: responsesError } = await supabase
        .from('responses')
        .select('*')
        .eq('ticket_id', ticket.id)
        .order('created_at', { ascending: true });

      if (responsesError) throw responsesError;

      setResponses(data || []);
    } catch (err) {
      console.error('Loading ticket responses error:', err);
      setResponses([]);
    } finally {
      setDetailsLoading(false);
    }
  };

  // تنسيق التاريخ
  const formatDate = (date) => {
    if (!date) return 'غير محدد';

    return new Date(date).toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  // تنسيق التاريخ والوقت
  const formatDateTime = (date) => {
    if (!date) return 'غير محدد';

    return new Date(date).toLocaleString('ar-SA', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  return (
    <main className={styles.page} dir="rtl">

      {/* عنوان الصفحة */}

      <div className={styles.pageHeader}>
        <div>
          <h1>إدارة التذاكر</h1>
          <p>
            متابعة جميع تذاكر الدعم الفني وإدارة طلبات العملاء.
          </p>
        </div>

        <button
          className={styles.refreshButton}
          onClick={loadTickets}
          disabled={loading}
        >
          <FaSyncAlt />
          تحديث البيانات
        </button>
      </div>

      {/* رسائل الخطأ */}

      {error && (
        <div className={styles.errorMessage} role="alert">
          {error}
        </div>
      )}

      {/* الإحصائيات */}

      <section className={styles.statsGrid}>
        {stats.map((stat) => (
          <div className={styles.statCard} key={stat.title}>
            <div className={`${styles.statIcon} ${styles[stat.color]}`}>
              {stat.icon}
            </div>

            <div>
              <p>{stat.title}</p>
              <h3>{loading ? '...' : stat.value}</h3>
            </div>
          </div>
        ))}
      </section>

      {/* جدول التذاكر */}

      <section className={styles.card}>

        <div className={styles.cardHeader}>
          <div>
            <h2>جميع التذاكر</h2>
            <p>
              عرض ومتابعة تذاكر العملاء في النظام.
            </p>
          </div>

          <span className={styles.count}>
            {filteredTickets.length} تذكرة
          </span>
        </div>

        {/* البحث والتصفية */}

        <div className={styles.filters}>

          <div className={styles.searchBox}>
            <FaSearch />

            <input
              type="text"
              placeholder="ابحث برقم التذكرة أو العنوان أو العميل..."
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
            <option value="closed">مغلقة</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="all">جميع الأولويات</option>
            <option value="high">عالية</option>
            <option value="medium">متوسطة</option>
            <option value="low">منخفضة</option>
          </select>

        </div>

        {/* محتوى الجدول */}

        {loading ? (
          <div className={styles.emptyState}>
            جارٍ تحميل التذاكر...
          </div>
        ) : error ? (
          <div className={styles.emptyState}>
            تعذر تحميل التذاكر.
          </div>
        ) : filteredTickets.length > 0 ? (

          <div className={styles.tableWrapper}>
            <table className={styles.table}>

              <thead>
                <tr>
                  <th>رقم التذكرة</th>
                  <th>عنوان المشكلة</th>
                  <th>العميل</th>
                  <th>النظام</th>
                  <th>الموظف المسؤول</th>
                  <th>الأولوية</th>
                  <th>الحالة</th>
                  <th>تاريخ الإنشاء</th>
                  <th>الإجراء</th>
                </tr>
              </thead>

              <tbody>
                {filteredTickets.map((ticket) => (
                  <tr key={ticket.id}>

                    <td className={styles.ticketId}>
                      #{ticket.id}
                    </td>

                    <td className={styles.ticketTitle}>
                      {ticket.title || 'بدون عنوان'}
                    </td>

                    <td>
                      {getProfileName(
                        ticket.customer_id,
                        'غير معروف'
                      )}
                    </td>

                    <td>
                      {ticket.system || 'غير محدد'}
                    </td>

                    <td>
                      {getProfileName(
                        ticket.assigned_employee_id,
                        'غير مسندة'
                      )}
                    </td>

                    <td>
                      <span
                        className={`${styles.badge} ${
                          styles[ticket.priority] || ''
                        }`}
                      >
                        {priorityLabels[ticket.priority] || 'غير محددة'}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`${styles.badge} ${
                          styles[ticket.status] || ''
                        }`}
                      >
                        {statusLabels[ticket.status] || 'غير محددة'}
                      </span>
                    </td>

                    <td>
                      {formatDate(ticket.created_at)}
                    </td>

                    <td>
                      <button
                        className={styles.detailsButton}
                        onClick={() => openTicketDetails(ticket)}
                      >
                        <FaEye />
                        التفاصيل
                      </button>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>
          </div>

        ) : (
          <div className={styles.emptyState}>
            <FaTicketAlt />

            <h3>
              {tickets.length === 0
                ? 'لا توجد تذاكر حتى الآن'
                : 'لا توجد نتائج مطابقة'}
            </h3>

            <p>
              {tickets.length === 0
                ? 'ستظهر تذاكر العملاء هنا عند إنشائها.'
                : 'جرّبي تغيير البحث أو خيارات التصفية.'}
            </p>
          </div>
        )}

      </section>

      {/* نافذة تفاصيل التذكرة */}

      {selectedTicket && (
        <div
          className={styles.modalOverlay}
          onClick={() => setSelectedTicket(null)}
        >
          <div
            className={styles.detailsModal}
            onClick={(e) => e.stopPropagation()}
          >

            <div className={styles.modalHeader}>
              <div>
                <h2>تفاصيل التذكرة</h2>
                <span>رقم التذكرة #{selectedTicket.id}</span>
              </div>

              <button
                className={styles.closeButton}
                onClick={() => setSelectedTicket(null)}
              >
                <FaTimes />
              </button>
            </div>

            <div className={styles.modalContent}>

              <div className={styles.detailSection}>
                <span className={styles.detailLabel}>
                  عنوان المشكلة
                </span>

                <h3>{selectedTicket.title || 'بدون عنوان'}</h3>

                <span className={styles.detailLabel}>
                  وصف المشكلة
                </span>

                <p className={styles.description}>
                  {selectedTicket.content || 'لا يوجد وصف'}
                </p>
              </div>

              <div className={styles.detailGrid}>

                <div className={styles.detailItem}>
                  <FaUser />
                  <div>
                    <span>العميل</span>
                    <strong>
                      {getProfileName(
                        selectedTicket.customer_id,
                        'غير معروف'
                      )}
                    </strong>
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <FaUser />
                  <div>
                    <span>الموظف المسؤول</span>
                    <strong>
                      {getProfileName(
                        selectedTicket.assigned_employee_id,
                        'غير مسندة'
                      )}
                    </strong>
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <FaLaptop />
                  <div>
                    <span>النظام</span>
                    <strong>
                      {selectedTicket.system || 'غير محدد'}
                    </strong>
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <FaBuilding />
                  <div>
                    <span>القسم</span>
                    <strong>
                      {selectedTicket.department || 'غير محدد'}
                    </strong>
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <FaFlag />
                  <div>
                    <span>الأولوية</span>
                    <strong>
                      {priorityLabels[selectedTicket.priority] || 'غير محددة'}
                    </strong>
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <FaCalendarAlt />
                  <div>
                    <span>تاريخ الإنشاء</span>
                    <strong>
                      {formatDateTime(selectedTicket.created_at)}
                    </strong>
                  </div>
                </div>

              </div>

              <div className={styles.responsesSection}>
                <h3>الردود والمحادثة</h3>

                {detailsLoading ? (
                  <p>جارٍ تحميل الردود...</p>
                ) : responses.length > 0 ? (
                  <div className={styles.responsesList}>
                    {responses.map((response) => {
                      const author = getProfile(response.author_id, null);

                      return (
                        <div
                          className={styles.responseItem}
                          key={response.id}
                        >
                          <div className={styles.responseHeader}>
                            <strong>
                              {author?.full_name ||
                                author?.username ||
                                'مستخدم'}
                            </strong>

                            <span>
                              {formatDateTime(response.created_at)}
                            </span>
                          </div>

                          <p>{response.message}</p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className={styles.noResponses}>
                    لا توجد ردود على هذه التذكرة.
                  </p>
                )}
              </div>

            </div>

            <div className={styles.modalFooter}>
              <button
                onClick={() => setSelectedTicket(null)}
              >
                إغلاق
              </button>
            </div>

          </div>
        </div>
      )}

    </main>
  );
}

export default TicketsManagement;