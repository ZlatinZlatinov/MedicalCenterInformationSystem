# План за изпълнение на оставащите изисквания (Todo List & Step-by-Step Plan)
## Медицински център „MediCare“ (Medical Center Information System)

Този документ съдържа подробен анализ на текущото състояние на проекта, резултатите от проверката на изискванията от `docs/project-requirements.md` и структуриран план (по стъпки) за изпълнение на всички липсващи и частично покрити функционалности, необходими за успешното приемане и защита на проекта.

---

## 1. Резюме на анализа на състоянието (Audit Summary)

| Изискване / Област | Статус от потребителя | Реално състояние в кода | Какво е необходимо да се направи |
| :--- | :--- | :--- | :--- |
| **Релационна база, поне 3 обекта и 1 връзка M:N** | *(мисля че липсва връзка много към много)* | ❌ **Липсва M:N връзка** | Има модели `User`, `Doctor`, `Appointment`, `Specialties`, `Departments`, но релациите са 1:N (`belongsTo`). Трябва да се въведе релация M:N (напр. Доктори <-> Специалности през свързваща таблица `DoctorSpecialties`). |
| **Номерирани миграции за всяка промяна** | *(липсват миграции)* | ❌ **Липсват миграции** | Папката `server/src/migrations` е празна. В момента се ползва `sequelize.sync({ alter: true })` през `dbSync.js`. Трябва да се генерират Sequelize CLI миграции. |
| **REST API между UI и сървър** | *покрито* | ✅ **Покрито** | Има Express REST API с маршрути за `/auth`, `/doctor`, `/appointments`, `/admin`, `/document`. |
| **Разгръщане на публичен адрес (Deployment)** | *покрито* | ⚠️ **Частично** | Приложението е качено, но в `course.json` полето `"liveUrl": ""` е празно. Трябва да се попълни публичният URL адрес. |
| **Тайни и сигурност (No secrets committed)** | *покрито* | ✅ **Покрито** | Скриптът за сканиране `secretScan()` премина успешно. Препоръчва се добавяне на GitHub Action за автоматичен secret scan. |
| **Локален вход с хеширана парола** | *покрито* | ✅ **Покрито** | Използва се bcrypt с hooks в `User.js`, JWT токен и верификация по имейл. |
| **Социален вход (Google OAuth)** | *липсва* | ❌ **Липсва** | В `User.js` има само колона `googleId`, но няма OAuth интеграция, няма endpoint за Google login/callback и няма UI бутон. |
| **Един акаунт, обединяване по потвърден имейл** | *частично* | ❌ **Липсва логика** | Няма механизъм за разпознаване дали Google профилът съвпада със съществуващ локален потребител и свързване само при потвърден имейл (`email_verified: true`). |
| **Права в сервизния слой (Service Layer Authorization)** | *трябва да се провери* | ❌ **Има пропуски и грешно разделение** | 1) В `appointmentsService.js:cancelAppointment` **изобщо не се проверява** дали потребителят е собственик на часа (всеки логнат може да отмени чужд час).<br>2) В `appointmentsController.js:getAppointmentsForPatient` проверката за права е в **контролера**, а не в сервизния слой. |
| **Функция с AI модел (Gemini / Claude / etc.)** | *липсва изцяло* | ❌ **Липсва изцяло** | Няма имплементация, няма fallback, няма валидация на изхода, секцията в `SPEC.md` е празна. |
| **Собствен MCP сървър над сервизния слой** | *липсва изцяло* | ❌ **Липсва изцяло** | Няма директория `mcp-server/`, няма скрипт `"mcp"` в коренния `package.json`, таблицата в `SPEC.md` е празна. |
| **Интерфейс (UI: Токени, А11y, 4 състояния)** | *трябва да се провери* | ❌ **Има несъответствия** | 1) Липсват дизайн токени за разстояния (spacing) и размери на шрифтове (typography scale) в `variables.css`.<br>2) `outline: none;` в `index.css` чупи видимостта на фокуса при навигация с клавиатура.<br>3) Контрастът на `--primary-text-color: #7a7e97` е ~3.9:1 (под изисквания минимум 4.5:1).<br>4) Липсват 4-те състояния (Loading, Empty, Error, Success) на основните екрани (използва се `alert()` или пренасочване към 404). |
| **Документи (SPEC.md & AGENTS.md)** | *(част от изискванията)* | ⚠️ **12 неуспешни проверки в checks/ex2.mjs** | В `SPEC.md` има празни секции, счупено форматиране на AC критерии, празна таблица за MCP, липсва коренна конфигурация. |
| **Тестове и 80% покритие (100% на services)** | *липсва изцяло* | ❌ **Липсва изцяло** | В `server/package.json` командата `test` връща грешка. Няма тестова библиотека (Jest/Vitest), няма тестове с `[AC-X]`, няма coverage отчет. |

