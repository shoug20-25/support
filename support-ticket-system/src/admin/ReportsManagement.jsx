import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import styles from './ReportsManagement.module.css';

const ReportsManagement = () => {
  const [tickets, setTickets] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // تحميل البيانات
  const fetchReports = async () => {
    setLoading(true);
    setError('');

    const [
      ticketsResult,
      profilesResult,
      subscriptionsResult,
    ] = await Promise.all([
      supabase
        .from('tickets')
        .select('*'),

      supabase
        .from('profiles')
        .select('id, full_name, username, role'),

      supabase
        .from('subscriptions')
        .select('*'),
    ]);

    const errors = [
      ticketsResult.error,
      profilesResult.error,
      subscriptionsResult.error,
    ].filter(Boolean);

    if (errors.length) {
      console.error('Reports loading errors:', errors);
      setError('حدث خطأ أثناء تحميل بعض بيانات التقارير. تحققي من صلاحيات Supabase.');
    }

    setTickets(ticketsResult.data || []);
    setProfiles(profilesResult.data || []);
    setSubscriptions(subscriptionsResult.data || []);

    setLoading(false);
  };

  useEffect(() => {
    fetchReports();
  }, []);

  // فلترة البيانات حسب الفترة
  const filteredData = useMemo(() => {
    const filterByDate = (items) => {
      return items.filter((item) => {
        const date = item.created_at?.slice(0, 10);

        if (!date) return !startDate && !endDate;
        if (startDate && date < startDate) return false;
        if (endDate && date > endDate) return false;

        return true;
      });
    };

    return {
      tickets: filterByDate(tickets),
      subscriptions: filterByDate(subscriptions),
    };
  }, [tickets, subscriptions, startDate, endDate]);

  // الإحصائيات
  const statistics = useMemo(() => {
    const selectedTickets = filteredData.tickets;
    const selectedSubscriptions = filteredData.subscriptions;

    const customers = profiles.filter(
      (profile) => profile.role === 'customer'
    );

    const employees = profiles.filter(
      (profile) => profile.role === 'employee'
    );

    const activeSubscriptions = selectedSubscriptions.filter(
      (item) => item.status === 'active'
    );

    const paidSubscriptions = selectedSubscriptions.filter(
      (item) => item.payment_status === 'paid'
    );

    const revenue = paidSubscriptions.reduce(
      (total, item) => total + Number(item.price || 0),
      0
    );

    const statusCounts = {};

    selectedTickets.forEach((ticket) => {
      const status = ticket.status || 'غير محدد';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    });

    const priorityCounts = {};

    selectedTickets.forEach((ticket) => {
      const priority = ticket.priority || 'غير محدد';
      priorityCounts[priority] = (priorityCounts[priority] || 0) + 1;
    });

    const employeePerformance = employees.map((employee) => {
      const handledTickets = selectedTickets.filter(
        (ticket) => ticket.handled_by_employee_id === employee.id
      ).length;

      const assignedTickets = selectedTickets.filter(
        (ticket) => ticket.assigned_employee_id === employee.id
      ).length;

      return {
        ...employee,
        handledTickets,
        assignedTickets,
      };
    }).sort((a, b) => b.handledTickets - a.handledTickets);

    return {
      totalTickets: selectedTickets.length,
      totalCustomers: customers.length,
      totalEmployees: employees.length,
      totalSubscriptions: selectedSubscriptions.length,
      activeSubscriptions: activeSubscriptions.length,
      revenue,
      statusCounts,
      priorityCounts,
      employeePerformance,
    };
  }, [filteredData, profiles]);

  const getStatusLabel = (status) => {
    const labels = {
      open: 'مفتوحة',
      pending: 'معلقة',
      in_progress: 'قيد المعالجة',
      resolved: 'تم الحل',
      closed: 'مغلقة',
      cancelled: 'ملغاة',
    };

    return labels[status] || status;
  };

  const getPriorityLabel = (priority) => {
    const labels = {
      low: 'منخفضة',
      medium: 'متوسطة',
      high: 'عالية',
      urgent: 'عاجلة',
    };

    return labels[priority] || priority;
  };

  const formatCurrency = (amount) => {
    return `${Number(amount).toLocaleString('en-US')} ر.س`;
  };

  const formatPercentage = (value, total) => {
    if (!total) return 0;
    return Math.round((value / total) * 100);
  };

  const resetFilters = () => {
    setStartDate('');
    setEndDate('');
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        جاري تحميل التقارير...
      </div>
    );
  }

  return (
    <div className={styles.container} dir="rtl">

      {/* رأس الصفحة */}
      <div className={styles.pageHeader}>
        <div>
          <h2>التقارير والإحصائيات</h2>
          <p>نظرة شاملة على أداء النظام والعمليات</p>
        </div>

        <button
          className={styles.refreshButton}
          onClick={fetchReports}
        >
          ↻ تحديث التقارير
        </button>
      </div>

      {error && (
        <div className={styles.errorMessage}>
          {error}
        </div>
      )}

      {/* الفلترة */}
      <div className={styles.filterCard}>
        <div>
          <h3>الفترة الزمنية</h3>
          <p>حددي الفترة لعرض بيانات التذاكر والاشتراكات</p>
        </div>

        <div className={styles.filterControls}>
          <div>
            <label>من تاريخ</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              max={endDate || undefined}
            />
          </div>

          <div>
            <label>إلى تاريخ</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              min={startDate || undefined}
            />
          </div>

          <button onClick={resetFilters}>
            إعادة ضبط
          </button>
        </div>
      </div>

      {/* الإحصائيات الرئيسية */}
      <div className={styles.statsGrid}>

        <div className={styles.statCard}>
          <span>إجمالي التذاكر</span>
          <h3>{statistics.totalTickets}</h3>
          <p>التذاكر المسجلة خلال الفترة المحددة</p>
          <div className={styles.statIcon}>🎫</div>
        </div>

        <div className={styles.statCard}>
          <span>إجمالي العملاء</span>
          <h3>{statistics.totalCustomers}</h3>
          <p>عدد حسابات العملاء المسجلة في النظام</p>
          <div className={styles.statIcon}>👥</div>
        </div>

        <div className={styles.statCard}>
          <span>إجمالي الموظفين</span>
          <h3>{statistics.totalEmployees}</h3>
          <p>عدد موظفي الدعم المسجلين حاليًا</p>
          <div className={styles.statIcon}>👨‍💻</div>
        </div>

        <div className={styles.statCard}>
          <span>الاشتراكات</span>
          <h3>{statistics.totalSubscriptions}</h3>
          <p>اشتراكات أُضيفت خلال الفترة المحددة</p>
          <div className={styles.statIcon}>📋</div>
        </div>

      </div>

      {/* تقارير التذاكر */}
      <div className={styles.reportGrid}>

        <div className={styles.reportCard}>
          <div className={styles.cardHeader}>
            <h3>حالة التذاكر</h3>
            <span>حسب الفترة المحددة</span>
          </div>

          {Object.keys(statistics.statusCounts).length === 0 ? (
            <div className={styles.emptyState}>
              لا توجد تذاكر في هذه الفترة.
            </div>
          ) : (
            <div className={styles.chartList}>
              {Object.entries(statistics.statusCounts).map(
                ([status, count]) => (
                  <div className={styles.chartItem} key={status}>
                    <div className={styles.chartInfo}>
                      <span>{getStatusLabel(status)}</span>
                      <strong>{count}</strong>
                    </div>

                    <div className={styles.progressTrack}>
                      <div
                        className={styles.progressBar}
                        style={{
                          width: `${formatPercentage(
                            count,
                            statistics.totalTickets
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </div>

        <div className={styles.reportCard}>
          <div className={styles.cardHeader}>
            <h3>أولوية التذاكر</h3>
            <span>توزيع الأولويات</span>
          </div>

          {Object.keys(statistics.priorityCounts).length === 0 ? (
            <div className={styles.emptyState}>
              لا توجد بيانات متاحة.
            </div>
          ) : (
            <div className={styles.chartList}>
              {Object.entries(statistics.priorityCounts).map(
                ([priority, count]) => (
                  <div className={styles.chartItem} key={priority}>
                    <div className={styles.chartInfo}>
                      <span>{getPriorityLabel(priority)}</span>
                      <strong>{count}</strong>
                    </div>

                    <div className={styles.progressTrack}>
                      <div
                        className={styles.progressBar}
                        style={{
                          width: `${formatPercentage(
                            count,
                            statistics.totalTickets
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </div>

      </div>

      {/* الاشتراكات والإيرادات */}
      <div className={styles.reportGrid}>

        <div className={styles.reportCard}>
          <div className={styles.cardHeader}>
            <h3>ملخص الاشتراكات</h3>
            <span>حسب الفترة المحددة</span>
          </div>

          <div className={styles.subscriptionSummary}>
            <div>
              <span>إجمالي الاشتراكات</span>
              <strong>{statistics.totalSubscriptions}</strong>
            </div>

            <div>
              <span>الاشتراكات النشطة</span>
              <strong>{statistics.activeSubscriptions}</strong>
            </div>
          </div>
        </div>

        <div className={styles.reportCard}>
          <div className={styles.cardHeader}>
            <h3>الإيرادات المسجلة</h3>
            <span>الاشتراكات المدفوعة</span>
          </div>

          <div className={styles.revenueValue}>
            {formatCurrency(statistics.revenue)}
          </div>

          <p className={styles.revenueNote}>
            مجموع أسعار الاشتراكات التي حالة دفعها مدفوعة.
          </p>
        </div>

      </div>

      {/* أداء الموظفين */}
      <div className={styles.reportCard}>
        <div className={styles.cardHeader}>
          <h3>أداء الموظفين</h3>
          <span>عدد التذاكر المعالجة والمسندة</span>
        </div>

        {statistics.employeePerformance.length === 0 ? (
          <div className={styles.emptyState}>
            لا يوجد موظفون مسجلون.
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.reportTable}>
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>التذاكر المسندة</th>
                  <th>التذاكر المعالجة</th>
                </tr>
              </thead>

              <tbody>
                {statistics.employeePerformance.map((employee) => (
                  <tr key={employee.id}>
                    <td>
                      {employee.full_name ||
                        employee.username ||
                        'موظف'}
                    </td>

                    <td>{employee.assignedTickets}</td>

                    <td className={styles.handledCount}>
                      {employee.handledTickets}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
};

export default ReportsManagement;
