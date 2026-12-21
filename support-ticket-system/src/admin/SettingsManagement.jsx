import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import styles from './SettingsManagement.module.css';

const tabs = [
  { id: 'profile', label: 'الملف الشخصي', icon: '👤' },
  { id: 'company', label: 'الشركة', icon: '🏢' },
  { id: 'roles', label: 'الصلاحيات', icon: '🔐' },
  { id: 'notifications', label: 'الإشعارات', icon: '🔔' },
  { id: 'security', label: 'الأمان', icon: '🛡️' },
  { id: 'integrations', label: 'التكاملات', icon: '🔗' },
  { id: 'danger', label: 'منطقة الخطر', icon: '⚠️' },
];

const initialNotifications = [
  { id: 'newTicket', label: 'تذكرة جديدة', enabled: true },
  { id: 'urgentTicket', label: 'تذكرة عاجلة لم تُسند', enabled: true },
  { id: 'responseTime', label: 'تجاوز وقت الاستجابة المحدد', enabled: true },
  { id: 'subscription', label: 'اشتراك على وشك الانتهاء', enabled: false },
];

const initialPermissions = [
  { id: 'assignTickets', label: 'إسناد التذاكر', admin: true, employee: false },
  { id: 'manageEmployees', label: 'إدارة الموظفين', admin: true, employee: false },
  { id: 'manageSubscriptions', label: 'إدارة الاشتراكات', admin: true, employee: false },
  { id: 'viewReports', label: 'عرض التقارير', admin: true, employee: true },
];

