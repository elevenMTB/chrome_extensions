import { EditorState } from '@codemirror/state';
import { EditorView, keymap, drawSelection, highlightSpecialChars } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';

// 深色配色。CM6 自带的 defaultHighlightStyle 是为浅色背景设计的，
// 在深色下会出现接近背景的深蓝/深紫，代码块的语言标记几乎看不清。
const darkHighlight = HighlightStyle.define([
  { tag: tags.heading, color: '#7aa2f7', fontWeight: '600' },
  { tag: tags.strong, color: '#f0f2f4', fontWeight: '600' },
  { tag: tags.emphasis, color: '#e4e6e8', fontStyle: 'italic' },
  { tag: tags.strikethrough, color: '#9aa0a6', textDecoration: 'line-through' },
  { tag: [tags.link, tags.url], color: '#57c98a' },
  { tag: [tags.monospace], color: '#9ece6a' },
  { tag: [tags.processingInstruction, tags.labelName], color: '#e0af68' },
  { tag: [tags.meta, tags.punctuation], color: '#8b9198' },
  { tag: tags.comment, color: '#6b7177', fontStyle: 'italic' },
  { tag: [tags.keyword, tags.operatorKeyword], color: '#c792ea' },
  { tag: tags.string, color: '#9ece6a' },
  { tag: tags.number, color: '#ff9e64' },
  { tag: tags.quote, color: '#9aa0a6', fontStyle: 'italic' },
  { tag: tags.list, color: '#7aa2f7' },
]);

const baseTheme = EditorView.theme({
  '&': { background: 'transparent', color: '#e4e6e8' },
  '.cm-content': { caretColor: '#57c98a', padding: '6px 0' },
  '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', lineHeight: '1.55' },
  '&.cm-focused': { outline: 'none' },
  '.cm-cursor': { borderLeftColor: '#57c98a' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { background: '#2f4a3c !important' },
});

/**
 * 一个轻量的 markdown 编辑器。块内编辑和整篇源码模式共用。
 */
export function createEditor({ doc, parent, onCommit, onCancel }) {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        history(),
        drawSelection(),
        highlightSpecialChars(),
        markdown(),
        syntaxHighlighting(darkHighlight),
        EditorView.lineWrapping,
        baseTheme,
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              onCommit && onCommit(view);
              return true;
            },
          },
          {
            key: 'Escape',
            run: () => {
              onCancel && onCancel(view);
              return true;
            },
          },
          ...defaultKeymap,
          ...historyKeymap,
        ]),
      ],
    }),
  });
  view.focus();
  return view;
}

export function destroyEditor(view) {
  if (!view) return;
  try {
    view.destroy();
  } catch (_) {
    /* ignore */
  }
}
