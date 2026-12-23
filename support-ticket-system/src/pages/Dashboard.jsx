import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaUserCircle,
  FaTicketAlt,
  FaCheckCircle,
  FaClock,
  FaChevronDown,
} from 'react-icons/fa';

import styles from './Dashboard.module.css';
import { supabase } from '../lib/supabaseClient';

const STATUS_LABELS = {
  new: 'جديدة',
  inProgress: 'قيد المعالجة',
  resolved: 'تمت المعالجة',
  closed: 'مغلقة',
};

function formatDate(date) {
  if (!date) return 'غير محدد';
  return new Date(date).toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function Dashboard() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [subscriptions, setSubscriptions] = useState([]);
  const [selectedSubscription, setSelectedSubscription] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    let active = true;

    const loadDashboard = async () => {
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!authData.user) throw new Error('يرجى تسجيل الدخول مجددًا.');

        const userId = authData.user.id;
        const [profileResult, subscriptionResult, ticketResult] = await Promise.all([
          supabase.from('profiles').select('full_name, username').eq('id', userId).maybeSingle(),
          supabase.from('subscriptions')
            .select('id, system_name, start_date, end_date, status, payment_status')
            .eq('customer_id', userId)
            .order('created_at', { ascending: false }),
          supabase.from('tickets')
            .select('id, title, content, status, created_at')
            .eq('customer_id', userId)
            .order('created_at', { ascending: false })
            .limit(5),
        ]);

        if (profileResult.error) throw profileResult.error;
        if (subscriptionResult.error) throw subscriptionResult.error;
        if (ticketResult.error) throw ticketResult.error;

        if (!active) return;
        setUsername(profileResult.data?.full_name || profileResult.data?.username || authData.user.email || 'عميلنا');
        setSubscriptions(subscriptionResult.data || []);
        setSelectedSubscription((subscriptionResult.data || [])[0] || null);
        setTickets(ticketResult.data || []);
      } catch (loadError) {
        console.error('Customer dashboard loading error:', loadError);
        if (active) setError(loadError.message || 'تعذر تحميل بيانات الحساب.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const openTickets = tickets.filter(
    (ticket) => ticket.status === 'new' || ticket.status === 'inProgress'
  ).length;
  const closedTickets = tickets.filter(
    (ticket) => ticket.status === 'resolved' || ticket.status === 'closed'
  ).length;

  return (
    <div className={styles.dashboard} dir="rtl">
      <div className={styles.welcome}>
        <FaUserCircle className={styles.welcomeIcon} />
        <h2>مرحباً بك {username || '…'}</h2>
      </div>

      {error && <p role="alert">{error}</p>}

      <section className={styles.subscriptionCard}>
        <div className={styles.subscriptionInfo}>
          {subscriptions.length > 1 ? (
            <div className={styles.subscriptionDropdown} ref={dropdownRef}>
              <button
                type="button"
                className={styles.dropdownButton}
                onClick={() => setDropdownOpen((previous) => !previous)}
                aria-expanded={dropdownOpen}
              >
                <span>اشتراكاتي ({subscriptions.length})</span>
                <FaChevronDown className={`${styles.dropdownArrow} ${dropdownOpen ? styles.arrowOpen : ''}`} />
              </button>
              {dropdownOpen && (
                <div className={styles.dropdownMenu}>
                  {subscriptions.map((subscription) => (
                    <button
                      type="button"
                      key={subscription.id}
                      className={`${styles.dropdownItem} ${selectedSubscription?.id === subscription.id ? styles.selectedItem : ''}`}
                      onClick={() => {
                        setSelectedSubscription(subscription);
                        setDropdownOpen(false);
                      }}
                    >
                      {subscription.system_name || 'نظام غير محدد'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {loading ? (
            <h3>جارٍ تحميل الاشتراك…</h3>
          ) : selectedSubscription ? (
            <>
              <h3>{selectedSubscription.system_name || 'نظام غير محدد'}</h3>
              <p>تاريخ انتهاء الاشتراك: {formatDate(selectedSubscription.end_date)}</p>
            </>
          ) : (
            <>
              <h3>لا يوجد اشتراك مرتبط بحسابك</h3>
              <p>تواصل مع الإدارة لإضافة اشتراك إلى حسابك.</p>
            </>
          )}
        </div>

        {selectedSubscription && (
          <span className={selectedSubscription.status === 'active' ? styles.activeBadge : styles.expiredBadge}>
            {selectedSubscription.status === 'active' ? 'ساري' : selectedSubscription.status === 'pending' ? 'بانتظار التفعيل' : 'منتهي أو ملغي'}
          </span>
        )}
      </section>

      <section className={styles.stats}>
        <div className={styles.statCard}>
          <div className={styles.statIcon}><FaClock /></div>
          <div><p>تذاكر مفتوحة</p><h3>{loading ? '…' : openTickets}</h3></div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon}><FaCheckCircle /></div>
          <div><p>تذاكر مغلقة أو محلولة</p><h3>{loading ? '…' : closedTickets}</h3></div>
        </div>
      </section>

      <section className={styles.updates}>
        <div className={styles.sectionHeader}>
          <h3>آخر التحديثات</h3>
          <button onClick={() => navigate('/tickets')}>عرض جميع التذاكر</button>
        </div>

        <div className={styles.ticketList}>
          {loading ? (
            <p>جارٍ تحميل التذاكر…</p>
          ) : tickets.length === 0 ? (
            <p>ليس لديك تذاكر مسجلة حتى الآن</p>
          ) : tickets.map((ticket) => {
            const type = ticket.status === 'new' ? 'processing' :
              ticket.status === 'inProgress' ? 'processing' : 'completed';

            return (
              <article key={ticket.id} className={styles.ticketCard}>
                <div className={styles.ticketIcon}><FaTicketAlt /></div>
                <div className={styles.ticketInfo}>
                  <h4>{ticket.title || 'بدون عنوان'}</h4>
                  <p>رقم التذكرة: #{ticket.id}</p>
                  <span>{ticket.content || ''}</span>
                </div>
                <div className={styles.ticketMeta}>
                  <span className={styles[type]}>{STATUS_LABELS[ticket.status] || 'غير محددة'}</span>
                  <small>{formatDate(ticket.created_at)}</small>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
