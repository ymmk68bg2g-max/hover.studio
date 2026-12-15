import { getService } from "../services";
import {
  fields, options, recommend,
  type CompleteAnswers, type Feature, type Field, type Goal, type Industry,
  type Locale, type Recommendation, type Task,
} from "./model";

type Text = Record<Locale, string>;
const text = (ua: string, en: string): Text => ({ ua, en });

const questions = {
  task: {
    label: text("Задача", "Project"),
    title: text("Що ви плануєте?", "What are you planning?"),
    hint: text("", ""),
    options: {
      new: text("Створити новий сайт", "Build a new website"),
      redesign: text("Оновити наявний сайт", "Redesign an existing website"),
      product: text("Запустити окремий продукт або послугу", "Launch a product or service"),
      unsure: text("Ще не визначилися", "I’m still exploring"),
    },
  },
  industry: {
    label: text("Сфера", "Industry"),
    title: text("У якій сфері ви працюєте?", "What industry are you in?"),
    hint: text("", ""),
    options: {
      energy: text("Енергетика та інженерія", "Energy & engineering"),
      health: text("Медицина та стоматологія", "Healthcare & dentistry"),
      equipment: text("Виробництво та обладнання", "Manufacturing & equipment"),
      services: text("Професійні послуги", "Professional services"),
      hospitality: text("Ресторани, бари та готелі", "Restaurants, bars & hotels"),
      education: text("Освіта та навчання", "Education & training"),
      creative: text("Особистий бренд і творчість", "Personal brand & creative work"),
      other: text("Інша сфера", "Other"),
    },
  },
  goal: {
    label: text("Головна мета", "Main goal"),
    title: text("Яке головне завдання сайту?", "What’s the main goal of your website?"),
    hint: text("Оберіть одну головну мету.", "Choose your main priority."),
    options: {
      offer: text("Отримувати заявки на одну пропозицію", "Get enquiries for one offer"),
      company: text("Представити компанію та її послуги", "Introduce the company and its services"),
      portfolio: text("Показати роботи та залучити клієнтів", "Showcase work and attract clients"),
      complex: text("Об’єднати кілька напрямів для різних аудиторій", "Connect several business areas for different audiences"),
      story: text("Розповісти історію бренду через інтерактивну презентацію", "Tell a brand story through an interactive experience"),
      unsure: text("Потрібна порада", "I’d like some guidance"),
    },
  },
  features: {
    label: text("Можливості", "Features"),
    title: text("Які можливості вам потрібні?", "Which features do you need?"),
    hint: text("Можна обрати кілька варіантів.", "Choose all that apply."),
    options: {
      languages: text("Кілька мов", "Multiple languages"),
      cms: text("Самостійне редагування контенту (CMS)", "Edit content yourself (CMS)"),
      crm: text("Передача заявок у CRM", "Send enquiries to a CRM"),
      bot: text("Telegram-бот", "Telegram bot"),
      motion: text("Індивідуальна анімація", "Custom animation"),
      visuals: text("Створення зображень або відео", "Image or video production"),
      advice: text("Потрібна консультація", "I need advice"),
      none: text("Поки без додаткових функцій", "No extra features for now"),
    },
  },
} satisfies {
  [K in Field]: { label: Text; title: Text; hint: Text; options: Record<typeof options[K][number], Text> };
};

export function getQuestions(locale: Locale) {
  return fields.map(field => {
    const q = questions[field];
    const labels: Record<string, Text> = q.options;
    return {
      field, label: q.label[locale], title: q.title[locale], hint: q.hint[locale],
      options: options[field].map(id => ({ id, label: labels[id][locale] })),
    };
  });
}

export function getRedesignHint(locale: Locale) {
  return text(
    "Посилання на сайт можна додати до повідомлення наприкінці.",
    "You can add your current website link to the message at the end.",
  )[locale];
}

