import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FaBell,
  FaBars,
  FaCheck,
  FaCheckDouble,
  FaTimes,
  FaClock,
  FaExclamationCircle,
} from 'react-icons/fa';

import { supabase } from '../lib/supabaseClient';
import styles from './AdminHeader.module.css';

function AdminHeader({ username, onMenuClick }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const notificationRef = useRef(null);

  // جلب الإشعارات
  const loadNotifications = useCallback(async () => {
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('activity_logs')
        .select(`
          id,
          actor_id,
          action,
          entity_type,
          entity_id,
          description,
          created_at,
          read_at
        `)
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;

      const actorIds = [
        ...new Set(
          (data || [])
            .map((item) => item.actor_id)
            .filter(Boolean)
        ),
      ];

      let profilesMap = {};

      if (actorIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, full_name, username')
          .in('id', actorIds);

        if (profilesError) throw profilesError;

        profilesMap = Object.fromEntries(
          (profiles || []).map((profile) => [
            profile.id,
            profile.full_name || profile.username || 'مستخدم',
          ])
        );
      }

      const formattedNotifications = (data || []).map((item) => ({
        ...item,
        actorName: profilesMap[item.actor_id] || 'مستخدم',
      }));

      setNotifications(formattedNotifications);

      setUnreadCount(
        formattedNotifications.filter((item) => !item.read_at).length
      );

    } catch (error) {
      console.error('Notifications loading error:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // تحميل أولي + استقبال الإشعارات لحظيًا
  useEffect(() => {
    loadNotifications();

    const channel = supabase
      .channel('admin-activity-notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activity_logs',
        },
        (payload) => {
          console.log('New activity notification:', payload.new);
          loadNotifications();
        }
      )
      .subscribe((status) => {
        console.log('Notifications realtime status:', status);
      });

    // تحديث احتياطي كل دقيقة
    const interval = setInterval(() => {
      loadNotifications();
    }, 60000);

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [loadNotifications]);

  // إغلاق القائمة عند الضغط خارجها
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setShowNotifications(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  // تحديد إشعار كمقروء
  const markAsRead = async (notificationId) => {
    setUpdatingId(notificationId);

    try {
      const { error } = await supabase
        .from('activity_logs')
        .update({ read_at: new Date().toISOString() })
        .eq('id', notificationId)
        .is('read_at', null);

      if (error) throw error;

      await loadNotifications();

    } catch (error) {
      console.error('Mark notification as read error:', error);
    } finally {
      setUpdatingId(null);
    }
  };

  // تحديد جميع الإشعارات كمقروءة
  const markAllAsRead = async () => {
    const unreadIds = notifications
      .filter((item) => !item.read_at)
      .map((item) => item.id);

    if (!unreadIds.length) return;

    setUpdatingId('all');

    try {
      const { error } = await supabase
        .from('activity_logs')
        .update({ read_at: new Date().toISOString() })
        .in('id', unreadIds);

      if (error) throw error;

      await loadNotifications();

    } catch (error) {
      console.error('Mark all notifications as read error:', error);
    } finally {
      setUpdatingId(null);
    }
  };

  const formatDate = (date) => {
    if (!date) return '';

    return new Intl.DateTimeFormat('ar-SA', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(date));
  };

  return (
    <header className={styles.header} dir="rtl">

      <div className={styles.headerRight}>
        <button
          className={styles.menuToggle}
          onClick={onMenuClick}
          aria-label="فتح القائمة"
          type="button"
        >
          <FaBars />
        </button>

        <div className={styles.headerTitle}>
          <h1>لوحة التحكم</h1>
          <p>مرحباً {username}، إليك ملخص أداء النظام.</p>
        </div>
      </div>

      <div className={styles.headerLeft}>

        <div className={styles.notificationWrapper} ref={notificationRef}>
          <button
            className={`${styles.notificationButton} ${
              showNotifications ? styles.notificationActive : ''
            }`}
            onClick={() => setShowNotifications((prev) => !prev)}
            aria-label="الإشعارات"
            aria-expanded={showNotifications}
            type="button"
          >
            <FaBell />

            {unreadCount > 0 && (
              <span className={styles.notificationBadge}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className={styles.notificationPanel}>

              <div className={styles.notificationHeader}>
                <div>
                  <h3>الإشعارات</h3>
                  <span>
                    {unreadCount > 0
                      ? `${unreadCount} إشعار غير مقروء`
                      : 'لا توجد إشعارات جديدة'}
                  </span>
                </div>

                <button
                  type="button"
                  className={styles.closeNotifications}
                  onClick={() => setShowNotifications(false)}
                  aria-label="إغلاق الإشعارات"
                >
                  <FaTimes />
                </button>
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  className={styles.markAllButton}
                  onClick={markAllAsRead}
                  disabled={updatingId === 'all'}
                >
                  <FaCheckDouble />
                  تحديد الكل كمقروء
                </button>
              )}

              <div className={styles.notificationList}>

                {loading && notifications.length === 0 ? (
                  <div className={styles.notificationEmpty}>
                    جارٍ تحميل الإشعارات...
                  </div>
                ) : notifications.length === 0 ? (
                  <div className={styles.notificationEmpty}>
                    <FaBell />
                    <p>لا توجد إشعارات حتى الآن</p>
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={`${styles.notificationItem} ${
                        !notification.read_at
                          ? styles.unreadNotification
                          : ''
                      }`}
                    >
                      <div className={styles.notificationIcon}>
                        <FaExclamationCircle />
                      </div>

                      <div className={styles.notificationContent}>
                        <p>{notification.description}</p>

                        <span className={styles.notificationActor}>
                          بواسطة: {notification.actorName}
                        </span>

                        <span className={styles.notificationDate}>
                          <FaClock />
                          {formatDate(notification.created_at)}
                        </span>

                        {!notification.read_at && (
                          <button
                            type="button"
                            className={styles.markReadButton}
                            onClick={() => markAsRead(notification.id)}
                            disabled={updatingId === notification.id}
                          >
                            <FaCheck />
                            تحديد كمقروء
                          </button>
                        )}
                      </div>

                      {!notification.read_at && (
                        <span className={styles.unreadDot}></span>
                      )}
                    </div>
                  ))
                )}

              </div>

              <div className={styles.notificationFooter}>
                <button
                  type="button"
                  onClick={loadNotifications}
                  disabled={loading}
                >
                  تحديث الإشعارات
                </button>
              </div>

            </div>
          )}
        </div>

        <div className={styles.headerAvatar}>
          {(username || 'م').charAt(0)}
        </div>

      </div>
    </header>
  );
}

export default AdminHeader;