import { defaultTreeAdapter, parse, type DefaultTreeAdapterTypes } from "parse5";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;
const { isElementNode, isTextNode } = defaultTreeAdapter;
const ignored = new Set(["head", "script", "style", "template", "noscript", "iframe", "object", "svg"]);
const tableSections = new Set(["tbody", "thead", "tfoot"]);

function hidden(element: Element) {
  return ignored.has(element.tagName) || element.attrs.some(({ name, value }) =>
    name === "hidden" || (name === "aria-hidden" && value.toLowerCase() === "true")
    || (name === "style" && /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\b/i.test(value)));
}

function* visibleNodes(root: Node): Generator<Node> {
  const pending = [root];
  while (pending.length) {
    const node = pending.pop()!;
    if (isElementNode(node) && hidden(node)) continue;
    yield node;
    if ("childNodes" in node) {
      for (let index = node.childNodes.length - 1; index >= 0; index--) pending.push(node.childNodes[index]);
    }
  }
}

function text(node: Node) {
  const pieces: string[] = [];
  for (const child of visibleNodes(node)) {
    if (isTextNode(child)) pieces.push(child.value);
    if (isElementNode(child) && child.tagName === "br") pieces.push(" ");
  }
  return pieces.join("").replace(/\s+/g, " ").trim();
}

function visibleChildren(node: Element) {
  return node.childNodes.filter(isElementNode).filter(child => !hidden(child));
}

export function transactionTable(html: string, intro: string, fieldNames: ReadonlySet<string>) {
  const document = parse(html, { scriptingEnabled: false, sourceCodeLocationInfo: true });
  if (!text(document).includes(intro)) return null;

  // The outer layout has malformed nesting. HTML parsing can move the
  // transaction table outside its wrapper, so match the adjacent source tags.
  const tableStarts = new Set<number>();
  for (const node of visibleNodes(document)) {
    if (!isElementNode(node) || node.tagName !== "div"
      || !node.attrs.some(({ name, value }) => name === "class" && value.split(/\s+/).includes("table-box"))) continue;
    let offset = node.sourceCodeLocation?.startTag?.endOffset;
    if (offset === undefined) continue;
    while (/^[\t\n\r\f ]$/.test(html[offset] ?? "")) offset++;
    tableStarts.add(offset);
  }
  let result: Map<string, string> | null = null;
  for (const node of visibleNodes(document)) {
    if (!isElementNode(node) || node.tagName !== "table") continue;
    const wrapped = tableStarts.has(node.sourceCodeLocation?.startTag?.startOffset ?? -1);
    const fields = new Map<string, string>();
    let ambiguous = false;
    const rows = visibleChildren(node).flatMap(child => tableSections.has(child.tagName) ? visibleChildren(child) : [child]);
    for (const row of rows) {
      if (row.tagName !== "tr") continue;
      const cells = visibleChildren(row);
      if (![2, 3].includes(cells.length) || cells.some(cell => cell.tagName !== "td")) continue;
      const label = text(cells[0]);
      const key = label.replace(/\s*:\s*$/, "");
      if (!fieldNames.has(key)) continue;
      const value = text(cells.at(-1)!);
      const separator = cells.length === 3 ? text(cells[1]) === ":" : label.endsWith(":") || value.startsWith(":");
      if (!separator || fields.has(key)) ambiguous = true;
      fields.set(key, cells.length === 2 ? value.replace(/^:\s*/, "") : value);
    }
    // The older virtual-account receipt relies on its wrapper. Transfer,
    // inter-bank (BI-FAST), and QRIS receipts can also be identified by their direct rows.
    if (!wrapped && !fields.has("Transfer Amount") && !fields.has("Transaction Type")
      && !(fields.has("Transfer Type") && fields.has("Amount"))) continue;
    if (!fields.has("Status") || !fields.has("Transaction Date") || !fields.has("Reference No.")) continue;
    if (ambiguous || result) return null;
    result = fields;
  }
  return result;
}
