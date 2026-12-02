import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaUser, FaLock, FaEye, FaEyeSlash } from 'react-icons/fa';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import styles from './Login.module.css';
import supportLogo from '../assets/support-logo.png';
import { supabase } from '../lib/supabaseClient';

const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, 'يرجى إدخال البريد الإلكتروني')
    .email('يرجى إدخال بريد إلكتروني صحيح'),

  password: z
    .string()
    .min(1, 'يرجى إدخال كلمة المرور')
    .min(6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل'),
});

function Login() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  const onSubmit = async (data) => {
    setLoginError('');
    setIsLoading(true);

    try {
      // تسجيل الدخول عبر Supabase Auth
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: data.username.trim(),
          password: data.password,
        });

      if (authError) {
        throw authError;
      }

      const user = authData.user;

      // جلب دور المستخدم وبياناته من profiles
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, username, full_name, phone')
        .eq('id', user.id)
        .single();

      if (profileError || !profile) {
        await supabase.auth.signOut();
        throw new Error('لم يتم العثور على بيانات الحساب');
      }

      const role = profile.role;
      const displayName =
        profile.username || user.email.split('@')[0];

      if (!['customer', 'employee', 'admin'].includes(role)) {
        await supabase.auth.signOut();
        throw new Error('صلاحية الحساب غير معروفة');
      }

      // تنظيف بيانات الجلسة القديمة
      localStorage.removeItem('employeeId');
      localStorage.removeItem('employeeUsername');
      localStorage.removeItem('customerUsername');
      localStorage.removeItem('adminUsername');

      // حفظ بيانات التوافق مع الصفحات الحالية
      localStorage.setItem('username', displayName);
      localStorage.setItem('role', role);
      localStorage.setItem('email', user.email);

      if (role === 'customer') {
        localStorage.setItem('customerUsername', displayName);
        localStorage.setItem('phone', profile.phone || '');
      }

      if (role === 'employee') {
        localStorage.setItem('employeeUsername', displayName);
        localStorage.setItem('employeeId', user.id);
      }

      if (role === 'admin') {
        localStorage.setItem('adminUsername', displayName);
      }

      // التوجيه حسب الصلاحية
      switch (role) {
        case 'employee':
          navigate('/employee/dashboard');
          break;

        case 'admin':
          navigate('/admin/dashboard');
          break;

        default:
          navigate('/dashboard');
      }
    } catch (error) {
      setLoginError(
        error.message === 'Invalid login credentials'
          ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة'
          : error.message || 'حدث خطأ أثناء تسجيل الدخول'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className={styles.loginPage} dir="rtl">
      <section className={styles.loginCard}>
        <div className={styles.logo}>
          <img src={supportLogo} alt="شعار نظام الدعم الفني" />
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className={styles.loginForm}
          noValidate
        >
          <div className={styles.formGroup}>
            <label htmlFor="username" className={styles.label}>
              <FaUser />
              <span>البريد الإلكتروني</span>
            </label>

            <input
              id="username"
              type="email"
              className={styles.input}
              autoComplete="username"
              placeholder="example@demo.com"
              {...register('username')}
            />

            {errors.username && (
              <p className={styles.errorMessage} role="alert">
                {errors.username.message}
              </p>
            )}
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="password" className={styles.label}>
              <FaLock />
              <span>كلمة المرور</span>
            </label>

            <div className={styles.passwordWrapper}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className={styles.input}
                autoComplete="current-password"
                {...register('password')}
              />

              <button
                type="button"
                className={styles.passwordToggle}
                onClick={() =>
                  setShowPassword((previous) => !previous)
                }
                aria-label={
                  showPassword
                    ? 'إخفاء كلمة المرور'
                    : 'إظهار كلمة المرور'
                }
              >
                {showPassword ? <FaEye /> : <FaEyeSlash />}
              </button>
            </div>

            {errors.password && (
              <p className={styles.errorMessage} role="alert">
                {errors.password.message}
              </p>
            )}
          </div>

          {loginError && (
            <p className={styles.errorMessage} role="alert">
              {loginError}
            </p>
          )}

          <button
            type="submit"
            className={styles.submitButton}
            disabled={isLoading}
          >
            <span>
              {isLoading ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول'}
            </span>
            <span className={styles.arrow}>←</span>
          </button>
        </form>
      </section>
    </main>
  );
}

export default Login;