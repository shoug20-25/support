import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaBell,
  FaCheck,
  FaCheckDouble,
  FaClock,
  FaExclamationCircle,
  FaTimes,
} from 'react-icons/fa';

import { supabase } from './lib/supabaseClient';
import styles from './NotificationBell.module.css';

const MAX_NOTIFICATIONS = 4;

function NotificationBell() {
  const navigate = useNavigate();
  const wrapperRef = useRef(null);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [panelPosition, setPanelPosition] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const unreadCount = notifications.filter((item) => !item.is_read).length;

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;

      if (!authData.user) {
        setNotifications([]);
        return;
      }

      const { data, error: queryError } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', authData.user.id)
        .order('created_at', { ascending: false })
        .limit(MAX_NOTIFICATIONS);

      if (queryError) throw queryError;
      setNotifications(data || []);
    } catch (loadError) {
      console.error('Notifications loading error:', loadError);
      setError('تعذر تحميل الإشعارات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let channel;
    let cancelled = false;

    const subscribe = async () => {
      const { data } = await supabase.auth.getUser();
      const userId = data.user?.id;
      if (!userId || cancelled) return;

      channel = supabase
        .channel(`notifications-${userId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            setNotifications((previous) =>
              [payload.new, ...previous].slice(0, MAX_NOTIFICATIONS)
            );
          }
        )
        .subscribe();
    };

    loadNotifications();
    subscribe();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [loadNotifications]);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };

    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  const handleNotificationClick = async (notification) => {
    if (!notification.is_read) {
      const { error: updateError } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notification.id);

      if (updateError) {
        console.error('Error updating notification:', updateError);
        return;
      }

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notification.id ? { ...item, is_read: true } : item
        )
      );
    }

    setShowNotifications(false);
    const role = localStorage.getItem('role');
    navigate(
      role === 'employee'
        ? `/employee/tickets/${notification.ticket_id}`
        : `/tickets/${notification.ticket_id}`,
      { state: { notificationRefreshToken: Date.now() } }
    );
  };

  const markAsRead = async (notificationId) => {
    setUpdatingId(notificationId);
    const { error: updateError } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
      .eq('is_read', false);

    if (updateError) {
      console.error('Error marking notification as read:', updateError);
      setError('تعذر تحديث حالة الإشعار');
    } else {
      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notificationId ? { ...item, is_read: true } : item
        )
      );
    }
    setUpdatingId(null);
  };

  const markAllAsRead = async () => {
    const unreadIds = notifications
      .filter((item) => !item.is_read)
      .map((item) => item.id);
    if (!unreadIds.length) return;

    setUpdatingId('all');
    const { error: updateError } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .in('id', unreadIds);

    if (updateError) {
      console.error('Error marking all notifications as read:', updateError);
      setError('تعذر تحديث حالة الإشعارات');
    } else {
      setNotifications((previous) =>
        previous.map((item) => ({ ...item, is_read: true }))
      );
    }
    setUpdatingId(null);
  };

  const handleItemKeyDown = (event, notification) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleNotificationClick(notification);
    }
  };

  const formatDate = (date) =>
    new Intl.DateTimeFormat('ar-SA', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(date));

  const toggleNotifications = () => {
    if (!showNotifications && wrapperRef.current) {
      const bounds = wrapperRef.current.getBoundingClientRect();
      const maxRight = window.innerWidth - 384;
      const right = Math.max(
        12,
        Math.min(window.innerWidth - bounds.right, maxRight)
      );
      setPanelPosition({ top: bounds.bottom + 12, right });
    }
    setShowNotifications((previous) => !previous);
  };

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        type="button"
        className={`${styles.bellButton} ${showNotifications ? styles.active : ''}`}
        aria-label="الإشعارات"
        aria-expanded={showNotifications}
        onClick={toggleNotifications}
      >
        <FaBell />
        {unreadCount > 0 && (
          <span className={styles.badge}>{unreadCount}</span>
        )}
      </button>

      {showNotifications && (
        <section
          className={styles.panel}
          dir="rtl"
          aria-label="الإشعارات"
          style={panelPosition ? {
            '--notifications-panel-top': `${panelPosition.top}px`,
            '--notifications-panel-right': `${panelPosition.right}px`,
          } : undefined}
        >
          <div className={styles.panelHeader}>
            <div>
              <h3>الإشعارات</h3>
              <span>
                {unreadCount
                  ? `${unreadCount} إشعار غير مقروء`
                  : 'لا توجد إشعارات جديدة'}
              </span>
            </div>
            <button
              type="button"
              className={styles.closeButton}
              aria-label="إغلاق الإشعارات"
              onClick={() => setShowNotifications(false)}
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

          <div className={styles.list}>
            {loading ? (
              <div className={styles.empty}>جارٍ تحميل الإشعارات...</div>
            ) : error ? (
              <div className={styles.empty}>{error}</div>
            ) : notifications.length ? (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`${styles.item} ${
                    notification.is_read ? styles.read : styles.unread
                  }`}
                  onClick={() => handleNotificationClick(notification)}
                  onKeyDown={(event) => handleItemKeyDown(event, notification)}
                  role="button"
                  tabIndex={0}
                >
                  <span className={styles.icon}>
                    <FaExclamationCircle />
                  </span>
                  <span className={styles.content}>
                    <strong>{notification.title || 'إشعار جديد'}</strong>
                    <span>{notification.message}</span>
                    <small>
                      <FaClock />
                      {formatDate(notification.created_at)}
                    </small>
                    {!notification.is_read && (
                      <button
                        type="button"
                        className={styles.markReadButton}
                        onClick={(event) => {
                          event.stopPropagation();
                          markAsRead(notification.id);
                        }}
                        disabled={updatingId === notification.id}
                      >
                        <FaCheck />
                        تحديد كمقروء
                      </button>
                    )}
                  </span>
                  {!notification.is_read && <span className={styles.unreadDot} />}
                </div>
              ))
            ) : (
              <div className={styles.empty}>لا توجد إشعارات</div>
            )}
          </div>

          <div className={styles.footer}>
            <button type="button" onClick={loadNotifications} disabled={loading}>
              تحديث الإشعارات
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

export default NotificationBell;