const structureLabels = {
  ua: {
    energy: ["Рішення", "Проєкти", "Консультація"],
    health: ["Послуги", "Лікарі", "Запис"],
    equipment: ["Обладнання", "Моделі", "Запит"],
    services: ["Послуги", "Команда", "Звернення"],
    hospitality: ["Меню", "Простір", "Бронювання"],
    education: ["Курси", "Викладачі", "Запис"],
    creative: ["Роботи", "Автор", "Контакт"],
    other: ["Пропозиція", "Про нас", "Контакт"],
  },
  en: {
    energy: ["Solutions", "Projects", "Consultation"],
    health: ["Services", "Clinicians", "Appointment"],
    equipment: ["Equipment", "Models", "Enquiry"],
    services: ["Services", "Team", "Enquiry"],
    hospitality: ["Menu", "Space", "Reservation"],
    education: ["Courses", "Teachers", "Enrolment"],
    creative: ["Work", "Creator", "Contact"],
    other: ["Offer", "About us", "Contact"],
  },
} as const satisfies Record<Locale, Record<Industry, readonly [string, string, string]>>;

export function getIndustryLabels(locale: Locale, industry: Industry) {
  return structureLabels[locale][industry];
}

const companyExamples = {
  health: text(
    "Пацієнтам важливо знайти потрібну послугу й обрати лікаря. На сторінці кожної послуги можна представити фахівців і пояснити, як записатися.",
    "Patients need to find the right treatment and choose a clinician. Each service page can introduce the specialists and explain how to book an appointment.",
  ),
  energy: text(
    "Клієнтам важливо зрозуміти, яке рішення підходить для їхнього об’єкта. На сторінці кожного рішення можна показати приклади проєктів і запропонувати консультацію.",
    "Clients need to know which solution fits their site. Each solution page can show relevant projects and invite visitors to request a consultation.",
  ),
  equipment: text(
    "Покупцям потрібно порівняти обладнання під свої завдання. Окремі сторінки моделей допоможуть показати відмінності й отримати запит щодо конкретної моделі.",
    "Buyers need to compare equipment for a particular job. Individual model pages can explain the differences and let buyers enquire about a specific model.",
  ),
  hospitality: text(
    "Гості хочуть уявити свій візит ще до бронювання. Окремі сторінки допоможуть показати простір, пояснити умови й підказати, як забронювати місце.",
    "Guests want to picture their visit before they book. Separate pages can show the space, explain the options and tell guests how to make a reservation.",
  ),
  education: text(
    "Майбутнім учасникам важливо обрати програму, яка відповідає їхнім цілям. На сторінці кожного курсу можна описати зміст, представити викладачів і пояснити, як записатися.",
    "Learners need to find a course that fits their goals. Each course page can outline the programme, introduce the teachers and explain how to enrol.",
  ),
  services: text(
    "Клієнти шукають фахівців, які розуміють їхнє завдання. На окремих сторінках можна пояснити, що входить у кожну послугу й до кого звернутися.",
    "Clients want to know who can help with their particular problem. Each service page can explain what’s included and whom to contact.",
  ),
  creative: text(
    "Клієнтам важливо побачити ваш стиль і зрозуміти, що можна замовити. На сторінці кожної послуги можна показати приклади робіт і запропонувати обговорити проєкт.",
    "Clients want to get a feel for your style and see what they can commission. Each service page can pair examples of your work with an invitation to discuss a project.",
  ),
  other: text(
    "Ви хочете представити компанію та її послуги. З головної сторінки відвідувачі зможуть перейти до потрібної послуги, дізнатися подробиці й поставити запитання.",
    "You want to introduce your company and its services. From the homepage, visitors can choose a service, explore the details and get in touch.",
  ),
} satisfies Record<Industry, Text>;

const reviewFocus = {
  offer: text(
    "Перевіримо, наскільки легко перейти від опису пропозиції до заявки.",
    "We’ll check how easily visitors can go from reading about the offer to making an enquiry.",
  ),
  company: text(
    "Перевіримо, чи легко з головної сторінки знайти потрібну послугу й контакти.",
    "We’ll check how easily visitors can find a service and contact details from the homepage.",
  ),
  portfolio: text(
    "Розглянемо, як пов’язати добірку робіт, сторінки проєктів і запит на співпрацю.",
    "We’ll look at how the portfolio, individual projects and enquiry form fit together.",
  ),
  complex: text(
    "Перевіримо, як розділити напрями в меню, щоб кожна аудиторія знайшла своє рішення.",
    "We’ll look at how to organise the navigation so each audience can find the right solution.",
  ),
  story: text(
    "Визначимо, де інтерактивні сцени допоможуть розкрити історію бренду.",
    "We’ll identify where interactive scenes could help tell your brand story.",
  ),
  unsure: text(
    "Разом уточнимо, для кого працює сайт і яку дію варто зробити простішою.",
    "Together we’ll clarify who the site serves and which action to make easier.",
  ),
} satisfies Record<Goal, Text>;

