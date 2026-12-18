import type { ComponentType } from "react";
import type { SiteLocale } from "../site-chrome";
import { names, type ExperimentId } from "./experiments";
import { Type, Grid, Reveal, Liquid, Story, Depth, type SceneProps } from "./scenes";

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
  "liquid-distortion": {
    category: { ua: "Заломлення світла", en: "Refraction" },
    hint: { ua: "Проведіть по металу або торкніться його, щоб пустити хвилю.", en: "Glide across the metal or tap to send out a ripple." },
    description: {
      ua: "Світло ковзає по поверхні, наче по рідкому металу. На сторінці ювелірної колекції такий ефект підкреслить блиск і фактуру прикрас.",
      en: "Light ripples across the surface like liquid metal. On a jewellery collection page, the same interaction can bring out the finish of each piece.",
    },
    control: { kind: "range", initial: 68, label: { ua: "Сила хвилі", en: "Wave strength" } },
    Scene: Liquid, animated: true,
  },
  "scroll-story": {
    category: { ua: "Сюжет у русі", en: "Scroll sequence" },
    hint: { ua: "Прокручуйте або ведіть убік, щоб розібрати об’єктив і зібрати його знову.", en: "Scroll or drag sideways to take the lens apart and put it back together." },
    description: {
      ua: "Крок за кроком відкриваються лінза, кільце й діафрагма. Так виробник може показати будову пристрою на сторінці продукту.",
      en: "Each step reveals another part of the lens, from the front element to the aperture. A manufacturer can use the same sequence to show how a device fits together.",
    },
    control: { kind: "range", initial: 0, label: { ua: "Розбирання", en: "Exploded view" } },
    Scene: Story, animated: false,
  },
  "depth-motion": {
    category: { ua: "Паралакс", en: "Parallax" },
    hint: { ua: "Рухайте курсором або ведіть пальцем убік, щоб змінити ракурс.", en: "Move the pointer or drag sideways to change your viewpoint." },
    description: {
      ua: "Кабіна канатної дороги зміщується швидше за далекі вершини. На сайті готелю чи курорту так можна показати краєвид із тераси.",
      en: "The cable car moves faster than the distant peaks. A hotel or mountain resort could use this effect to let guests explore the view from a terrace.",
    },
    control: { kind: "range", initial: 72, label: { ua: "Глибина", en: "Depth" } },
    Scene: Depth, animated: true,
  },
};

export const ids = Object.keys(names) as ExperimentId[];

export const copy = {
  ua: {
    lead: "Експерименти з типографікою, рухом і взаємодією у вебдизайні.",
    guide: {
      title: "Як це працює",
      accent: "на сайті?",
      idea: "У HOVER LAB⁺ ви можете спробувати шість ефектів і вибрати ті, що пасують вашому бренду. Власна анімація вирізняє сайт серед інших і допомагає показати те, що складно пояснити словами.",
      examples: "Наприклад, на сайті фестивалю літери в назві оживають від дотику. У магазині фототехніки покупець гортає сторінку й бачить, з чого складається об’єктив. Готелі й гірські курорти можуть показати гостям панораму з тераси ще до бронювання. Завдяки паралаксу кабіна канатної дороги рухається швидше за далекі вершини, і краєвид здається об’ємним.",
      performance: "Щоб сайт працював швидко, ми підлаштовуємо анімацію під пристрій і зупиняємо її за межами екрана. Перевіряємо, чи зручно відвідувачам читати, вибирати товар і робити замовлення.",
      tryIt: "Додайте до проєкту ефекти, які вам сподобалися. Разом обговоримо, де їх використати.",
    },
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
    guide: {
      title: "How it works",
      accent: "on your site",
      idea: "HOVER LAB⁺ lets you try six effects and see which ones suit your brand. Custom animation can make your site stand out and show visitors what’s hard to explain in words.",
      examples: "For example, tap a festival’s name on its website and the letters come to life. Scroll through a camera shop’s product page and you can see how a lens fits together. Hotels and mountain resorts can show guests the view from the terrace before they book. With parallax, a cable car moves faster than the distant peaks, giving the scene a sense of depth.",
      performance: "To keep your site fast, we adapt animations to each device and pause them when they’re off screen. We check that visitors can still read, choose a product and place an order with ease.",
      tryIt: "Add your favourite effects to your project. We’ll discuss where they’d work best on your site.",
    },
    drag: "Drag to rotate", touch: "Tap or drag to rotate",
    pause: "Pause motion", resume: "Play motion",
    title: "Experiments", grid: "Grid", list: "List", open: "Open",
    prev: "Previous experiment", next: "Next experiment", close: "Close",
    contact: "I’d like this effect",
    add: "Add to project", added: "Added", remove: "Remove", selected: "Selected",
    discuss: "Discuss my project", enquiry: "Go to enquiry", closeSelection: "Close selection",
  },
};
