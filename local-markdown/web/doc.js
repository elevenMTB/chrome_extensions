import MarkdownIt from 'markdown-it';
import taskLists from 'markdown-it-task-lists';
import hljs from 'highlight.js/lib/common';

const BLANK_IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  highlight(code, lang) {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return '<pre class="hljs"><code>' + hljs.highlight(code, { language: lang, ignoreIllegals: true }).value + '</code></pre>';
      } catch (_) {
        /* fallthrough */
      }
    }
    return '<pre class="hljs"><code>' + md.utils.escapeHtml(code) + '</code></pre>';
  },
}).use(taskLists, { enabled: true, label: false });

// mermaid 代码块先渲染成占位，等插入 DOM 后再懒加载渲染
const baseFence = md.renderer.rules.fence;
md.renderer.rules.fence = (tokens, idx, options, env, self) => {
  const info = (tokens[idx].info || '').trim().split(/\s+/)[0];
  if (info === 'mermaid') {
    return `<div class="mermaid" data-src="${md.utils.escapeHtml(tokens[idx].content)}"></div>`;
  }
  return baseFence(tokens, idx, options, env, self);
};

// 外链一律新开标签页，避免点一下就把编辑器页面顶掉
const baseLink =
  md.renderer.rules.link_open || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  tokens[idx].attrSet('target', '_blank');
  tokens[idx].attrSet('rel', 'noreferrer noopener');
  return baseLink(tokens, idx, options, env, self);
};

// 相对图片地址先留空，插入 DOM 后按文档目录解析并走 host 读字节
const baseImage = md.renderer.rules.image;
md.renderer.rules.image = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  const src = token.attrGet('src') || '';
  if (/^(https?:|data:|blob:)/i.test(src)) {
    token.attrJoin('class', 'md-img-external');
    return baseImage(tokens, idx, options, env, self);
  }
  token.attrSet('data-src', src);
  token.attrSet('src', BLANK_IMG);
  token.attrJoin('class', 'md-img');
  return self.renderToken(tokens, idx, options);
};

function lineStarts(src) {
  const out = [0];
  for (let i = 0; i < src.length; i++) {
    if (src.charCodeAt(i) === 10) out.push(i + 1);
  }
  return out;
}

/**
 * 把整篇 markdown 拆成顶层块，每块带上源码偏移和独立渲染的 HTML。
 * 顶层块之间的空行不属于任何块，替换源码时不会被改动。
 */
export function parseBlocks(src) {
  const tokens = md.parse(src, {});
  const lines = lineStarts(src);
  const groups = [];
  let cur = -1;
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    if (tk.level === 0) {
      groups.push({ i0: i, i1: i + 1, token: tk });
      cur = groups.length - 1;
    } else if (cur >= 0) {
      groups[cur].i1 = i + 1;
    }
  }
  return groups.map((g, index) => {
    const map = g.token.map;
    const start = map ? lines[map[0]] : null;
    const end = map ? (lines[map[1]] !== undefined ? lines[map[1]] : src.length) : null;
    return {
      index,
      type: g.token.type,
      start,
      end,
      editable: start !== null && end !== null && end > start,
      html: md.renderer.render(tokens.slice(g.i0, g.i1), md.options, {}),
    };
  });
}

/** 用块的新源码替换原文，保留块与块之间的空行。 */
export function spliceBlock(src, block, newText) {
  const text = newText.replace(/\s+$/, '');
  const tail = src[block.end - 1] === '\n' ? '\n' : '';
  return src.slice(0, block.start) + text + tail + src.slice(block.end);
}

export function resolveRelative(baseDir, rel) {
  if (!rel) return '';
  if (/^(https?:|data:|blob:|\/)/i.test(rel)) return rel;
  const stack = baseDir.split('/').filter(Boolean);
  for (const part of rel.split('/')) {
    if (part === '..') stack.pop();
    else if (part && part !== '.') stack.push(part);
  }
  return stack.join('/');
}
