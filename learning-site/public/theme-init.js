// 提前读取主题选择，避免首屏闪烁；纯本地偏好，不访问网络。
(() => {
  let theme = 'light';
  try {
    const saved = localStorage.getItem('minimind-theme');
    if (saved === 'dark' || saved === 'light') theme = saved;
  } catch {}
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#faf8f4' : '#111315');
})();
