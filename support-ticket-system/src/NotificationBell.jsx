import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaBell } from 'react-icons/fa';

import { supabase } from './lib/supabaseClient';
import styles from './NotificationBell.module.css';


function NotificationBell() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [loading, setLoading] = useState(true);

  const unreadCount = notifications.filter(
    (item) => !item.is_read
  ).length;

  useEffect(() => {
    let channel;

    const loadNotifications = async () => {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        setLoading(false);
        return;
      }

      const userId = authData.user.id;

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(30);

      if (!error) {
        setNotifications(data || []);
      }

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
            setNotifications((previous) => [
              payload.new,
              ...previous,
            ].slice(0, 30));
          }
        )
        .subscribe();

      setLoading(false);
    };

    loadNotifications();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, []);

  const handleNotificationClick = async (notification) => {
    if (!notification.is_read) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notification.id);

      if (error) {
        console.error('Error updating notification:', error);
        return;
      }

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notification.id
            ? { ...item, is_read: true }
            : item
        )
      );
    }

    setShowNotifications(false);

    const role = localStorage.getItem('role');

    navigate(
      role === 'employee'
        ? `/employee/tickets/${notification.ticket_id}`
        : `/tickets/${notification.ticket_id}`
    );
  };

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={styles.bellButton}
        aria-label="الإشعارات"
        aria-expanded={showNotifications}
        onClick={() =>
          setShowNotifications((previous) => !previous)
        }
      >
        <FaBell />

        {unreadCount > 0 && (
          <span className={styles.badge}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {showNotifications && (
        <div className={styles.panel} dir="rtl">
          <div className={styles.panelHeader}>
            <h3>الإشعارات</h3>
            <span>{notifications.length} إشعارات</span>
          </div>

          <div className={styles.list}>
            {loading ? (
              <div className={styles.empty}>
                جارٍ تحميل الإشعارات...
              </div>
            ) : notifications.length > 0 ? (
              notifications.map((notification) => (
                <button
                  type="button"
                  key={notification.id}
                  className={`${styles.item} ${
                    notification.is_read
                      ? styles.read
                      : styles.unread
                  }`}
                  onClick={() =>
                    handleNotificationClick(notification)
                  }
                >
                  <span className={styles.dot}></span>

                  <span className={styles.content}>
                    <strong>{notification.title}</strong>

                    <span>{notification.message}</span>

                    <small>
                      {new Date(
                        notification.created_at
                      ).toLocaleString('ar-SA')}
                    </small>
                  </span>
                </button>
              ))
            ) : (
              <div className={styles.empty}>
                لا توجد إشعارات
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;