function explain(reason: Recommendation["reason"], { industry, goal, task }: CompleteAnswers): Text {
  switch (reason) {
    case "redesign": {
      const focus = reviewFocus[goal];
      return text(
        `Спершу переглянемо наявний сайт і визначимо, що варто зберегти. ${focus.ua}`,
        `We’ll start by reviewing your current site and deciding what to keep. ${focus.en}`,
      );
    }
    case "business": return companyExamples[industry];
    case "portfolio": return text(
      "Ви хочете залучати клієнтів через свої роботи. У портфоліо можна показати добірку проєктів, розповісти про кожен окремо й запросити до співпраці.",
      "You want your work to attract new clients. A portfolio can bring selected projects together and give each one space for its story and an invitation to get in touch.",
    );
    case "corporate": return text(
      "Ваші напрями орієнтовані на різні аудиторії. Окремі розділи допоможуть кожній групі знайти потрібне рішення й звернутися до відповідної команди.",
      "Your business areas serve different audiences. Separate sections can guide each group to a relevant solution and the right people to contact.",
    );
    case "experience": return text(
      "Ви хочете розповісти історію бренду через взаємодію. У серії сцен відвідувач зможе сам керувати темпом розповіді й відкривати деталі.",
      "You want visitors to take part in your brand story. A sequence of interactive scenes lets them explore details at their own pace.",
    );
    case "landing": return task === "product" && industry === "equipment"
      ? text(
        "У вас одна ключова пропозиція. На одній сторінці можна показати обладнання, пояснити його переваги й запросити клієнта на демонстрацію.",
        "You have one main offer. A single page can introduce the equipment, explain its benefits and invite visitors to request a demo.",
      )
      : text(
        "Ви хочете отримувати заявки на одну пропозицію. На одній сторінці можна пояснити її переваги, відповісти на запитання й одразу запропонувати залишити заявку.",
        "You want enquiries for a single offer. One page can explain its benefits, answer common questions and invite visitors to get in touch.",
      );
    case "tentative": return text(
      "Для запуску можна почати з лендингу, якщо є одна пропозиція й одна бажана дія відвідувача. Остаточний формат оберемо, коли уточнимо мету.",
      "A landing page could work for your launch if you have one offer and one action in mind for visitors. We’ll confirm the format once we clarify your goal.",
    );
    case "consultation": return text(
      "Обговорімо, що ви пропонуєте, кому й яку дію очікуєте від відвідувача. Так ми зрозуміємо, чи вистачить однієї сторінки, чи знадобляться окремі розділи.",
      "Let’s discuss your offer, its audience and what you’d like visitors to do. That will help us decide whether one page is enough or separate sections would work better.",
    );
  }
}

const assessment = {
  redesign: {
    title: text("Редизайн сайту", "Website redesign"),
    price: text("Після оцінки поточного сайту", "After reviewing your current website"),
    priceNote: text(
      "Вартість залежить від того, які сторінки й функції потрібно оновити.",
      "The cost depends on which pages and features need updating.",
    ),
  },
  consultation: {
    title: text("Допоможемо обрати формат", "Let’s choose the right format together"),
    price: text("Після уточнення завдання", "Once we understand your needs"),
    priceNote: text(
      "Запропонуємо вартість, коли разом визначимо формат і обсяг роботи.",
      "We’ll prepare an estimate once we agree on a format and scope.",
    ),
  },
};

const startingPriceNote = text(
  "Це стартова вартість. Остаточний обсяг і вартість додаткових можливостей узгодимо після обговорення. Для міжнародних проєктів ціну розраховуємо окремо.",
  "This is a starting price. We’ll confirm the scope and the cost of any extras after we discuss your project. We quote international projects separately.",
);

