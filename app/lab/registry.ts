import type { ComponentType } from "react";
import type { SiteLocale } from "../site-chrome";
import { names, type ExperimentId } from "./experiments";
import { Type, Grid, Reveal, type SceneProps } from "./scenes";

type Copy = Record<SiteLocale, string>;
type Experiment = {
  category: Copy;
  hint: Copy;
  description: Copy;
  control: { label: Copy } & ({ kind: "text"; initial: string } | { kind: "range"; initial: number });
  Scene: ComponentType<SceneProps>;
  animated: boolean;
};

export const registry: Record<ExperimentId, Experiment> = {
  "kinetic-type": {
    category: { ua: "Типографіка", en: "Typography" },
    hint: { ua: "Введіть слово й проведіть по літерах.", en: "Type a word and move across the letters." },
    description: {
      ua: "Назва бренду реагує на рух. Уявіть цей ефект на першому екрані музичного фестивалю, у портфоліо або на сторінці запуску колекції.",
      en: "Let a brand name respond to movement. Try it on the opening screen of a festival site, a creative portfolio or a collection launch.",
    },
    control: { kind: "text", initial: "HOVER", label: { ua: "Ваш текст", en: "Your text" } },
    Scene: Type, animated: true,
  },
  "gravity-grid": {
    category: { ua: "Фізика руху", en: "Motion physics" },
    hint: { ua: "Потягніть за точку, щоб викривити сітку.", en: "Drag the point to bend the grid." },
    description: {
      ua: "Одна точка змінює форму всього поля. Так можна показати, як станція впливає на електромережу або як матеріал реагує на навантаження.",
      en: "One point reshapes the whole field. Use it to illustrate how a power station affects the grid or how a material responds to pressure.",
    },
    control: { kind: "range", initial: 72, label: { ua: "Сила", en: "Strength" } },
    Scene: Grid, animated: true,
  },
  "product-reveal": {
    category: { ua: "Презентація продукту", en: "Product presentation" },
    hint: { ua: "Рухайте розділювач між кресленням і моделлю.", en: "Slide between the drawing and the model." },
    description: {
      ua: "Як креслення перетворюється на готовий виріб? На прикладі концепту аудіоконтролера HOVER показуємо, як виробник може розкрити деталі конструкції.",
      en: "Two views of a concept audio controller by HOVER. A manufacturer can pair a drawing with a finished product to show where each component fits.",
    },
    control: { kind: "range", initial: 52, label: { ua: "Межа", en: "Split" } },
    Scene: Reveal, animated: false,
  },
};

export const ids = Object.keys(names) as ExperimentId[];

export const copy = {
  ua: {
    lead: "Експерименти з типографікою, рухом і взаємодією у вебдизайні.",
    drag: "Потягніть, щоб обертати", touch: "Торкніться або потягніть",
    pause: "Призупинити рух", resume: "Увімкнути рух",
    title: "Експерименти", grid: "Сітка", list: "Список", open: "Відкрити",
    prev: "Попередній експеримент", next: "Наступний експеримент", close: "Закрити",
    contact: "Хочу таку взаємодію",
    add: "Додати до проєкту", added: "Додано", remove: "Прибрати", selected: "Обрано",
    discuss: "Обговорити проєкт", enquiry: "До заявки", closeSelection: "Закрити добірку",
  },
  en: {
    lead: "Experiments in typography, motion and interaction on the web.",
    drag: "Drag to rotate", touch: "Tap or drag to rotate",
    pause: "Pause motion", resume: "Play motion",
    title: "Experiments", grid: "Grid", list: "List", open: "Open",
    prev: "Previous experiment", next: "Next experiment", close: "Close",
    contact: "I’d like this effect",
    add: "Add to project", added: "Added", remove: "Remove", selected: "Selected",
    discuss: "Discuss my project", enquiry: "Go to enquiry", closeSelection: "Close selection",
  },
};
