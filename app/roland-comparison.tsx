"use client";

import { useId, useState } from "react";
import type { ProjectLocale } from "./projects";
import {
  compactSpecificationOrder,
  desktopSpecificationOrder,
  rolandComparisonModels,
  rolandPreviousPrices,
  rolandSpecifications,
} from "./roland-comparison-data";
import { UiArrow } from "./ui-arrow";

const visibleSpecifications = 6;
const copy = {
  ua: {
    title: "Порівняння характеристик",
    kicker: "Усі відмінності в одному місці",
    models: "4 моделі",
    specification: "Характеристика",
    picker: "Оберіть дві моделі",
    first: "Перша модель",
    second: "Друга модель",
    about: "Про модель",
    expand: "Показати всі характеристики",
    collapse: "Згорнути таблицю",
    count: (shown: number, total: number) => `${shown} із ${total} характеристик`,
    previousPrice: "Попередня ціна",
  },
  en: {
    title: "Compare specifications",
    kicker: "All differences in one place",
    models: "4 models",
    specification: "Specification",
    picker: "Choose two models",
    first: "First model",
    second: "Second model",
    about: "Model details",
    expand: "Show all specifications",
    collapse: "Collapse comparison",
    count: (shown: number, total: number) => `${shown} of ${total} specifications`,
    previousPrice: "Previous price",
  },
} as const;

function ComparisonTable({
  locale,
  compact = false,
  columns,
  expanded,
  extraRowsId,
  titleId,
}: {
  locale: ProjectLocale;
  compact?: boolean;
  columns: readonly number[];
  expanded: boolean;
  extraRowsId: string;
  titleId: string;
}) {
  const text = copy[locale];
  const rowOrder = compact ? compactSpecificationOrder : desktopSpecificationOrder;

  function renderRows(keys: typeof rowOrder[number][]) {
    return keys.map((key) => {
      const { label, values } = rolandSpecifications[key];
      return (
        <tr key={key} role={compact ? "row" : undefined}>
          <th scope="row" role={compact ? "rowheader" : undefined}>{label[locale]}</th>
          {columns.map((index) => {
            const value = values[index];
            const current = typeof value === "string" ? value : value[locale];
            const previous = rolandPreviousPrices[index];
            return (
              <td key={rolandComparisonModels[index].id} role={compact ? "cell" : undefined}>
                {key === "price" ? (
                  <span className="roland-comparison-price">
                    <strong>{current}</strong>
                    {previous && <del><span className="sr-only">{text.previousPrice} </span>{previous}</del>}
                  </span>
                ) : current}
              </td>
            );
          })}
        </tr>
      );
    });
  }

  return (
    <table aria-labelledby={titleId} role={compact ? "table" : undefined}>
      <thead role={compact ? "rowgroup" : undefined}>
        <tr role={compact ? "row" : undefined}>
          <th scope="col" className={compact ? "sr-only" : undefined} role={compact ? "columnheader" : undefined}>
            {text.specification}
          </th>
          {columns.map((index) => {
            const model = rolandComparisonModels[index];
            return (
              <th key={model.id} scope="col" role={compact ? "columnheader" : undefined} aria-label={compact ? model.name : undefined}>
                <a
                  href={`https://roland.dental/${model.id}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={compact ? `${text.about} ${model.name}` : undefined}
                >
                  {compact ? text.about : model.name}
                  <UiArrow />
                </a>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody role={compact ? "rowgroup" : undefined}>
        {renderRows(rowOrder.slice(0, visibleSpecifications))}
      </tbody>
      <tbody id={extraRowsId} hidden={!expanded} role={compact ? "rowgroup" : undefined}>
        {renderRows(rowOrder.slice(visibleSpecifications))}
      </tbody>
    </table>
  );
}

const allColumns = rolandComparisonModels.map((_, index) => index);

export function RolandComparison({ locale }: { locale: ProjectLocale }) {
  const text = copy[locale];
  const id = useId();
  const titleId = `${id}-title`;
  const desktopRowsId = `${id}-desktop-extra`;
  const compactRowsId = `${id}-compact-extra`;
  const [expanded, setExpanded] = useState(false);
  const [models, setModels] = useState<[number, number]>([0, allColumns.length - 1]);
  const total = desktopSpecificationOrder.length;

  function chooseModel(slot: 0 | 1, model: number) {
    setModels(([first, second]) => {
      if (model === (slot === 0 ? second : first)) return [second, first];
      return slot === 0 ? [model, second] : [first, model];
    });
  }

  return (
    <div className="roland-comparison">
      <div className="roland-comparison-panel">
        <header className="roland-comparison-head">
          <div>
            <p>{text.kicker}</p>
            <h2 id={titleId}>{text.title}</h2>
          </div>
          <span className="roland-comparison-count">{text.models}</span>
        </header>

        <div className="roland-comparison-wide">
          <ComparisonTable
            locale={locale}
            columns={allColumns}
            expanded={expanded}
            extraRowsId={desktopRowsId}
            titleId={titleId}
          />
        </div>

        <div className="roland-comparison-compact">
          <fieldset>
            <legend>{text.picker}</legend>
            <div className="roland-comparison-selects">
              {([0, 1] as const).map((slot) => (
                <label key={slot}>
                  <span>{slot === 0 ? text.first : text.second}</span>
                  <select value={models[slot]} onChange={(event) => chooseModel(slot, Number(event.currentTarget.value))}>
                    {rolandComparisonModels.map(({ id: modelId, name }, index) => (
                      <option key={modelId} value={index}>{name}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </fieldset>
          <ComparisonTable
            compact
            locale={locale}
            columns={models}
            expanded={expanded}
            extraRowsId={compactRowsId}
            titleId={titleId}
          />
        </div>

        <div className="roland-comparison-footer">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={`${desktopRowsId} ${compactRowsId}`}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? text.collapse : text.expand}
            <UiArrow direction={expanded ? "up" : "down"} />
          </button>
          <span role="status">{text.count(expanded ? total : visibleSpecifications, total)}</span>
        </div>
      </div>
    </div>
  );
}
