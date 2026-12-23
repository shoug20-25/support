import { useEffect, useMemo, useState } from 'react';
import {
  FaSearch,
  FaSyncAlt,
  FaClipboardList,
  FaFilter,
  FaClock,
  FaUser,
} from 'react-icons/fa';

import { supabase } from '../lib/supabaseClient';
import styles from './ActivityLogs.module.css';

const ACTION_LABELS = {
  create: 'إضافة',
  update: 'تعديل',
  update_status: 'تغيير حالة',
  reply: 'إضافة رد',
  delete: 'حذف',
  assign: 'إسناد',
};

const ENTITY_LABELS = {
  employee: 'موظف',
  customer: 'عميل',
  subscription: 'اشتراك',
  ticket: 'تذكرة',
};

function ActivityLogs() {
  const [activities, setActivities] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [ratings, setRatings] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  const loadActivities = async () => {
    try {
      setLoading(true);
      setError('');

      const [activityResult, profilesResult, ticketsResult] = await Promise.all([
        supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.from('profiles').select('id, full_name, username, role'),
        supabase.from('tickets').select('id, title, customer_id, assigned_employee_id, handled_by_employee_id, status, priority, created_at, started_at, resolved_at, closed_at').order('created_at', { ascending: false }).limit(2000),
      ]);

      if (activityResult.error) throw activityResult.error;
      if (profilesResult.error) throw profilesResult.error;
      if (ticketsResult.error) throw ticketsResult.error;

      const activityData = activityResult.data || [];

      setActivities(activityData);
      setProfiles(profilesResult.data || []);
      setTickets(ticketsResult.data || []);
      const ticketIds = (ticketsResult.data || []).map((ticket) => ticket.id);
      if (ticketIds.length) {
        const { data: ratingData, error: ratingError } = await supabase
          .from('ticket_ratings')
          .select('ticket_id, rating, created_at')
          .in('ticket_id', ticketIds);
        if (ratingError) throw ratingError;
        setRatings(ratingData || []);
      } else {
        setRatings([]);
      }

    } catch (err) {
      console.error('Activity logs error:', err);
      setError('تعذر تحميل سجل العمليات وبيانات الأداء. تحققي من صلاحيات الوصول.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivities();
  }, []);

  const getActorName = (actorId) => {
    const profile = profiles.find(
      (item) => item.id === actorId
    );

    return (
      profile?.full_name ||
      profile?.username ||
      'مستخدم غير معروف'
    );
  };

  const filteredActivities = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return activities.filter((item) => {
      const actorName = getActorName(item.actor_id).toLowerCase();
      const matchesEmployee = selectedEmployeeId === 'all' || item.actor_id === selectedEmployeeId;

      const matchesSearch =
        !searchValue ||
        item.description?.toLowerCase().includes(searchValue) ||
        actorName.includes(searchValue) ||
        String(item.entity_id || '').includes(searchValue);

      const matchesAction =
        actionFilter === 'all' ||
        item.action === actionFilter;

      const matchesEntity =
        entityFilter === 'all' ||
        item.entity_type === entityFilter;

      let matchesDate = true;

      if (dateFilter !== 'all' && item.created_at) {
        const activityDate = new Date(item.created_at);
        const now = new Date();

        if (dateFilter === 'today') {
          matchesDate =
            activityDate.toDateString() === now.toDateString();
        }

        if (dateFilter === 'week') {
          const weekAgo = new Date();
          weekAgo.setDate(now.getDate() - 7);
          matchesDate = activityDate >= weekAgo;
        }

        if (dateFilter === 'month') {
          const monthAgo = new Date();
          monthAgo.setMonth(now.getMonth() - 1);
          matchesDate = activityDate >= monthAgo;
        }

        if (dateFilter === 'custom') {
          const date = item.created_at.slice(0, 10);
          matchesDate = (!customStartDate || date >= customStartDate) && (!customEndDate || date <= customEndDate);
        }
      }

      return (
        matchesSearch &&
        matchesEmployee &&
        matchesAction &&
        matchesEntity &&
        matchesDate
      );
    });
  }, [
    activities,
    profiles,
    search,
    actionFilter,
    entityFilter,
    dateFilter,
    selectedEmployeeId,
    customStartDate,
    customEndDate,
  ]);

  const employeeMetrics = useMemo(() => {
    if (selectedEmployeeId === 'all') return null;
    const employeeTickets = tickets.filter((ticket) => {
      const belongs = ticket.assigned_employee_id === selectedEmployeeId || ticket.handled_by_employee_id === selectedEmployeeId;
      if (!belongs || !ticket.created_at) return belongs;
      const date = new Date(ticket.created_at);
      const now = new Date();
      if (dateFilter === 'today' && date.toDateString() !== now.toDateString()) return false;
      if (dateFilter === 'week') { const from = new Date(); from.setDate(now.getDate() - 7); if (date < from) return false; }
      if (dateFilter === 'month') { const from = new Date(); from.setDate(now.getDate() - 30); if (date < from) return false; }
      if (dateFilter === 'custom' && customStartDate && ticket.created_at.slice(0, 10) < customStartDate) return false;
      if (dateFilter === 'custom' && customEndDate && ticket.created_at.slice(0, 10) > customEndDate) return false;
      return true;
    });
    const assigned = employeeTickets.filter((ticket) => ticket.assigned_employee_id === selectedEmployeeId).length;
    const handled = employeeTickets.filter((ticket) => ticket.handled_by_employee_id === selectedEmployeeId).length;
    const statuses = employeeTickets.reduce((counts, ticket) => {
      const status = ticket.status || 'غير محدد';
      counts[status] = (counts[status] || 0) + 1;
      return counts;
    }, {});
    const ticketIds = new Set(employeeTickets.map((ticket) => ticket.id));
    const employeeRatings = ratings.filter((rating) => ticketIds.has(rating.ticket_id));
    const averageRating = employeeRatings.length
      ? employeeRatings.reduce((sum, rating) => sum + Number(rating.rating || 0), 0) / employeeRatings.length
      : null;
    const priorityCounts = employeeTickets.reduce((counts, ticket) => {
      const priority = ticket.priority || 'غير محدد';
      counts[priority] = (counts[priority] || 0) + 1;
      return counts;
    }, {});
    const monthlyClosed = Array.from({ length: 6 }, (_, index) => {
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setMonth(monthStart.getMonth() - (5 - index));
      const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);
      const count = employeeTickets.filter((ticket) => {
        const closedDate = ticket.resolved_at || ticket.closed_at;
        if (!closedDate || !['resolved', 'closed'].includes(ticket.status)) return false;
        const date = new Date(closedDate);
        return date >= monthStart && date < monthEnd;
      }).length;
      return { label: new Intl.DateTimeFormat('ar-SA', { month: 'short' }).format(monthStart), count };
    });
    const avgDurationMs = employeeTickets
      .filter((ticket) => ticket.started_at && (ticket.resolved_at || ticket.closed_at))
      .map((ticket) => new Date(ticket.resolved_at || ticket.closed_at) - new Date(ticket.started_at))
      .filter((duration) => duration >= 0);
    const avgMinutes = avgDurationMs.length
      ? avgDurationMs.reduce((sum, duration) => sum + duration, 0) / avgDurationMs.length / 60000
      : null;
    const ratingCounts = [1, 2, 3, 4, 5].map((star) => employeeRatings.filter((rating) => Number(rating.rating) === star).length);
    return { assigned, handled, statuses, total: employeeTickets.length, averageRating, ratingCount: employeeRatings.length, priorityCounts, monthlyClosed, avgMinutes, ratingCounts, recent: employeeTickets.slice(0, 5) };
  }, [tickets, ratings, selectedEmployeeId, dateFilter, customStartDate, customEndDate]);

  const statusLabel = (status) => ({ new: 'جديدة', open: 'مفتوحة', in_progress: 'قيد المعالجة', pending: 'معلقة', resolved: 'تم الحل', closed: 'مغلقة', cancelled: 'ملغاة' }[status] || status);
  const priorityLabel = (priority) => ({ urgent: 'عاجلة', high: 'عالية', medium: 'متوسطة', low: 'منخفضة' }[priority] || priority);

  const formatDate = (date) => {
    if (!date) return 'غير محدد';

    return new Date(date).toLocaleString('ar-SA', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  return (
    <main className={styles.page} dir="rtl">

      <div className={styles.pageHeader}>
        <div>
          <h2>سجل العمليات</h2>
          <p>
            متابعة أداء الموظفين والعمليات التي نفذوها على التذاكر.
          </p>
        </div>

        <button
          className={styles.refreshButton}
          onClick={loadActivities}
          disabled={loading}
          type="button"
        >
          <FaSyncAlt />
          تحديث
        </button>
      </div>

      <section className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <FaClipboardList />
          </div>

          <div>
            <span>إجمالي العمليات</span>
            <h3>{activities.length}</h3>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <FaUser />
          </div>

          <div>
            <span>الموظفون الذين لديهم عمليات</span>
            <h3>
              {new Set(
                activities
                  .map((item) => item.actor_id)
                  .filter(Boolean)
              ).size}
            </h3>
          </div>
        </div>
      </section>

      <section className={styles.contentCard}>

        <div className={styles.cardHeader}>
          <div>
            <h3>جميع العمليات</h3>
            <p>اختر موظفًا والفترة لمراجعة أدائه وعملياته.</p>
          </div>

          <span className={styles.resultCount}>
            {filteredActivities.length} عملية
          </span>
        </div>

        <div className={styles.filters}>

          <select
            value={selectedEmployeeId}
            onChange={(e) => setSelectedEmployeeId(e.target.value)}
            aria-label="اختيار الموظف"
          >
            <option value="all">كل الموظفين</option>
            {profiles.filter((profile) => profile.role === 'employee').map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.full_name || employee.username || 'موظف'}
              </option>
            ))}
          </select>

          <div className={styles.searchBox}>
            <FaSearch />

            <input
              type="text"
              placeholder="ابحث باسم الموظف أو رقم التذكرة أو النشاط..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            <option value="all">جميع العمليات</option>
            {Object.entries(ACTION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
          >
            <option value="all">جميع العناصر</option>
            {Object.entries(ENTITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          >
            <option value="all">كل الفترات</option>
            <option value="today">اليوم</option>
            <option value="week">آخر 7 أيام</option>
            <option value="month">آخر 30 يومًا</option>
            <option value="custom">فترة مخصصة</option>
          </select>

          {dateFilter === 'custom' && (
            <div className={styles.dateRange}>
              <label>من <input type="date" value={customStartDate} onChange={(e) => setCustomStartDate(e.target.value)} max={customEndDate || undefined} /></label>
              <label>إلى <input type="date" value={customEndDate} onChange={(e) => setCustomEndDate(e.target.value)} min={customStartDate || undefined} /></label>
            </div>
          )}

        </div>

        {selectedEmployeeId !== 'all' && employeeMetrics && (
          <section className={styles.performance}>
            <div className={styles.performanceHeader}>
              <div>
                <h3>أداء {getActorName(selectedEmployeeId)}</h3>
                <p>ملخص التذاكر والعمليات ضمن الفترة المختارة</p>
              </div>
              <span>{filteredActivities.length} عملية مسجلة</span>
            </div>
            <div className={styles.metricGrid}>
              <div className={styles.metricCard}><span>إجمالي التذاكر</span><strong>{employeeMetrics.total}</strong><small>المسندة أو المعالجة</small></div>
              <div className={styles.metricCard}><span>التذاكر المعالجة</span><strong>{employeeMetrics.handled}</strong><small>حسب سجل الموظف الحالي</small></div>
              <div className={styles.metricCard}><span>متوسط وقت الحل</span><strong>{employeeMetrics.avgMinutes === null ? '—' : `${Math.round(employeeMetrics.avgMinutes)} دقيقة`}</strong><small>للتذاكر التي لها أوقات محفوظة</small></div>
              <div className={styles.metricCard}><span>رضا العملاء</span><strong>{employeeMetrics.averageRating === null ? '—' : `${employeeMetrics.averageRating.toFixed(1)} / 5`}</strong><small>{employeeMetrics.ratingCount} تقييم</small></div>
            </div>
            <div className={styles.chartsGrid}>
              <div className={styles.chartCard}>
                <h4>التذاكر المغلقة خلال 6 أشهر</h4>
                <div className={styles.monthlyChart}>
                  {employeeMetrics.monthlyClosed.map((month) => {
                    const max = Math.max(1, ...employeeMetrics.monthlyClosed.map((item) => item.count));
                    return <div className={styles.monthColumn} key={month.label}><strong>{month.count}</strong><div className={styles.monthTrack}><span style={{ height: `${Math.max(4, month.count / max * 100)}%` }} /></div><small>{month.label}</small></div>;
                  })}
                </div>
              </div>
              <div className={styles.chartCard}>
                <h4>توزيع حالات التذاكر</h4>
                {Object.keys(employeeMetrics.statuses).length ? Object.entries(employeeMetrics.statuses).map(([status, count]) => (
                  <div className={styles.chartRow} key={status}>
                    <div><span>{statusLabel(status)}</span><strong>{count}</strong></div>
                    <div className={styles.chartTrack}><span style={{ width: `${employeeMetrics.total ? (count / employeeMetrics.total) * 100 : 0}%` }} /></div>
                  </div>
                )) : <p className={styles.noMetrics}>ما فيه تذاكر ضمن الفترة.</p>}
              </div>
              <div className={styles.chartCard}>
                <h4>الأولويات</h4>
                {Object.keys(employeeMetrics.priorityCounts).length ? Object.entries(employeeMetrics.priorityCounts).map(([priority, count]) => <div className={styles.chartRow} key={priority}><div><span>{priorityLabel(priority)}</span><strong>{count}</strong></div><div className={styles.chartTrack}><span style={{ width: `${employeeMetrics.total ? count / employeeMetrics.total * 100 : 0}%` }} /></div></div>) : <p className={styles.noMetrics}>ما فيه تذاكر ضمن الفترة.</p>}
              </div>
              <div className={styles.chartCard}>
                <h4>تقييمات العملاء</h4>
                {employeeMetrics.ratingCount ? <><div className={styles.ratingSummary}>{'★'.repeat(Math.round(employeeMetrics.averageRating))}{'☆'.repeat(5 - Math.round(employeeMetrics.averageRating))}<span>{employeeMetrics.averageRating.toFixed(1)} من 5</span></div>{employeeMetrics.ratingCounts.map((count, index) => <div className={styles.chartRow} key={index}><div><span>{index + 1} نجوم</span><strong>{count}</strong></div><div className={styles.chartTrack}><span style={{ width: `${count / employeeMetrics.ratingCount * 100}%` }} /></div></div>)}</> : <p className={styles.noMetrics}>ما وصلته تقييمات ضمن الفترة.</p>}
              </div>
            </div>
            <div className={styles.recentTickets}>
              <h4>آخر التذاكر</h4>
              {employeeMetrics.recent.length ? <div className={styles.tableWrapper}><table><thead><tr><th>رقم التذكرة</th><th>الموضوع</th><th>الأولوية</th><th>الحالة</th><th>تاريخ الإنشاء</th></tr></thead><tbody>{employeeMetrics.recent.map((ticket) => <tr key={ticket.id}><td>#{ticket.id}</td><td>{ticket.title || 'بدون عنوان'}</td><td>{priorityLabel(ticket.priority || 'غير محدد')}</td><td>{statusLabel(ticket.status || 'غير محدد')}</td><td>{formatDate(ticket.created_at)}</td></tr>)}</tbody></table></div> : <p className={styles.noMetrics}>ما فيه تذاكر مرتبطة بهذا الموظف.</p>}
            </div>
          </section>
        )}

        {error ? (
          <div className={styles.stateMessage}>
            {error}
          </div>
        ) : loading ? (
          <div className={styles.stateMessage}>
            جارٍ تحميل العمليات...
          </div>
        ) : filteredActivities.length === 0 ? (
          <div className={styles.emptyState}>
            <FaClipboardList />
            <h3>لا توجد عمليات</h3>
            <p>لم يتم العثور على عمليات مطابقة للفلاتر المحددة.</p>
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table>
              <thead>
                <tr>
                  <th>المستخدم</th>
                  <th>العملية</th>
                  <th>التفاصيل</th>
                  <th>العنصر</th>
                  <th>التاريخ والوقت</th>
                </tr>
              </thead>

              <tbody>
                {filteredActivities.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.actor}>
                        <div className={styles.avatar}>
                          {getActorName(item.actor_id).charAt(0)}
                        </div>

                        <span>
                          {getActorName(item.actor_id)}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className={styles.actionBadge}>
                        {ACTION_LABELS[item.action] || item.action}
                      </span>
                    </td>

                    <td className={styles.description}>
                      {item.description}
                    </td>

                    <td>
                      <div className={styles.entity}>
                        <span>
                          {ENTITY_LABELS[item.entity_type] ||
                            item.entity_type}
                        </span>

                        {item.entity_id && (
                          <small>#{item.entity_id}</small>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className={styles.date}>
                        <FaClock />
                        {formatDate(item.created_at)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && (
          <div className={styles.tableFooter}>
          عرض {filteredActivities.length} من أصل {activities.length} عملية
          </div>
        )}

      </section>
    </main>
  );
}

export default ActivityLogs;
