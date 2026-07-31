import { h } from '../utils/dom.js';
import { login, isSupabaseConfigured } from '../supabase.js';
import { navigate } from '../router.js';

export function renderLoginView() {
  const container = h('div', { className: 'card center col anim-slide-up', style: { maxWidth: '400px', margin: '2rem auto', padding: '2rem' } });

  const title = h('h1', { className: 'title', style: { marginBottom: '1.5rem', textAlign: 'center' } }, ['登录']);
  container.appendChild(title);

  if (!isSupabaseConfigured()) {
    const warning = h('div', { style: { color: 'var(--color-wrong)', marginBottom: '1rem', textAlign: 'center' } }, ['请先在 js/config.js 中配置 Supabase URL 和 Anon Key。']);
    container.appendChild(warning);
  }

  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      const email = emailInput.value;
      const password = passwordInput.value;

      try {
        submitBtn.disabled = true;
        submitBtn.textContent = '登录中...';
        await login(email, password);
        // Login success, redirect to home will happen in auth state listener ideally,
        // but we can trigger navigation and page reload here to initialize user state.
        window.location.hash = '#/home';
        window.location.reload();
      } catch (err) {
        alert('登录失败: ' + err.message);
        submitBtn.disabled = false;
        submitBtn.textContent = '登录';
      }
    }
  });

  const emailGroup = h('div', { style: { marginBottom: '1rem' } });
  const emailLabel = h('label', { style: { display: 'block', marginBottom: '0.5rem' } }, ['邮箱']);
  const emailInput = h('input', { type: 'email', required: true, style: { width: '100%', padding: '0.75rem', borderRadius: '8px', border: '2px solid var(--color-surface)', fontSize: '1rem' } });
  emailGroup.appendChild(emailLabel);
  emailGroup.appendChild(emailInput);

  const passwordGroup = h('div', { style: { marginBottom: '1.5rem' } });
  const passwordLabel = h('label', { style: { display: 'block', marginBottom: '0.5rem' } }, ['密码']);
  const passwordInput = h('input', { type: 'password', required: true, style: { width: '100%', padding: '0.75rem', borderRadius: '8px', border: '2px solid var(--color-surface)', fontSize: '1rem' } });
  passwordGroup.appendChild(passwordLabel);
  passwordGroup.appendChild(passwordInput);

  const submitBtn = h('button', { type: 'submit', className: 'btn btn-primary btn-block', style: { fontSize: '1.1rem', padding: '0.75rem' } }, ['登录']);

  form.appendChild(emailGroup);
  form.appendChild(passwordGroup);
  form.appendChild(submitBtn);

  container.appendChild(form);

  return container;
}
