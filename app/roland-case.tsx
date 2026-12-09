import Image from "next/image";
import type { ReactNode } from "react";
import type { ProjectLocale } from "./projects";
import { RolandComparison } from "./roland-comparison";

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
    devices: {
      label: "ТЕЛЕФОН І ПЛАНШЕТ",
      title: "Каталог і консультація на різних екранах.",
      body: "На телефоні вступ, кнопки переходу до каталогу й консультації та карусель фрезерів ідуть в одній колонці. На планшеті контакти й форма заявки розміщені поруч, тож можна вибрати модель і залишити номер для консультації або одразу зателефонувати.",
      phoneAlt: "Головна сторінка Roland на телефоні з кнопками каталогу й консультації та фрезером DWX-52Di Plus",
      phoneCaption: "Телефон / головна сторінка й карусель",
      tabletAlt: "Секція консультації Roland на планшеті з контактами ліворуч і формою заявки праворуч",
      tabletCaption: "Планшет / контакти й форма заявки",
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
    devices: {
      label: "PHONE AND TABLET",
      title: "A catalogue and enquiry flow for different screens.",
      body: "On phones, the introduction, links to the catalogue and consultation, and the machine carousel follow in a single column. On tablets, the contact details sit alongside the enquiry form, so visitors can choose a model and request a callback or call directly.",
      phoneAlt: "Roland homepage on a phone with catalogue and consultation links and the DWX-52Di Plus milling machine",
      phoneCaption: "Phone / homepage and carousel",
      tabletAlt: "Roland consultation section on a tablet with contact details on the left and an enquiry form on the right",
      tabletCaption: "Tablet / contact details and enquiry form",
    },
    result: {
      label: "RESULT",
      title: "Explore. Compare. Enquire.",
      body: "The homepage introduces the range, model pages provide the technical detail and the consultation form lets visitors enquire about the equipment they have selected.",
    },
  },
} as const;

function RolandChapter({ index, label, id, children }: { index: number; label: string; id?: string; children: ReactNode }) {
  return (
    <article id={id} data-scroll-region={`case-section-${index}`}>
      <span>{String(index + 1).padStart(2, "0")} / {label}</span>
      <div className="case-content">{children}</div>
    </article>
  );
}

export function RolandCaseDetails({ locale }: { locale: ProjectLocale }) {
  const { context, catalogue, direction, devices, result } = content[locale];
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
          <Image src="/case/roland/catalogue-cards.webp" alt={catalogue.alt} width={2041} height={1170} unoptimized />
          <figcaption>{catalogue.caption}</figcaption>
        </figure>
        <ul className="roland-model-list">
          {models.map(({ name, milling }) => (
            <li key={name}><strong>{name}</strong><span>{catalogue[milling]}</span></li>
          ))}
        </ul>
      </RolandChapter>

      <RolandChapter index={2} label={locale === "ua" ? "ПОРІВНЯННЯ МОДЕЛЕЙ" : "MODEL COMPARISON"} id="roland-comparison">
        <RolandComparison locale={locale} />
      </RolandChapter>

      <RolandChapter index={3} label={direction.label}>
        <div className="roland-direction">
          <h2 className="roland-chapter-title">{direction.title}</h2>
          <p className="case-text-body roland-chapter-copy">{direction.body}</p>
        </div>
      </RolandChapter>

      <RolandChapter index={4} label={devices.label}>
        <h2 className="roland-chapter-title">{devices.title}</h2>
        <p className="case-text-body roland-chapter-copy">{devices.body}</p>
        <div className="roland-device-screens">
          <figure className="roland-screen roland-phone-screen">
            <Image src="/case/roland/home-phone-dwx52di.webp" alt={devices.phoneAlt} width={723} height={1387} unoptimized />
            <figcaption>{devices.phoneCaption}</figcaption>
          </figure>
          <figure className="roland-screen">
            <Image src="/case/roland/contact-tablet.webp" alt={devices.tabletAlt} width={1391} height={1358} unoptimized />
            <figcaption>{devices.tabletCaption}</figcaption>
          </figure>
        </div>
      </RolandChapter>

      <RolandChapter index={5} label={result.label}>
        <h2 className="roland-chapter-title">{result.title}</h2>
        <p className="case-text-body roland-chapter-copy">{result.body}</p>
      </RolandChapter>
    </section>
  );
}
