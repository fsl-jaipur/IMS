'use client';

import { useEffect } from 'react';
import { withHindiScript } from '@/lib/hindi-script';

/** Text inside these is left alone: code, form values, and anything marked data-no-hindi. */
const SKIP_INSIDE = 'script, style, noscript, textarea, input, code, pre, [data-no-hindi]';
const ATTRIBUTES = ['placeholder'] as const;

/**
 * Shows every English word on screen with its Hindi-letter spelling in brackets:
 * "Fabric rolls" → "Fabric (फैब्रिक) rolls (रोल्स)". Text React changes later is redone too.
 *
 * It works on the page as drawn, so strings in the code stay English and the app's logic,
 * which compares stage names, roles and categories, is untouched.
 */
export const HindiScriptLayer = () => {
  useEffect(() => {
    // What this layer last wrote into each text node, so it does not redo its own output.
    const written = new WeakMap<Node, string>();

    const updateText = (node: Text) => {
      const value = node.nodeValue ?? '';
      if (!/[A-Za-z]/.test(value) || written.get(node) === value) return;
      if (node.parentElement?.closest(SKIP_INSIDE)) return;
      const next = withHindiScript(value);
      written.set(node, next);
      if (next !== value) node.nodeValue = next;
    };

    const updateAttributes = (el: Element) => {
      if (el.closest('[data-no-hindi]')) return;
      for (const name of ATTRIBUTES) {
        const value = el.getAttribute(name);
        if (!value) continue;
        const key = `data-hindi-${name}`;
        if (el.getAttribute(key) === value) continue;
        const next = withHindiScript(value);
        el.setAttribute(key, next);
        if (next !== value) el.setAttribute(name, next);
      }
    };

    const walk = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) {
        updateText(root as Text);
        return;
      }
      if (root.nodeType !== Node.ELEMENT_NODE) return;
      updateAttributes(root as Element);
      (root as Element).querySelectorAll('[placeholder]').forEach(updateAttributes);
      const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = texts.nextNode(); n; n = texts.nextNode()) updateText(n as Text);
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'characterData') updateText(m.target as Text);
        else if (m.type === 'attributes') updateAttributes(m.target as Element);
        else m.addedNodes.forEach(walk);
      }
    });

    // Start once React has finished hydrating server-rendered text, so the two never disagree.
    const start = () => {
      walk(document.body);
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [...ATTRIBUTES],
      });
    };
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(start);

    return () => {
      cancelIdle(handle);
      observer.disconnect();
    };
  }, []);

  return null;
};
