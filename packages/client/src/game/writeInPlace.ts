/** The same elements in the same places, whatever their words and attributes are. */
function sameShape(a: Node, b: Node): boolean {
  if (a.nodeName !== b.nodeName || a.childNodes.length !== b.childNodes.length) return false;
  for (let i = 0; i < a.childNodes.length; i++) if (!sameShape(a.childNodes[i]!, b.childNodes[i]!)) return false;
  return true;
}

function copyOver(to: Node, from: Node): void {
  if (to.nodeType === Node.TEXT_NODE) {
    if ((to as Text).data !== (from as Text).data) (to as Text).data = (from as Text).data;
    return;
  }
  const a = to as Element, b = from as Element;
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (let i = 0; i < a.childNodes.length; i++) copyOver(a.childNodes[i]!, b.childNodes[i]!);
}

/**
 * `el.innerHTML = html`, but what is already there stays and only its words and attributes change, when the parts are
 * the same ones: a count going down each second puts no element in or out, which would have the browser look over the
 * page's `:has()` rules again.
 */
export function writeInPlace(el: Element, html: string): void {
  const next = document.createElement('template');
  next.innerHTML = html;
  const to = [...el.childNodes], from = [...next.content.childNodes];
  if (to.length === from.length && to.every((n, i) => sameShape(n, from[i]!))) to.forEach((n, i) => copyOver(n, from[i]!));
  else el.replaceChildren(next.content);
}