---

## 2. Детайлен списък със задачи по фази (Step-by-Step Implementation Plan)

---

### ФАЗА 1: База данни, Миграции и Връзка Много-към-Много (M:N)
> **Цел:** Преминаване от `sequelize.sync()` към номерирани миграции и добавяне на реална M:N връзка.

- [ ] **1.1. Моделиране на връзка Много-към-Много (M:N)**
  - *Решение:* Един лекар може да има няколко специалности, както и една специалност се практикува от множество лекари (напр. лекар може да има "Кардиология" и "Вътрешни болести").
  - Създаване на свързващ модел `DoctorSpecialty` (`doctor_id`, `specialty_id`, `is_primary`).
  - Актуализиране на асоциациите в `Doctor.js` и `Specialties.js`:
    ```javascript
    Doctor.belongsToMany(Specialties, { through: 'doctor_specialties', as: 'Specialties', foreignKey: 'doctor_id' });
    Specialties.belongsToMany(Doctor, { through: 'doctor_specialties', as: 'Doctors', foreignKey: 'specialty_id' });
    ```
  - Актуализиране на заявките в `doctorService.js` да поддържат новата M:N асоциация.

- [ ] **1.2. Конфигуриране на номерирани миграции (Sequelize Migrations)**
  - Инсталиране/настройка на `sequelize-cli` и конфигурация в `.sequelizerc`.
  - Премахване на зависимостта от `sequelize.sync({ alter: true })` в продукционен режим.
  - Генериране на последователни номерирани миграции в `server/src/migrations/`:
    - `001-create-users.js`
    - `002-create-departments-and-specialties.js`
    - `003-create-doctors.js`
    - `004-create-doctor-specialties-m-to-n.js`
    - `005-create-doctor-schedules.js`
    - `006-create-appointments.js`
    - `007-create-documents-and-tokens.js`
  - Добавяне на скриптове в `package.json`:
    - `"db:migrate": "sequelize-cli db:migrate"`
    - `"db:migrate:undo": "sequelize-cli db:migrate:undo"`

---

### ФАЗА 2: Автентикация, Социален вход (Google OAuth) и Обединяване на акаунти
> **Цел:** Осигуряване на вход с Google, спазвайки правилото за един общ акаунт и валидиран имейл.

- [ ] **2.1. Добавяне на Google OAuth на бекенда**
  - Добавяне на библиотека `google-auth-library` (или Passport.js / директно верифициране на Google ID токен).
  - Създаване на маршрут `POST /api/auth/google`:
    - Приема `idToken` (от Google Sign-In от фронтенда) или Authorization code.
    - Извлича данните от Google: `email`, `email_verified`, `sub` (Google ID), `name`.
- [ ] **2.2. Бизнес логика за свързване на акаунти (Account Linking) в `authService.js`**
  - **Критично правило:** Свързването се извършва **САМО АКО** `payload.email_verified === true`.
  - Сценарий 1: Потребител със същия имейл съществува в базата -> Записва се `googleId`, обновява се `isVerified: true` (ако не е бил) и се издава стандартен JWT токен.
  - Сценарий 2: Потребителят не съществува -> Създава се нов потребител с `provider: 'google'`, `isVerified: true`, генерирана произволна парола (или празна, като се разреши `allowNull: true` за OAuth потребители) и се издава JWT токен.
  - И двата сценария завършват с **еднакъв JWT payload и сесия**, гарантирайки, че потребителят вижда същите данни и часове.
- [ ] **2.3. Добавяне на Google вход във фронтенда (`LoginPage` & `RegisterPage`)**
  - Добавяне на бутон "Вход с Google" (@react-oauth/google или Google Identity Services скрипт).
  - При успешен вход се изпраща токенът към `/api/auth/google` и потребителят се логва в `AuthContext`.

---

### ФАЗА 3: Преместване на проверките за права в Сервизния слой (Service Layer Authorization)
> **Цел:** Нито един маршрутен обработчик (controller) не трябва да решава дали потребителят има право да пипа даден запис. Всички проверки трябва да са вътре в `server/src/services/`.

