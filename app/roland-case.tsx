import Image from "next/image";
import type { ReactNode } from "react";
import type { ProjectLocale } from "./projects";

export const rolandHeroAlt = {
  ua: "Головний екран сайту Roland із фрезером DGSHAPE DWX-52Di Plus",
  en: "Roland opening screen featuring the DGSHAPE DWX-52Di Plus milling machine",
} as const;

const models = [
  { name: "DWX-52Di Plus", milling: "dry" },
  { name: "DWX-43W", milling: "wet" },
  { name: "DWX-53D", milling: "dry" },
  { name: "DWX-53DC", milling: "dry" },
] as const;

const content = {
  ua: {
    context: {
      label: "КОНТЕКСТ І ЗАВДАННЯ",
      title: "Допомогти обрати фрезер під робочі задачі.",
      body: "Yamamoto Dental Group представляє японські фрезери DGSHAPE для зуботехнічних лабораторій і стоматологічних клінік. Сайт має допомогти відвідувачу зіставити моделі з власними матеріалами, типами реставрацій та обсягом роботи.",
    },
    catalogue: {
      label: "КАТАЛОГ І ВИБІР",
      title: "Від лінійки до конкретної моделі.",
      body: "Картки розрізняють сухе й вологе фрезерування та ведуть на сторінки моделей. Таблиця порівняння допомагає зіставити характеристики. У формі можна вказати конкретний фрезер або попросити допомогти з вибором.",
      alt: "Каталог Roland із картками DWX-52Di Plus і DWX-43W",
      caption: "Картки моделей у десктопному каталозі",
      dry: "Сухе фрезерування",
      wet: "Вологе фрезерування",
    },
    direction: {
      label: "АРТДИРЕКШН І ВЗАЄМОДІЯ",
      title: "Обладнання у фокусі.",
      body: "Темно-синє тло підкреслює корпус фрезера та підсвічену робочу камеру. Лаймовий колір виділяє основні дії й активну модель. На головному екрані відвідувач може гортати чотири моделі, вибрати потрібну за номером або зупинити автоматичне перемикання.",
    },
    mobile: {
      label: "МОБІЛЬНА ВЕРСІЯ",
      title: "Огляд моделі на телефоні.",
      body: "На вузькому екрані назва моделі, ключові характеристики та кнопка запиту розміщені в одній колонці. Галерея, матеріали й технічні дані доступні нижче на тій самій сторінці.",
      alt: "Мобільна сторінка DWX-52Di Plus з описом, кнопкою запиту та фото фрезера",
      caption: "Сторінка DWX-52Di Plus на мобільному",
    },
    result: {
      label: "РЕЗУЛЬТАТ",
      title: "Переглянути. Порівняти. Звернутися.",
      body: "Головна знайомить із лінійкою, сторінки моделей дають технічні деталі, а форма консультації дозволяє передати запит щодо обраного обладнання.",
    },
  },
  en: {
    context: {
      label: "CONTEXT AND CHALLENGE",
      title: "Help visitors choose a mill for their work.",
      body: "Yamamoto Dental Group presents Japanese DGSHAPE milling machines for dental labs and clinics. The website helps visitors assess each model against the materials, restoration types and production volumes they work with.",
    },
    catalogue: {
      label: "CATALOGUE AND SELECTION",
      title: "From the range to a specific model.",
      body: "Catalogue cards distinguish dry and wet milling and lead to individual model pages. A comparison table helps visitors weigh up the specifications. The enquiry form lets them select a machine or ask for help choosing one.",
      alt: "Roland catalogue with cards for DWX-52Di Plus and DWX-43W",
      caption: "Model cards in the desktop catalogue",
      dry: "Dry milling",
      wet: "Wet milling",
    },
    direction: {
      label: "ART DIRECTION AND INTERACTION",
      title: "The machine takes focus.",
      body: "The navy background sets off the machine housing and its illuminated chamber. Lime marks the primary actions and the active model. On the opening screen, visitors can browse four models, select one by number or pause the rotation.",
    },
    mobile: {
      label: "MOBILE EXPERIENCE",
      title: "Explore a model on a phone.",
      body: "On a narrow screen, the model name, key specifications and enquiry button sit in one column. The gallery, materials and technical details follow on the same page.",
      alt: "DWX-52Di Plus mobile page with a description, enquiry button and machine image",
      caption: "DWX-52Di Plus product page on mobile",
    },
    result: {
      label: "RESULT",
      title: "Explore. Compare. Enquire.",
      body: "The homepage introduces the range, model pages provide the technical detail and the consultation form lets visitors enquire about the equipment they have selected.",
    },
  },
} as const;

function RolandChapter({ index, label, children }: { index: number; label: string; children: ReactNode }) {
  return (
    <article data-scroll-region={`case-section-${index}`}>
      <span>{String(index + 1).padStart(2, "0")} / {label}</span>
      <div className="case-content">{children}</div>
    </article>
  );
}

export function RolandCaseDetails({ locale }: { locale: ProjectLocale }) {
  const { context, catalogue, direction, mobile, result } = content[locale];
  return (
    <section className="case-sections roland-case-details">
      <RolandChapter index={0} label={context.label}>
        <h2 className="roland-chapter-title">{context.title}</h2>
        <p className="case-text-body roland-chapter-copy">{context.body}</p>
      </RolandChapter>

      <RolandChapter index={1} label={catalogue.label}>
        <h2 className="roland-chapter-title">{catalogue.title}</h2>
        <p className="case-text-body roland-chapter-copy">{catalogue.body}</p>
        <figure className="roland-screen roland-catalogue">
          <Image src="/case/roland/catalogue.jpg" alt={catalogue.alt} width={1320} height={830} sizes="(max-width: 760px) 92vw, 70vw" unoptimized />
          <figcaption>{catalogue.caption}</figcaption>
        </figure>
        <ul className="roland-model-list">
          {models.map(({ name, milling }) => (
            <li key={name}><strong>{name}</strong><span>{catalogue[milling]}</span></li>
          ))}
        </ul>
      </RolandChapter>

      <RolandChapter index={2} label={direction.label}>
        <div className="roland-direction">
          <h2 className="roland-chapter-title">{direction.title}</h2>
          <p className="case-text-body roland-chapter-copy">{direction.body}</p>
        </div>
      </RolandChapter>

      <RolandChapter index={3} label={mobile.label}>
        <div className="roland-mobile">
          <div>
            <h2 className="roland-chapter-title">{mobile.title}</h2>
            <p className="case-text-body roland-chapter-copy">{mobile.body}</p>
          </div>
          <figure className="roland-screen roland-mobile-screen">
            <Image src="/case/roland/product-mobile.jpg" alt={mobile.alt} width={375} height={1010} sizes="(max-width: 760px) 76vw, 340px" unoptimized />
            <figcaption>{mobile.caption}</figcaption>
          </figure>
        </div>
      </RolandChapter>

      <RolandChapter index={4} label={result.label}>
        <h2 className="roland-chapter-title">{result.title}</h2>
        <p className="case-text-body roland-chapter-copy">{result.body}</p>
      </RolandChapter>
    </section>
  );
}