export default function SettingsManagement() {
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');

  const [profile, setProfile] = useState({
    id: '',
    full_name: '',
    username: '',
    phone: '',
    email: '',
    password: '',
  });

  const [company, setCompany] = useState({
    name: '',
    timezone: 'Asia/Riyadh',
    language: 'ar',
  });

  const [notifications, setNotifications] = useState(initialNotifications);
  const [permissions, setPermissions] = useState(initialPermissions);
  const [twoFactor, setTwoFactor] = useState(false);
  const [confirmName, setConfirmName] = useState('');

  useEffect(() => {
    loadProfile();
  }, []);

  const showMessage = (text, type = 'success') => {
    setMessage(text);
    setMessageType(type);

    setTimeout(() => {
      setMessage('');
    }, 3500);
  };

  // تحميل بيانات المدير
  const loadProfile = async () => {
    setLoading(true);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      const user = authData.user;

      if (!user) {
        throw new Error('لم يتم العثور على المستخدم.');
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, full_name, phone, role')
        .eq('id', user.id)
        .single();

      if (error) throw error;

      setProfile({
        id: user.id,
        full_name: data.full_name || '',
        username: data.username || '',
        phone: data.phone || '',
        email: user.email || '',
        password: '',
      });
    } catch (error) {
      console.error('Profile loading error:', error);
      showMessage('تعذر تحميل بيانات الملف الشخصي.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // تحديث الحقول القابلة للتعديل
  const updateProfileField = (field, value) => {
    setProfile((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // تغيير كلمة المرور فقط
  const saveProfile = async (e) => {
    e.preventDefault();

    if (!profile.password.trim()) {
      showMessage('يرجى إدخال كلمة المرور الجديدة.', 'error');
      return;
    }

    if (profile.password.length < 6) {
      showMessage('كلمة المرور يجب ألا تقل عن 6 أحرف.', 'error');
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: profile.password,
      });

      if (error) throw error;

      setProfile((prev) => ({
        ...prev,
        password: '',
      }));

      showMessage('تم تغيير كلمة المرور بنجاح.');
    } catch (error) {
      console.error('Password update error:', error);
      showMessage(
        error.message || 'حدث خطأ أثناء تغيير كلمة المرور.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  // تغيير حالة الإشعارات
  const toggleNotification = (id) => {
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, enabled: !item.enabled }
          : item
      )
    );
  };

  // تغيير الصلاحيات المعروضة
  const togglePermission = (id, role) => {
    setPermissions((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, [role]: !item[role] }
          : item
      )
    );
  };

  const saveLocalSettings = () => {
    showMessage(
      'تم تحديث الاختيارات في الصفحة، لكن حفظها الدائم يحتاج إعداد قاعدة البيانات.',
      'info'
    );
  };

  // الملف الشخصي
  const renderProfile = () => (
    <form onSubmit={saveProfile}>
      <div className={styles.sectionHeader}>
        <h2>الملف الشخصي</h2>
        <p>عرض معلومات حسابك الشخصي وتغيير كلمة المرور.</p>
      </div>

      <div className={styles.formGrid}>
        <label className={styles.field}>
          الاسم الكامل
          <input
            type="text"
            value={profile.full_name}
            disabled
            readOnly
          />
        </label>

        <label className={styles.field}>
          اسم المستخدم
          <input
            type="text"
            value={profile.username}
            disabled
            readOnly
          />
        </label>

        <label className={styles.field}>
          البريد الإلكتروني
          <input
            type="email"
            value={profile.email}
            disabled
            readOnly
          />
        </label>

        <label className={styles.field}>
          رقم الجوال
          <input
            type="tel"
            value={profile.phone}
            disabled
            readOnly
          />
        </label>

        <label className={`${styles.field} ${styles.fullWidth}`}>
          كلمة المرور الجديدة
          <input
            type="password"
            value={profile.password}
            onChange={(e) =>
              updateProfileField('password', e.target.value)
            }
            placeholder="أدخلي كلمة المرور الجديدة"
            minLength={6}
          />
        </label>
      </div>

      <div className={styles.actions}>
        <button
          type="submit"
          className={styles.primaryButton}
          disabled={saving}
        >
          {saving ? 'جارٍ التحديث...' : 'تغيير كلمة المرور'}
        </button>
      </div>
    </form>
  );

  // إعدادات الشركة
  const renderCompany = () => (
    <>
      <div className={styles.sectionHeader}>
        <h2>إعدادات الشركة</h2>
        <p>إدارة معلومات الشركة والإعدادات العامة.</p>
      </div>

      <div className={styles.formGrid}>
        <label className={styles.field}>
          اسم الشركة
          <input
            value={company.name}
            onChange={(e) =>
              setCompany({ ...company, name: e.target.value })
            }
            placeholder="اسم الشركة"
          />
        </label>

        <label className={styles.field}>
          المنطقة الزمنية
          <select
            value={company.timezone}
            onChange={(e) =>
              setCompany({ ...company, timezone: e.target.value })
            }
          >
            <option value="Asia/Riyadh">توقيت الرياض (GMT+3)</option>
            <option value="Asia/Dubai">توقيت دبي (GMT+4)</option>
          </select>
        </label>

        <label className={styles.field}>
          اللغة الافتراضية
          <select
            value={company.language}
            onChange={(e) =>
              setCompany({ ...company, language: e.target.value })
            }
          >
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
        </label>

        <label className={styles.field}>
          شعار الشركة
          <input type="file" accept="image/*" />
        </label>
      </div>

      <div className={styles.infoBox}>
        إعدادات الشركة ظاهرة حاليًا في الواجهة فقط. نحتاج إنشاء جدول
        مخصص لحفظها بشكل دائم.
      </div>

      <div className={styles.actions}>
        <button
          className={styles.primaryButton}
          onClick={saveLocalSettings}
        >
          حفظ الاختيارات
        </button>
      </div>
    </>
  );

  // الصلاحيات
  const renderPermissions = () => (
    <>
      <div className={styles.sectionHeader}>
        <h2>إدارة الصلاحيات</h2>
        <p>تحديد الصلاحيات المتاحة لكل دور داخل النظام.</p>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.permissionsTable}>
          <thead>
            <tr>
              <th>الصلاحية</th>
              <th>المدير</th>
              <th>الموظف</th>
            </tr>
          </thead>

          <tbody>
            {permissions.map((item) => (
              <tr key={item.id}>
                <td>{item.label}</td>

                <td>
                  <input
                    type="checkbox"
                    checked={item.admin}
                    onChange={() =>
                      togglePermission(item.id, 'admin')
                    }
                  />
                </td>

                <td>
                  <input
                    type="checkbox"
                    checked={item.employee}
                    onChange={() =>
                      togglePermission(item.id, 'employee')
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.infoBox}>
        تغيير الخيارات هنا لا يغيّر صلاحيات الوصول الفعلية. يلزم
        ربطها بسياسات RLS والتحقق من الصلاحيات في النظام.
      </div>

      <div className={styles.actions}>
        <button
          className={styles.primaryButton}
          onClick={saveLocalSettings}
        >
          حفظ الاختيارات
        </button>
      </div>
    </>
  );

  // الإشعارات
  const renderNotifications = () => (
    <>
      <div className={styles.sectionHeader}>
        <h2>الإشعارات</h2>
        <p>اختاري التنبيهات التي ترغبين في متابعتها.</p>
      </div>

      <div className={styles.settingsList}>
        {notifications.map((item) => (
          <div className={styles.settingRow} key={item.id}>
            <span>{item.label}</span>

            <label className={styles.switch}>
              <input
                type="checkbox"
                checked={item.enabled}
                onChange={() => toggleNotification(item.id)}
              />
              <span className={styles.slider}></span>
            </label>
          </div>
        ))}
      </div>

      <div className={styles.infoBox}>
        تفضيلات الإشعارات تحتاج جدولًا خاصًا لحفظها وربطها بخدمة
        إرسال التنبيهات.
      </div>

      <div className={styles.actions}>
        <button
          className={styles.primaryButton}
          onClick={saveLocalSettings}
        >
          حفظ الاختيارات
        </button>
      </div>
    </>
  );

  // الأمان
  const renderSecurity = () => (
    <>
      <div className={styles.sectionHeader}>
        <h2>الأمان</h2>
        <p>إعدادات حماية الحساب وتسجيل الدخول.</p>
      </div>

      <div className={styles.settingsList}>
        <div className={styles.settingRow}>
          <div>
            <strong>التحقق بخطوتين</strong>
            <small>
              تفعيل طبقة حماية إضافية عند تسجيل الدخول.
            </small>
          </div>

          <label className={styles.switch}>
            <input
              type="checkbox"
              checked={twoFactor}
              onChange={(e) => setTwoFactor(e.target.checked)}
            />
            <span className={styles.slider}></span>
          </label>
        </div>

        <div className={styles.settingRow}>
          <div>
            <strong>سجل الدخول</strong>
            <small>
              متابعة عمليات تسجيل الدخول إلى الحساب.
            </small>
          </div>

          <button
            className={styles.secondaryButton}
            onClick={() =>
              showMessage(
                'سجل الدخول غير مربوط حاليًا.',
                'info'
              )
            }
          >
            عرض السجل
          </button>
        </div>
      </div>

      <div className={styles.infoBox}>
        خيار التحقق بخطوتين ظاهر في الواجهة فقط حاليًا. تفعيله
        فعليًا يتطلب إعداد MFA في Supabase Auth.
      </div>

      <div className={styles.actions}>
        <button
          className={styles.primaryButton}
          onClick={saveLocalSettings}
        >
          حفظ الاختيارات
        </button>
      </div>
    </>
  );

  // التكاملات
  const renderIntegrations = () => (
    <>
      <div className={styles.sectionHeader}>
        <h2>التكاملات</h2>
        <p>الخدمات الخارجية المرتبطة بالنظام.</p>
      </div>

      <div className={styles.integrationCard}>
        <div>
          <h3>البريد الإلكتروني (SMTP)</h3>
          <p>ربط خدمة البريد لإرسال التنبيهات والرسائل.</p>
        </div>

        <span className={styles.statusPending}>غير مربوط</span>
      </div>

      <div className={styles.integrationCard}>
        <div>
          <h3>واتساب للأعمال</h3>
          <p>إرسال إشعارات ورسائل للعملاء عبر واتساب.</p>
        </div>

        <button
          className={styles.secondaryButton}
          onClick={() =>
            showMessage(
              'ربط واتساب يحتاج إعداد API وبيانات مزود الخدمة.',
              'info'
            )
          }
        >
          ربط الخدمة
        </button>
      </div>

      <div className={styles.infoBox}>
        التكاملات تحتاج بيانات مزودي الخدمات ومفاتيح API قبل
        تفعيلها.
      </div>
    </>
  );

  // منطقة الخطر
  const renderDanger = () => (
    <>
      <div className={styles.sectionHeader}>
        <h2 className={styles.dangerTitle}>منطقة الخطر</h2>
        <p>إجراءات حساسة قد تؤثر على بيانات النظام.</p>
      </div>

      <div className={styles.dangerCard}>
        <h3>حذف بيانات الشركة</h3>

        <p>
          حذف بيانات الشركة إجراء خطير ولا يمكن التراجع عنه.
          لن يتم تفعيل الحذف من هذه الصفحة قبل تحديد نطاق البيانات
          وآلية الحذف الآمنة.
        </p>

        <label className={styles.field}>
          اكتبي اسم الشركة للتأكيد
          <input
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            placeholder="اسم الشركة"
          />
        </label>

        <button
          className={styles.dangerButton}
          disabled={!confirmName.trim()}
          onClick={() =>
            showMessage(
              'حذف البيانات غير متاح حاليًا.',
              'error'
            )
          }
        >
          حذف بيانات الشركة
        </button>
      </div>
    </>
  );

  // عرض محتوى التبويب المحدد
  const renderContent = () => {
    switch (activeTab) {
      case 'profile':
        return renderProfile();

      case 'company':
        return renderCompany();

      case 'roles':
        return renderPermissions();

      case 'notifications':
        return renderNotifications();

      case 'security':
        return renderSecurity();

      case 'integrations':
        return renderIntegrations();

      case 'danger':
        return renderDanger();

      default:
        return renderProfile();
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        جارٍ تحميل الإعدادات...
      </div>
    );
  }

  return (
    <div className={styles.settingsPage}>
      <div className={styles.pageHeading}>
        <div>
          <h1>الإعدادات</h1>
          <p>إدارة إعدادات حساب المدير والنظام.</p>
        </div>
      </div>

      <div className={styles.settingsLayout}>
        <aside className={styles.settingsSidebar}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`${styles.tabButton} ${
                activeTab === tab.id ? styles.activeTab : ''
              } ${
                tab.id === 'danger' ? styles.dangerTab : ''
              }`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </aside>

        <section className={styles.settingsContent}>
          {renderContent()}
        </section>
      </div>

      {message && (
        <div
          className={`${styles.toast} ${
            messageType === 'error'
              ? styles.toastError
              : messageType === 'info'
                ? styles.toastInfo
                : ''
          }`}
        >
          {message}
        </div>
      )}
    </div>
  );
}
