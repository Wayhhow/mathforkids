/**
 * dom.js
 * DOM 辅助：h() 创建元素、delegate() 事件委托。
 */

/**
 * 创建 DOM 元素（hyperscript 风格）。
 * @param {string} tag        标签名，如 'div'、'button'
 * @param {object} [props]    属性：{ className, textContent, dataset, onclick, ... }
 * @param {Node[]|string[]} [children] 子节点
 * @returns {HTMLElement}
 */
export function h(tag, props = {}, children = []) {
  const el = document.createElement(tag);

  for (const [key, val] of Object.entries(props)) {
    if (val == null || val === false) continue;

    if (key === 'className') {
      el.className = val;
    } else if (key === 'textContent') {
      el.textContent = val;
    } else if (key === 'innerHTML') {
      el.innerHTML = val;
    } else if (key === 'dataset' && typeof val === 'object') {
      for (const [dk, dv] of Object.entries(val)) {
        el.dataset[dk] = dv;
      }
    } else if (key === 'style' && typeof val === 'object') {
      for (const [sk, sv] of Object.entries(val)) {
        el.style[sk] = sv;
      }
    } else if (key.startsWith('on') && typeof val === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), val);
    } else if (key === 'for') {
      el.setAttribute('for', val);
    } else if (key === 'role' || key === 'aria-live' || key.startsWith('aria-')) {
      el.setAttribute(key, val);
    } else {
      el.setAttribute(key, val);
    }
  }

  const kids = Array.isArray(children) ? children : [children];
  for (const child of kids) {
    if (child == null || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      el.appendChild(document.createTextNode(String(child)));
    } else if (child instanceof Node) {
      el.appendChild(child);
    }
  }

  return el;
}

/** 清空元素所有子节点 */
export function clearChildren(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/**
 * 事件委托：在 container 上监听 selector 元素的事件。
 * @returns {() => void} 取消监听函数
 */
export function delegate(container, eventType, selector, handler) {
  function listener(e) {
    const target = e.target.closest(selector);
    if (target && container.contains(target)) {
      handler(e, target);
    }
  }
  container.addEventListener(eventType, listener);
  return () => container.removeEventListener(eventType, listener);
}