- [ ] **3.1. Оправяне на `cancelAppointment` в `appointmentsService.js`**
  - В момента `cancelAppointment(appointmentId, userId, reason)` не проверява собственост!
  - **Корекция:**
    ```javascript
    async function cancelAppointment(appointmentId, user, reason) {
        const appointment = await Appointments.findByPk(appointmentId);
        if (!appointment) {
            const err = new Error('Appointment not found');
            err.statusCode = 404;
            throw err;
        }
        // Проверка в сервизния слой:
        const isOwner = appointment.patientId === user.id;
        const isDoctorOfAppt = appointment.doctorId === user.doctorId;
        const isAdmin = user.role === 'admin';
        if (!isOwner && !isDoctorOfAppt && !isAdmin) {
            const err = new Error('You are not authorized to cancel this appointment');
            err.statusCode = 403;
            throw err;
        }
        ...
    }
    ```
- [ ] **3.2. Оправяне на `getAppointmentsForPatient` и `getAppointmentsForDoctor`**
  - Преместване на проверките от контролера (`appointmentsController.js` редове 77-81 и 125-129) в съответните функции в `appointmentsService.js`:
    - Подаване на обекта `currentUser` на сервизната функция.
    - Сервизът хвърля грешка с код 403 при несъответствие.
- [ ] **3.3. Проверка на останалите сервизи**
  - `doctorSchedule.js`: гарантиране, че лекар може да модифицира график само за своя собствен `doctorId`.
  - `userServices.js`: потребител може да вижда/редактира само своя собствен профил.

---

### ФАЗА 4: Функция с AI Модел (The Model Feature)
> **Цел:** Интелигентна функция (напр. AI Триаж асистент за симптоми), която насочва пациента към правилното отделение/специалност.

- [ ] **4.1. Избор на модел и документиране в `SPEC.md`**
  - *Препоръка:* Google Gemini API (`gemini-2.5-flash` или `gemini-1.5-flash`), поради щедрия безплатен лимит и мултимодалност.
  - Записване в `SPEC.md`:
    - Модел: `gemini-2.5-flash`
    - Вход (Input): Описание на симптоми от пациента (текст).
    - Изход (Output): Препоръчана специалност (напр. "Кардиология") и кратко обяснение.
    - План при отказ (Failure plan): Fallback към правило по ключови думи или общопрактикуващ лекар ("Вътрешни болести") при изчерпан лимит, липсващ ключ или таймаут.
    - Изтичане на данни: Описание какви лични данни (само въведеният симптом, без имена или ЕГН/телефони) се изпращат към модела.
- [ ] **4.2. Имплементация на сервиз за модела (`server/src/services/aiTriageService.js`)**
  - Повикването на модела е **изцяло извън HTTP слоя**.
  - **Таймаут (AbortController):** Лимит до 5 секунди на заявка.
  - **Резервен вариант (Deterministic Fallback):** Ако `GEMINI_API_KEY` липсва, върне грешка 429 или даде таймаут, функцията автоматично връща предварително дефиниран структуриран отговор.
  - **Валидация на изхода:** Моделът може да измисли специалност, която не съществува. Проверява се дали върнатата специалност присъства в таблицата `Specialties`. Ако не — fallback.
  - Възможност за подаване на **Fake Client** (за тестове без мрежови заявки).
- [ ] **4.3. UI компонент за AI функцията**
  - Бутон / модален прозорец в клиентската част: "Симптомен асистент" (AI Triage).
  - Показва състояние "мисли..." (spinner / pulse индикатор).
  - Показва ясно, ако се е провалил и е превключил на резервен режим.
  - Ясен визуален етикет/дисклеймър: *"Това е автоматично предложение, а не медицинска диагноза."*

---

### ФАЗА 5: Собствен MCP Сървър над Сервизния слой
> **Цел:** Изграждане на MCP сървър в `mcp-server/`, който позволява на AI асистенти да взаимодействат със системата през същия сервизен слой.

- [ ] **5.1. Създаване на структурата `mcp-server/`**
  - Създаване на `mcp-server/server.js` и `mcp-server/package.json` (или конфигуриране в корена).
  - Протоколен цикъл над JSON-RPC / STDIO (използване на `@modelcontextprotocol/sdk`).
  - Добавяне на npm скрипт в коренния `package.json`: `"mcp": "node mcp-server/server.js"`.
