import { useEffect, useState } from 'react';
import { FaBan, FaCheck, FaDesktop } from 'react-icons/fa';

import styles from './Subscriptions.module.css';
import { supabase } from '../lib/supabaseClient';

const STATUS_LABELS = {
  active: 'ساري',
  pending: 'بانتظار التفعيل',
  expired: 'منتهي',
  cancelled: 'ملغي',
};

function isExpired(subscription) {
  if (subscription.status === 'expired') return true;
  if (!subscription.end_date) return false;

  return subscription.end_date < new Date().toISOString().slice(0, 10);
}

function formatDate(date) {
  if (!date) return 'غير محدد';

  return new Date(`${date}T00:00:00`).toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function Subscriptions() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadSubscriptions = async () => {
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!authData.user) throw new Error('يرجى تسجيل الدخول مجددًا.');

        const { data, error: queryError } = await supabase
          .from('subscriptions')
          .select('id, system_name, start_date, end_date, status, payment_status')
          .eq('customer_id', authData.user.id)
          .order('created_at', { ascending: false });

        if (queryError) throw queryError;
        if (active) setSubscriptions(data || []);
      } catch (loadError) {
        console.error('Customer subscriptions loading error:', loadError);
        if (active) setError(loadError.message || 'تعذر تحميل الاشتراكات.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSubscriptions();
    return () => {
      active = false;
    };
  }, []);

  const activeCount = subscriptions.filter(
    (subscription) => subscription.status === 'active' && !isExpired(subscription)
  ).length;
  const expiredCount = subscriptions.filter(isExpired).length;

  return (
    <div className={styles.subscriptions} dir="rtl">
      <h1 className={styles.pageTitle}>اشتراكاتي</h1>

      <div className={styles.summaryCards}>
        <div className={styles.summaryCard}>
          <div>
            <p>الاشتراكات السارية</p>
            <h2>{loading ? '…' : activeCount}</h2>
          </div>
          <div className={`${styles.summaryIcon} ${styles.activeIcon}`}><FaCheck /></div>
        </div>

        <div className={styles.summaryCard}>
          <div>
            <p>الاشتراكات المنتهية</p>
            <h2>{loading ? '…' : expiredCount}</h2>
          </div>
          <div className={`${styles.summaryIcon} ${styles.expiredIcon}`}><FaBan /></div>
        </div>
      </div>

      {error ? (
        <div className={styles.tableContainer} role="alert">{error}</div>
      ) : loading ? (
        <div className={styles.tableContainer}>جارٍ تحميل اشتراكاتك…</div>
      ) : subscriptions.length === 0 ? (
        <div className={styles.tableContainer}>لا توجد اشتراكات مرتبطة بحسابك حتى الآن.</div>
      ) : (
        <div className={styles.tableContainer}>
          <table className={styles.subscriptionTable}>
            <thead>
              <tr>
                <th>اسم النظام</th>
                <th>تاريخ البداية</th>
                <th>تاريخ النهاية</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              {subscriptions.map((subscription) => {
                const expired = isExpired(subscription);
                const status = expired ? 'expired' : subscription.status;

                return (
                  <tr key={subscription.id}>
                    <td>
                      <div className={styles.systemName}>
                        <FaDesktop className={styles.systemIcon} />
                        <span>{subscription.system_name || 'نظام غير محدد'}</span>
                      </div>
                    </td>
                    <td>{formatDate(subscription.start_date)}</td>
                    <td>{formatDate(subscription.end_date)}</td>
                    <td>
                      <span className={status === 'active' ? styles.activeBadge : status === 'pending' ? styles.pendingBadge : styles.expiredBadge}>
                        {STATUS_LABELS[status] || 'غير محدد'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default Subscriptions;
