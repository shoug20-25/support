function AdminDashboard() {
  const username = localStorage.getItem('username');

  return (
    <main dir="rtl">
      <h1>لوحة تحكم المدير</h1>
      <p>مرحبًا {username}</p>
      <p>واجهة المدير قيد التطوير.</p>
    </main>
  );
}

export default AdminDashboard;