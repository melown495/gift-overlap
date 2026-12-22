const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

class Html {
  constructor(text) {
    this.text = text;
  }
  toString() {
    return this.text;
  }
}

const render = (value) => {
  if (Array.isArray(value)) return value.map(render).join('');
  if (value instanceof Html) return value.text;
  return value === null || value === undefined || value === false ? '' : String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
};

// 끼워 넣는 값은 모두 이스케이프한다. html`…`로 만든 조각만 그대로 들어간다.
export const html = (strings, ...values) => new Html(strings.reduce((out, part, i) => out + render(values[i - 1]) + part));