function formatDetails(locale: Locale, { kind, serviceId }: Recommendation) {
  if (serviceId === "not-sure") {
    const { title, price, priceNote } = assessment[kind === "redesign" ? "redesign" : "consultation"];
    return { title: title[locale], price: price[locale], priceNote: priceNote[locale] };
  }
  const service = getService(locale, serviceId);
  const title = kind === "experience" ? service.formLabel : service.formLabel[0] + service.formLabel.slice(1).toLowerCase();
  if (!service.price.trim()) {
    return {
      title,
      price: getService(locale, "digital-experience").price,
      priceNote: text("Вартість узгодимо після обговорення завдання.", "We’ll agree on a price once we discuss the project.")[locale],
    };
  }
  return { title, price: service.price, priceNote: kind === "experience" ? service.estimate : startingPriceNote[locale] };
}

export function getResult(locale: Locale, answers: CompleteAnswers) {
  const result = recommend(answers);
  return {
    ...result,
    ...formatDetails(locale, result),
    explanation: explain(result.reason, answers)[locale],
    featureLabels: result.features.map(feature => questions.features.options[feature][locale]),
  };
}

const plans = {
  new: text("Плануємо створити новий сайт.", "We’re planning a new website."),
  redesign: text("Хочемо оновити наявний сайт.", "We’d like to redesign our current website."),
  product: text("Плануємо запустити окремий продукт або послугу.", "We’re launching a product or service."),
  unsure: text("Ще не визначилися із завданням.", "We’re still exploring our options."),
} satisfies Record<Task, Text>;

const wishes = {
  languages: text("кілька мов", "multiple languages"),
  cms: text("самостійне редагування контенту (CMS)", "a CMS to edit content ourselves"),
  crm: text("передача заявок у CRM", "CRM integration for enquiries"),
  bot: text("Telegram-бот", "a Telegram bot"),
  motion: text("індивідуальна анімація", "custom animation"),
  visuals: text("створення зображень або відео", "image or video production"),
  advice: text("консультація", "advice on features"),
} satisfies Record<Exclude<Feature, "none">, Text>;

export function getBrief(locale: Locale, answers: CompleteAnswers): string {
  const { task, industry, goal } = answers;
  const result = getResult(locale, answers);
  const ua = locale === "ua";
  const sector = !ua && industry === "creative"
    ? "personal branding and creative work"
    : questions.industry.options[industry][locale].toLowerCase().replace(" & ", " and ");
  const field = industry === "other"
    ? text("Нашої сфери немає в переліку.", "Our industry isn’t listed.")[locale]
    : ua ? `Сфера — ${sector}.` : `We work in ${sector}.`;
  const aim = questions.goal.options[goal][locale].toLowerCase();
  const format = result.kind === "experience" ? result.title : result.title.toLowerCase();
  const features = result.features.map(feature => wishes[feature][locale]);
  const list = new Intl.ListFormat(ua ? "uk" : "en").format(features);
  let suggestion = text(`Рекомендований формат HOVER — ${format}.`, `HOVER’s suggested format is a ${format}.`);
  if (result.kind === "consultation") {
    suggestion = text("HOVER радить обговорити формат сайту.", "HOVER suggests a consultation to choose the right format.");
  } else if (result.reason === "tentative") {
    suggestion = text("Попередня рекомендація HOVER — лендинг для однієї пропозиції.", "HOVER suggests a landing page if we have one main offer.");
  } else if (result.kind === "experience") {
    suggestion = text(`Рекомендований формат HOVER — ${format}.`, `HOVER suggests ${format}.`);
  }
  return [
    `${plans[task][locale]} ${field}`,
    goal === "unsure"
      ? (ua ? "Потрібна порада щодо головної мети сайту." : "We’d like guidance on the main goal of the website.")
      : (ua ? `Мета — ${aim}.` : `Our goal is to ${aim}.`),
    list ? (ua ? `Побажання — ${list}.` : `We’d like ${list}.`) : questions.features.options.none[locale] + ".",
    suggestion[locale],
  ].join("\n");
}
