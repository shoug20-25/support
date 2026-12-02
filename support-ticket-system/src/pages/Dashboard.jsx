import {
  FaUserCircle,
  FaTicketAlt,
  FaCheckCircle,
  FaClock,
  FaChevronDown,
} from 'react-icons/fa';

import { useNavigate } from 'react-router-dom';
import { useState, useRef, useEffect } from 'react';
import styles from './Dashboard.module.css';
import { supabase } from '../lib/supabaseClient';


// بيانات الاشتراكات الحالية
const subscriptions = [
  {
    id: 1,
    name: 'نظام ماتركس',
    startDate: '6-5-2026',
    endDate: '12-12-2026',
    status: 'active',
  },
  {
    id: 2,
    name: 'نظام أطلس',
    startDate: '14-6-2026',
    endDate: '15-2-2027',
    status: 'active',
  },
  {
    id: 3,
    name: 'نظام تِلكس',
    startDate: '29-12-2025',
    endDate: '14-5-2026',
    status: 'expired',
  },
];

// تحويل حالة التذكرة إلى نص عربي
const statusLabels = {
  new: 'جديدة',
  inProgress: 'قيد المعالجة',
  resolved: 'بانتظار تقييمك',
  closed: 'مغلقة',
};

// حساب الوقت منذ آخر تحديث
function getRelativeTime(date) {
  if (!date) return '';

  const now = new Date();
  const updated = new Date(date);

  const difference = now - updated;

  if (Number.isNaN(difference) || difference < 0) {
    return '';
  }

  const minutes = Math.floor(difference / (1000 * 60));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (minutes < 1) return 'الآن';
  if (minutes < 60) return `منذ ${minutes} دقيقة`;
  if (hours < 24) return `منذ ${hours} ساعة`;
  if (days === 1) return 'منذ يوم';
  if (days < 7) return `منذ ${days} أيام`;

  return updated.toLocaleDateString('ar-SA');
}

