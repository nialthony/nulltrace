// Telegram HTML formatting: escape everything, then convert the small
// Markdown subset LLM answers use into Telegram-safe HTML.
export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function mdToHtml(md) {
  let out = esc(md);
  out = out.replace(/```[\w]*\n?([\s\S]*?)```/g, '<pre>$1</pre>');
  out = out.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  out = out.replace(/(^|\n)#{1,6}\s+(.+)/g, '$1<b>$2</b>');
  out = out.replace(/(^|\n)\s*[-*]\s+/g, '$1• ');
  return out;
}
export const html = { parse_mode: 'HTML' };