- [ ] **5.2. Реализация на поне 3 инструмента (Tools) с описания > 20 символа**
  1. `list_doctors`: Преглед на всички активни лекари с техните специалности и отделения.
     - *Вика:* `doctorService.getDoctorsByFilters(...)`
  2. `check_available_slots`: Проверка на свободните часове за конкретен лекар на определена дата.
     - *Вика:* `appointmentsService.getAvailableSlots(...)`
  3. `book_appointment`: Запазване на час за преглед от името на автентикирания потребител.
     - *Вика:* `appointmentsService.bookAppointment(...)`
  4. `cancel_appointment`: Отмяна на запазен час.
     - *Вика:* `appointmentsService.cancelAppointment(...)`
- [ ] **5.3. Изисквания за сигурност на MCP сървъра**
  - **Абсолютно забранено директно пипане на базата!** Всеки инструмент вика само съответната сервизна функция.
  - Сървърът приема токен за обикновен потребител (`SESSION_TOKEN` в env), никога не работи с администраторски права по подразбиране.
- [ ] **5.4. Документиране в `SPEC.md`**
  - Попълване на таблицата с инструменти, описания над 20 знака и права на достъп.

---

### ФАЗА 6: Покриване на изискванията за потребителския интерфейс (UI Checklist)
> **Цел:** Изпълнение на критериите от `docs/UI.md` (достъпност, токени, 4 състояния, контраст).

- [ ] **6.1. Дизайн токени за размери, отстояния и шрифтове**
  - В `client/src/styles/variables.css` да се дефинира пълна скала:
    - Spacing scale: `--space-xs: 4px; --space-sm: 8px; --space-md: 16px; --space-lg: 24px; --space-xl: 32px;`
    - Font scale: `--font-xs: 0.75rem; --font-sm: 0.875rem; --font-md: 1rem; --font-lg: 1.25rem; --font-xl: 1.5rem;`
    - Border radius scale: `--radius-sm: 4px; --radius-md: 8px; --radius-lg: 12px;`
  - Замяна на "магическите числа" в css файловете с токените.
- [ ] **6.2. Осигуряване на 4-те състояния на ВСЕКИ екран**
  - За всеки екран (`DoctorsList`, `DoctorDetails`, `UpcommingAppointments`, `Dashboard`, `MyDocuments`):
    1. **Loading:** Индикатор за зареждане (Spinner / Skeleton), а не празен екран.
    2. **Empty:** Ясно съобщение какво представлява списъкът и какво да направи потребителят (напр. "Нямате предстоящи часове. Натиснете тук, за да запишете час").
    3. **Error:** Човешки четимо изречение (никога суров JSON или `alert()`).
    4. **Success:** Видимо потвърждение (Toast уведомление, зелено съобщение за успех).
- [ ] **6.3. Достъпност и навигация с клавиатура**
  - **Премахване на `* { outline: none; }` от `index.css`!**
  - Задаване на ясен `:focus-visible` стил (напр. `outline: 2px solid var(--primary-blue); outline-offset: 2px;`).
  - Проверка на touch targets (бутоните и линковете да са с височина/ширина поне 44px).
  - Всички полета за въвеждане да имат свързани `<label>` тагове (или `aria-label`).
- [ ] **6.4. Контраст на текста (поне 4.5:1)**
  - Засилване на `--primary-text-color` (в момента `#7a7e97` е ~3.9:1 върху бяло) до цвят с контраст >= 4.5:1 (напр. `#595e78` или `#4a5568`).
  - Записване в документацията на използвания инструмент (напр. *WebAIM Contrast Checker* или *Chrome DevTools Lighthouse*).
- [ ] **6.5. Респонсивност (380px, 768px, 1280px)**
  - Тестване и премахване на всякакви хоризонтални скролове на мобилна ширина (380px).

---

### ФАЗА 7: Документация и автоматични проверки (SPEC.md, AGENTS.md, checks)
> **Цел:** Всички проверки от `node checks/ex2.mjs` да светнат в зелено (`ok`).

- [ ] **7.1. Създаване на коренния `package.json`**
  - Дефиниране на коренните скриптове:
    ```json
    {
      "name": "medicare-root",
      "scripts": {
        "start": "npm start --prefix server",
        "dev": "concurrently \"npm run dev --prefix server\" \"npm run dev --prefix client\"",
        "test": "npm test --prefix server",
        "coverage": "npm run coverage --prefix server",
        "mcp": "node mcp-server/server.js"
      }
    }
    ```