function Dashboard() {
  const navigate = useNavigate();

  const [username, setUsername] = useState('المستخدم');
  const [tickets, setTickets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedSubscription, setSelectedSubscription] = useState(
    subscriptions[0]
  );

  const [dropdownOpen, setDropdownOpen] = useState(false);

  const dropdownRef = useRef(null);

  // إغلاق قائمة الاشتراكات عند الضغط خارجها
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setDropdownOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // جلب بيانات العميل وتذاكره من Supabase
  useEffect(() => {
    let isMounted = true;

    const loadDashboard = async () => {
      try {
        setLoading(true);
        setLoadError('');

        // التحقق من المستخدم الحالي
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          throw new Error('يرجى تسجيل الدخول مجددًا');
        }

        const customerId = authData.user.id;

        // جلب بيانات العميل
        const { data: profile, error: profileError } =
          await supabase
            .from('profiles')
            .select('username, full_name')
            .eq('id', customerId)
            .single();

        if (profileError) throw profileError;

        // جلب تذاكر العميل فقط
        const { data, error } = await supabase
          .from('tickets')
          .select('*')
          .eq('customer_id', customerId)
          .order('created_at', { ascending: false });

        if (error) throw error;

        if (isMounted) {
          setUsername(
            profile?.full_name ||
            profile?.username ||
            authData.user.email ||
            'المستخدم'
          );

          setTickets(data || []);
        }
      } catch (error) {
        console.error('Customer dashboard error:', error);

        if (isMounted) {
          setLoadError(
            error.message || 'حدث خطأ أثناء تحميل بيانات لوحة التحكم'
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

  // حساب الإحصائيات
  const openTickets = tickets.filter(
    (ticket) => ticket.status !== 'closed'
  );

  const closedTickets = tickets.filter(
    (ticket) => ticket.status === 'closed'
  );

  // أحدث التذاكر
  const recentTickets = tickets.slice(0, 3);

  return (
    <div className={styles.dashboard} dir="rtl">

      <div className={styles.welcome}>
        <FaUserCircle className={styles.welcomeIcon} />
        <h2>مرحباً بك {username}</h2>
      </div>

      {/* بطاقة الاشتراك */}
      <section className={styles.subscriptionCard}>
        <div className={styles.subscriptionInfo}>
          <div
            className={styles.subscriptionDropdown}
            ref={dropdownRef}
          >
            <button
              type="button"
              className={styles.dropdownButton}
              onClick={() => setDropdownOpen((prev) => !prev)}
              aria-expanded={dropdownOpen}
            >
              <span>اشتراكي</span>

              <FaChevronDown
                className={`${styles.dropdownArrow} ${
                  dropdownOpen ? styles.arrowOpen : ''
                }`}
              />
            </button>

            {dropdownOpen && (
              <div className={styles.dropdownMenu}>
                {subscriptions.map((subscription) => (
                  <button
                    type="button"
                    key={subscription.id}
                    className={`${styles.dropdownItem} ${
                      selectedSubscription.id === subscription.id
                        ? styles.selectedItem
                        : ''
                    }`}
                    onClick={() => {
                      setSelectedSubscription(subscription);
                      setDropdownOpen(false);
                    }}
                  >
                    {subscription.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <h3>{selectedSubscription.name}</h3>

          <p>
            تاريخ انتهاء الاشتراك: {selectedSubscription.endDate}
          </p>
        </div>

        <span
          className={
            selectedSubscription.status === 'active'
              ? styles.activeBadge
              : styles.expiredBadge
          }
        >
          {selectedSubscription.status === 'active' ? 'ساري' : 'منتهي'}
        </span>
      </section>

      {/* الإحصائيات */}
      <section className={styles.stats}>

        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <FaClock />
          </div>

          <div>
            <p>تذاكر مفتوحة</p>
            <h3>
              {loading ? '—' : openTickets.length}
            </h3>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <FaCheckCircle />
          </div>

          <div>
            <p>تذاكر مغلقة</p>
            <h3>
              {loading ? '—' : closedTickets.length}
            </h3>
          </div>
        </div>

      </section>

      {/* آخر التحديثات */}
      <section className={styles.updates}>

        <div className={styles.sectionHeader}>
          <h3>آخر التحديثات</h3>

          <button onClick={() => navigate('/tickets')}>
            عرض جميع التذاكر
          </button>
        </div>

        {loading ? (
          <div className={styles.emptyState}>
            جارٍ تحميل التذاكر...
          </div>
        ) : loadError ? (
          <div className={styles.emptyState}>
            {loadError}
          </div>
        ) : recentTickets.length > 0 ? (

          <div className={styles.ticketList}>
            {recentTickets.map((ticket) => {
              const isClosed = ticket.status === 'closed';
              const isResolved = ticket.status === 'resolved';

              const ticketType = isClosed
                ? 'completed'
                : isResolved
                  ? 'completed'
                  : 'processing';

              const description = isClosed
                ? 'تم إغلاق التذكرة بعد تقييم الخدمة'
                : isResolved
                  ? 'تمت معالجة التذكرة، بانتظار تقييمك'
                  : 'تذكرتك قيد المتابعة من فريق الدعم الفني';

              return (
                <article
                  key={ticket.id}
                  className={styles.ticketCard}
                >
                  <div className={styles.ticketIcon}>
                    <FaTicketAlt />
                  </div>

                  <div className={styles.ticketInfo}>
                    <h4>{ticket.title}</h4>

                    <p>
                      رقم التذكرة: #{ticket.id}
                    </p>

                    <span>{description}</span>
                  </div>

                  <div className={styles.ticketMeta}>
                    <span className={styles[ticketType]}>
                      {statusLabels[ticket.status] || 'غير محددة'}
                    </span>

                    <small>
                      {getRelativeTime(
                        ticket.updated_at || ticket.created_at
                      )}
                    </small>
                  </div>
                </article>
              );
            })}
          </div>

        ) : (
          <div className={styles.emptyState}>
            <FaTicketAlt />
            <h3>لا توجد تذاكر حتى الآن</h3>
            <p>ستظهر هنا آخر تحديثات تذاكرك.</p>
          </div>
        )}

      </section>
    </div>
  );
}

export default Dashboard;
