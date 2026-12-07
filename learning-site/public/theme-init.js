// 提前读取选择，避免先显示黑色再切白色；不访问网络或上传偏好。
(() => {
  let theme = 'light';
  try { const saved = localStorage.getItem('minimind-theme'); if(saved === 'dark' || saved === 'light') theme = saved; } catch {}
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f7fafb' : '#080d12');
})();
