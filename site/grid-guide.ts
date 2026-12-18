import {element, type Site} from "./ui.js";

export function gridGuide(host: HTMLElement): HTMLParagraphElement {
  const guide = element("p", "grid-guide");
  guide.hidden = true;
  host.after(guide);
  return guide;
}

export function describeGuide(ui: Site, guide: HTMLElement, detail: string): void {
  const label = element("span", "grid-guide__label");
  label.textContent = ui.t(["Guide", "설명", "说明", "ガイド"]);
  guide.replaceChildren(label, " ",
    ...detail.split(/[\[［]([^\]］]+)[\]］]/u).map((part, index) => {
      if (index % 2 === 0) return part;
      const strong = element("strong");
      strong.textContent = part;
      return strong;
    }));
}

export function positionGuide(guide: HTMLElement, host: HTMLElement, target?: HTMLElement | null): void {
  if (guide.hidden) return;
  const area = host.getBoundingClientRect();
  const inset = 8;
  const maxX = Math.max(inset, area.width - guide.offsetWidth - inset);
  const maxY = Math.max(inset, area.height - guide.offsetHeight - inset);
  let x = (area.width - guide.offsetWidth) / 2;
  let y = maxY;
  if (target) {
    const rect = target.getBoundingClientRect();
    const pointer = target.classList.contains("home-preview__pointer");
    const left = pointer ? target.offsetLeft : rect.left - area.left;
    const top = pointer ? target.offsetTop : rect.top - area.top;
    const right = left + rect.width + inset;
    const above = top - guide.offsetHeight - inset;
    const below = top + rect.height + inset;
    y = top + (rect.height - guide.offsetHeight) / 2;
    if (rect.width < area.width / 2 && right <= maxX) x = right;
    else if (rect.width < area.width / 2 && left - guide.offsetWidth - inset >= inset) x = left - guide.offsetWidth - inset;
    else y = below <= maxY ? below : above;
  }
  guide.style.left = `${host.offsetLeft + Math.min(maxX, Math.max(inset, x))}px`;
  guide.style.top = `${host.offsetTop + Math.min(maxY, Math.max(inset, y))}px`;
}
