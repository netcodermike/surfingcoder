import { mountNotebook } from './notebook.mjs';
const words = new Intl.Segmenter("en", { granularity: "word" });

function wordCount(text) {
  let count = 0;
  for (const item of words.segment(text)) if (item.isWordLike) count++;
  return count;
}

function previewDraft({ title, body, caption }) {
  const paragraphs = body.split(/\r\n?|\n/).join("\n").split(/\n[^\S\n]*\n/)
    .map(text => text.trim()).filter(Boolean);
  const headline = title.trim(), note = caption.trim();
  const counts = { headline: wordCount(headline), body: wordCount(paragraphs.join(" ")), caption: wordCount(note) };
  return {
    title: headline, paragraphs, caption: note, counts,
    count: counts.headline + counts.body + counts.caption,
    plainText: [headline, ...paragraphs, note].filter(Boolean).join("\n\n"),
  };
}

const validBudget = value => Number.isInteger(value) && value >= 20 && value <= 500;
const validPace = value => Number.isInteger(value) && value >= 1 && value <= 600;

export function draftPanel(draft, target, pace = 150) {
  if (!validBudget(target)) throw Error("Enter a word budget from 20 to 500.");
  if (!validPace(pace)) throw Error("Enter a reading pace from 1 to 600 words per minute.");
  const result = previewDraft(draft);
  return { ...result, remaining: target - result.count, readingSeconds: Math.ceil(result.count * 60 / pace) };
}

if (typeof document !== "undefined") {
  const form = document.querySelector("#panel-form");
  const panel = document.querySelector("#draft-panel");
  const caption = document.querySelector("#preview-caption");
  const reading = document.querySelector("#reading");
  const manuscript = document.querySelector("#preview-body");
  const progress = document.querySelector("#budget-progress");
  const breakdown = document.querySelector("#word-breakdown");
  function update() {
    const { headline, body, note, budget, pace, layout } = form.elements;
    panel.dataset.layout = layout.value;
    const draft = previewDraft({ title: headline.value, body: body.value, caption: note.value });
    document.querySelector("#preview-title").textContent = draft.title;
    manuscript.replaceChildren(...draft.paragraphs.map(text => {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      return paragraph;
    }));
    caption.textContent = draft.caption;
    caption.hidden = !draft.caption;

    const target = budget.valueAsNumber, speed = pace.valueAsNumber;
    const remaining = target - draft.count;
    const budgetStatus = !validBudget(target) ? "Enter a word budget from 20 to 500"
      : Math.abs(remaining) + (remaining < 0 ? " over budget" : " remaining");
    const readingStatus = !validPace(speed) ? "Enter 1–600 words/min"
      : "~" + Math.ceil(draft.count * 60 / speed) + " sec at " + speed + " words/min";
    reading.textContent = draft.count + " words · " + budgetStatus + " · " + readingStatus;
    breakdown.textContent = "Headline " + draft.counts.headline + " · Panel text " + draft.counts.body + " · Caption " + draft.counts.caption;
    progress.hidden = !validBudget(target);
    if (!progress.hidden) {
      progress.max = target;
      progress.value = Math.min(draft.count,target);
      progress.dataset.over = String(remaining < 0);
    }
  }
  form.addEventListener("submit", event => event.preventDefault());
  form.addEventListener("input", update);
  update();
}

if (typeof document !== 'undefined') {
  mountNotebook("Draft comparisons", "Keep named versions of your text alongside reading time and section counts.", "interpretive-panel-draft", () => {
    const fields = {};
    const labels = {
      "Headline": "headline",
      "Body": "body-copy",
      "Caption": "annotation",
      "Budget": "budget",
      "Pace": "pace",
      "Layout": "layout",
      "Reading": "reading",
      "Sections": "word-breakdown"
    };
    for (const [name,id] of Object.entries(labels)) {
      const node = document.getElementById(id);
      if (!node) continue;
      if (node.matches('input,textarea') && !node.disabled && (!node.validity.valid || (node.type === 'number' && !node.value))) return null;
      fields[name] = node.tagName === 'SELECT' ? node.selectedOptions[0]?.textContent ?? '—'
        : (node.value ?? node.innerText).trim();
    }
    const statsPanel = document.querySelector('#stats,#metrics');
    if (statsPanel) {
      for (const term of statsPanel.querySelectorAll('dt')) {
        fields[term.textContent.trim()] = term.nextElementSibling.textContent.trim();
      }
      if (!statsPanel.querySelector('dt')) return null;
    }
    const draft = previewDraft({title:fields.Headline,body:fields.Body,caption:fields.Caption});
    fields['Word count'] = draft.count;
    fields['Words remaining'] = Number(fields.Budget)-draft.count;
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
