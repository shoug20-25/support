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

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');

  const loadActivities = async () => {
    try {
      setLoading(true);
      setError('');

      const { data, error: activityError } = await supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (activityError) throw activityError;

      const activityData = data || [];

      const actorIds = [
        ...new Set(
          activityData
            .map((item) => item.actor_id)
            .filter(Boolean)
        ),
      ];

      let profilesData = [];

      if (actorIds.length > 0) {
        const { data: profilesResult, error: profilesError } =
          await supabase
            .from('profiles')
            .select('id, full_name, username, role')
            .in('id', actorIds);

        if (profilesError) throw profilesError;

        profilesData = profilesResult || [];
      }

      setActivities(activityData);
      setProfiles(profilesData);

    } catch (err) {
      console.error('Activity logs error:', err);
      setError('تعذر تحميل سجل النشاطات. تأكدي من صلاحيات الوصول.');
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
      }

      return (
        matchesSearch &&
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
  ]);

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
          <h2>سجل النشاطات</h2>
          <p>
            متابعة جميع العمليات التي تمت داخل نظام الدعم الفني.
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
            <span>إجمالي النشاطات</span>
            <h3>{activities.length}</h3>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <FaUser />
          </div>

          <div>
            <span>المستخدمون النشطون</span>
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
            <p>سجل العمليات المسجلة في النظام.</p>
          </div>

          <span className={styles.resultCount}>
            {filteredActivities.length} نشاط
          </span>
        </div>

        <div className={styles.filters}>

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
          </select>

        </div>

        {error ? (
          <div className={styles.stateMessage}>
            {error}
          </div>
        ) : loading ? (
          <div className={styles.stateMessage}>
            جارٍ تحميل النشاطات...
          </div>
        ) : filteredActivities.length === 0 ? (
          <div className={styles.emptyState}>
            <FaClipboardList />
            <h3>لا توجد نشاطات</h3>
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
            عرض {filteredActivities.length} من أصل {activities.length} نشاط
          </div>
        )}

      </section>
    </main>
  );
}

export default ActivityLogs;