- [ ] **7.2. Оправяне на `SPEC.md`**
  - **Коригиране на форматирането на Acceptance Criteria:** Всеки критерий `[AC-X]` трябва да е на един ред или първият ред да съдържа цялото условие, така че regex-ът в `checks/lib.mjs` да го разпознае без грешка.
  - Попълване на секция `## The model feature` (Model, Input, Output, When it fails).
  - Попълване на секция `## Auth` (Local, Provider, Linking).
  - Попълване на таблицата `## MCP tools` с поне 3 инструмента и описания > 20 знака.
  - Попълване на секция `## UI` с използваните екрани и стек.
  - Попълване на секция `## Spec vs result`.
  - Попълване на `"liveUrl"` в `course.json`.
- [ ] **7.3. Актуализиране на `USAGE.md`**
  - Добавяне на поне един ред с дата и статистика за разхода на токени.

---

### ФАЗА 8: Автоматични тестове и 80% Покритие (100% на Services)
> **Цел:** Пълна проследимост между `SPEC.md` и тестовете; покриване на 100% от сервизния слой и >= 80% общо.

- [ ] **8.1. Конфигуриране на Jest / Vitest и Supertest**
  - Инсталиране на `jest`, `supertest`, и тестова база данни (SQLite в паметта или отделна тестова MySQL схема).
  - Добавяне на скриптове:
    - `"test": "jest"`
    - `"coverage": "jest --coverage --coverageThreshold='{\"./src/services/\": {\"branches\": 100, \"functions\": 100, \"lines\": 100}}'"`
- [ ] **8.2. Написване на тестове с проследимост по `[AC-X]`**
  - Всеки тест трябва да съдържа точния ID в името си, например:
    - `test('[AC-1] A patient who attempts to book during already reserved slot sees 409', ...)`
    - `test('[AC-2] A guest navigating to /dashboard is redirected to /login', ...)`
    - `test('[AC-3] Admin approving doctor updates isActive to true', ...)`
    - `test('[AC-4] Patient cancelling appointment updates status to cancelled', ...)`
    - `test('[AC-7] Authenticated user invoking MCP tool get_doctors_list receives active doctors', ...)`
    - `test('[AC-8] Symptom triage fallback works when model key is missing', ...)`
- [ ] **8.3. 100% покритие на сервизния слой (`server/src/services/`)**
  - Тестване на граничните условия и разклонения (branches):
    - Опит за отмяна на минал час.
    - Опит за отмяна на вече отменен час.
    - Опит за отмяна от чужд потребител (403 Forbidden).
    - Застъпващи се часове при записване.
    - Свързване на акаунти при верифициран vs неверифициран Google имейл.

---

## 3. Препоръчителен ред за изпълнение (Roadmap & Prioritization)

```mermaid
flowchart TD
    Step1["1. Оправяне на корена и проверките (Root package.json, SPEC.md, ex2.mjs)"]
    Step2["2. M:N релация (DoctorSpecialties) и Миграции (Sequelize-CLI)"]
    Step3["3. Оторизация в Сервизния слой (cancelAppointment, getAppointments)"]
    Step4["4. Google OAuth и Свързване на акаунти (authService)"]
    Step5["5. AI Модел (aiTriageService с Fallback, Timeout и Валидация)"]
    Step6["6. MCP Сървър (mcp-server/ с 3+ инструмента през Services)"]
    Step7["7. UI корекции (Токени, Контраст, Outline, 4 състояния)"]
    Step8["8. Автоматични тестове ([AC-X] тестове, 100% services, 80% общо)"]

    Step1 --> Step2 --> Step3 --> Step4 --> Step5 --> Step6 --> Step7 --> Step8
```

1. **Етап 1: Конфигурация и изчистване на грешките в чековете** (Стъпка 1). Гарантира, че `node checks/ex2.mjs` минава с 30/30 успешни проверки.
2. **Етап 2: База данни и сигурност** (Стъпки 2, 3 и 4). Решава основните архитектурни изисквания за M:N връзка, миграции и сигурност в сервизния слой.
3. **Етап 3: Допълнителни ключови компоненти** (Стъпки 5 и 6). Добавя изискванията за AI Модел и MCP Сървър.
4. **Етап 4: Потребителски интерфейс и финализиране** (Стъпка 7). Привежда фронтенда в съответствие с чеклиста за достъпност и естетика.
5. **Етап 5: Тестове и валидация** (Стъпка 8). Покрива всички критерии с тестове и осигурява зелен coverage gate за защитата.
