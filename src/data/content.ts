export type Category = 'Web App & ERP' | 'Dashboard & Data' | 'UI & Visual';

export interface Project {
  id: string;
  title: string;
  client: string;
  category: Category;
  year: string;
  summary: string;
  role: string;
  stack: string[];
  tint: string;
  /** Path gambar di public/, mis. 'https://rezipn.github.io/porto-rezi-ms/projects/nestly.png'. Kosong = panel pastel. */
  image?: string;
  /** object-position gambar agar subjek utama terlihat saat crop. */
  imagePosition?: string;
  link?: string;
}

export const projects: Project[] = [
  {
    id: 'zeerp',
    title: 'zeerp — Garment Production ERP',
    client: 'PT Jumpwin Sports Indonesia',
    category: 'Web App & ERP',
    year: '2026',
    summary:
      'A centralized garment ERP: Orders, BOM, Purchasing, Raw Material & Finished Goods Warehouses, Cutting, Hourly Production, QC, Real-Time Dashboard, and Excel Export.',
    role: 'System designer & developer (solo IT)',
    stack: ['Angular', 'TypeScript', 'Supabase', 'PostgreSQL', 'ExcelJS'],
    tint: '#c4e7ac',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/zeerp.webp?v=2',
    link: 'https://rezipn.github.io/zeerp-showcase/',
  },
  {
    id: 'idcpns',
    title: 'IDCPNS — SKD CPNS Practice',
    client: 'Personal project',
    category: 'Web App & ERP',
    year: '2026',
    summary:
      'An SKD practice app with TWK, TIU, and TKP question banks with explanations, a timed tryout mode, and CAT-style navigation.',
    role: 'Frontend developer',
    stack: ['React', 'Vite', 'TypeScript'],
    tint: '#f2d8a7',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/idcpns.webp',
    link: 'https://rezipn.github.io/idcpns/',
  },
  {
    id: 'zeetendance',
    title: 'Zeetendance — HR, Attendance & Payroll',
    client: 'Portfolio project',
    category: 'Web App & ERP',
    year: '2026',
    summary:
      'A full HRIS demo with a product landing page: GPS and selfie attendance, complex shift rosters, leave approvals, employee database, attendance recap with Excel export, and payroll with printable payslips.',
    role: 'Frontend & UI developer',
    stack: ['React', 'TypeScript', 'Vite', 'Inter'],
    tint: '#ddd6fe',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/zeetendance.webp',
    link: 'https://rezipn.github.io/zeetendance/',
  },
  {
    id: 'codekita',
    title: 'Codekita — Web-to-Print E-commerce',
    client: 'Client demo',
    category: 'Web App & ERP',
    year: '2026',
    summary:
      'A web-to-print e-commerce demo with multi-city catalogues, price configurator, design upload, QRIS checkout simulation, order tracking, admin dashboard, and audit history for up to 10 admins. Dummy data.',
    role: 'Full-stack & UI developer',
    stack: ['React', 'TypeScript', 'Vite', 'Supabase', 'PostgreSQL'],
    tint: '#bbf1d2',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/codekita.svg',
    link: 'https://rezipn.github.io/gajahprint/',
  },
  {
    id: 'lp-codekita',
    title: 'Codekita Landing — Print Catalogue, Semarang & Solo',
    client: 'Client demo',
    category: 'Web App & ERP',
    year: '2026',
    summary:
      'A landing page with a full print catalogue: 59 products with per-city prices and availability status (available, sold out, coming soon) for Semarang and Solo, an admin catalogue editor with product image upload, and a WhatsApp chat bubble that routes customers to the admin of their city. Animated throughout; dummy data stored locally in the browser.',
    role: 'Frontend & UI developer',
    stack: ['React', 'TypeScript', 'Vite'],
    tint: '#d9e6b8',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/lp-codekita.svg',
    link: 'https://rezipn.github.io/lp-codekita/',
  },
  {
    id: 'zeecrm',
    title: 'ZeeCRM — Customer Journeys & Cases',
    client: 'Portfolio project',
    category: 'Web App & ERP',
    year: '2026',
    summary:
      'A glassmorphism CRM in Rust and WebAssembly: a product landing page, customer journey flow board, leads, opportunities pipeline, cases with SLA, calendar follow-ups, reports, and quotes — every button connected with dummy CRUD, staggered animations, and a responsive three-screen mobile flow.',
    role: 'Frontend & UI developer',
    stack: ['Rust', 'Leptos', 'WebAssembly'],
    tint: '#c7d2fe',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/zeecrm.svg',
    link: 'https://rezipn.github.io/zeecrm/',
  },
  {
    id: 'zeeplace',
    title: 'ZeePlace — Interactive 3D Game',
    client: 'Personal project',
    category: 'UI & Visual',
    year: '2026',
    summary:
      'A 3D playhouse in the browser with three original mini-games: card pairs, combination guessing, and an interactive cake kitchen.',
    role: '3D interaction designer & developer',
    stack: ['Three.js', 'JavaScript', 'WebGL'],
    tint: '#e8b7d4',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/zeeplace.webp',
    link: 'https://rezipn.github.io/zeeplace/',
  },
  {
    id: 'nestly',
    title: 'Nestly — Couples Finance',
    client: 'Personal project',
    category: 'Dashboard & Data',
    year: '2026',
    summary:
      'A finance app for couples: savings goals, contributions, transactions, and per-person balances with authentication and data access rules.',
    role: 'Frontend developer',
    stack: ['Angular', 'Supabase', 'PostgreSQL'],
    tint: '#bcd8b0',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/nestly.png',
    link: 'https://rezipn.github.io/nestly/',
  },
  {
    id: 'notazee',
    title: 'NotaZee — Receipt & Invoice Maker',
    client: 'Personal project',
    category: 'Web App & ERP',
    year: '2026',
    summary:
      'A fast receipt and invoice maker for small businesses, with discount and tax calculation and a print-ready layout.',
    role: 'UI designer & developer',
    stack: ['JavaScript', 'HTML5', 'CSS3'],
    tint: '#f4c6a5',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/notazee.png',
    link: 'https://rezipn.github.io/nota-zee/',
  },
  {
    id: 'bestie-bill',
    title: 'Bestie Bill — Split Bill',
    client: 'Personal project',
    category: 'Dashboard & Data',
    year: '2026',
    summary:
      'A shared-bill app for splitting group expenses transparently, with a per-person breakdown.',
    role: 'Full-stack developer',
    stack: ['JavaScript', 'Node.js', 'Express'],
    tint: '#c9c2ec',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/bestie-bill.webp',
  },
  {
    id: 'gunung-mas',
    title: 'PT Gunung Mas Indah — Company Profile',
    client: 'PT Gunung Mas Indah, Semarang',
    category: 'UI & Visual',
    year: '2025',
    summary:
      'A company profile website for an authorized lubricant distributor in Semarang: company profile, service catalog, and business contact.',
    role: 'UI designer & developer',
    stack: ['HTML5', 'CSS3', 'JavaScript'],
    tint: '#d9e2a3',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/gunungmas.png',
    link: 'https://gunungmasindahpt.com/',
  },
  {
    id: 'porto-rezi',
    title: 'porto-rezi — Interactive Portfolio',
    client: 'Personal project',
    category: 'UI & Visual',
    year: '2026',
    summary:
      'A monochrome portfolio with a canvas cursor swarm that builds the page progressively, plus typing animations.',
    role: 'Developer & motion designer',
    stack: ['Angular', 'Canvas', 'SCSS'],
    tint: '#cfd4d1',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/porto-rezi.webp',
    link: 'https://rezipn.github.io/porto-rezi-ms/',
  },
  {
    id: 'dribbble-future',
    title: 'Start here for conversations about the future.',
    client: 'Dribbble — @reziipn',
    category: 'UI & Visual',
    year: 'Dribbble',
    summary: 'A Figma UI exploration themed around conversations about the future.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#d7e8c9',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-future.webp',
    imagePosition: '50% 45%',
    link: 'https://dribbble.com/shots/26030689-Start-here-for-conversations-about-the-future',
  },
  {
    id: 'dribbble-macos',
    title: 'macOS UI Design',
    client: 'Dribbble — @reziipn',
    category: 'UI & Visual',
    year: 'Dribbble',
    summary: 'A macOS-style interface design exploration in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#cfd9e8',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-macos.webp',
    imagePosition: '50% 55%',
    link: 'https://dribbble.com/shots/23748589-macOS-UI-Design',
  },
  {
    id: 'dribbble-spaces',
    title: 'Landing Pages Spaces',
    client: 'Dribbble — @reziipn',
    category: 'UI & Visual',
    year: 'Dribbble',
    summary: 'A space-themed landing page design exploration in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#e6d7c3',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-spaces.webp',
    imagePosition: '50% 40%',
    link: 'https://dribbble.com/shots/23748105-Landing-Pages-Spaces',
  },
  {
    id: 'dribbble-banking',
    title: 'Banking App Concept UI',
    client: 'Dribbble — @reziipn',
    category: 'UI & Visual',
    year: 'Dribbble',
    summary: 'A banking app interface concept explored in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#bcd8d2',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-banking.webp',
    imagePosition: '50% 40%',
    link: 'https://dribbble.com/shots/23728239-Banking-App-Concept-UI',
  },
  {
    id: 'dribbble-message-dashboard',
    title: 'Message Dashboard',
    client: 'Dribbble — @reziipn',
    category: 'Dashboard & Data',
    year: 'Dribbble',
    summary: 'A message dashboard UI exploration in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#d9cdea',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-message-dashboard.webp',
    link: 'https://dribbble.com/shots/23722915-Message-Dashboard',
  },
  {
    id: 'dribbble-landing-studio',
    title: 'Landing page studio',
    client: 'Dribbble — @reziipn',
    category: 'UI & Visual',
    year: 'Dribbble',
    summary: 'A creative studio landing page design exploration in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#f0d3c0',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-landing-studio.webp',
    link: 'https://dribbble.com/shots/23709402-Landing-page-studio',
  },
  {
    id: 'dribbble-ui-dashboard',
    title: 'UI Dashboard',
    client: 'Dribbble — @reziipn',
    category: 'Dashboard & Data',
    year: 'Dribbble',
    summary: 'A dashboard UI exploration in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#c3d9ec',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-ui-dashboard.webp',
    link: 'https://dribbble.com/shots/23689720-UI-Dashboard',
  },
  {
    id: 'dribbble-studio-creative',
    title: 'Studio Creative Landing Page',
    client: 'Dribbble — @reziipn',
    category: 'UI & Visual',
    year: 'Dribbble',
    summary: 'A creative studio landing page exploration in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#e8c9d4',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-studio-creative.webp',
    imagePosition: '50% 45%',
    link: 'https://dribbble.com/shots/23687281-Studio-Creative-Landing-Page',
  },
  {
    id: 'dribbble-auth',
    title: 'Sign Up / Sign In Page UI Design',
    client: 'Dribbble — @reziipn',
    category: 'UI & Visual',
    year: 'Dribbble',
    summary: 'A sign-up and sign-in page design exploration in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#d3e4cf',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-auth.webp',
    imagePosition: '50% 45%',
    link: 'https://dribbble.com/shots/23674087-Sign-Up-Sign-In-Page-UI-Design',
  },
  {
    id: 'dribbble-weather',
    title: 'Weather App UI Design',
    client: 'Dribbble — @reziipn',
    category: 'UI & Visual',
    year: 'Dribbble',
    summary: 'A weather app interface exploration in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#bcd9ea',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-weather.webp',
    imagePosition: '50% 40%',
    link: 'https://dribbble.com/shots/23669000-Weather-App-UI-Design',
  },
  {
    id: 'dribbble-automotive',
    title: 'Landing Page Automotive',
    client: 'Dribbble — @reziipn',
    category: 'UI & Visual',
    year: 'Dribbble',
    summary: 'An automotive-themed landing page exploration in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#e2d3b8',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-automotive.webp',
    link: 'https://dribbble.com/shots/23658047-Landing-Page-Automotive',
  },
  {
    id: 'dribbble-dashboard-studio',
    title: 'Dashboard Studio Design',
    client: 'Dribbble — @reziipn',
    category: 'Dashboard & Data',
    year: 'Dribbble',
    summary: 'A studio dashboard design exploration in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#c9dcc9',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-dashboard-studio.webp',
    link: 'https://dribbble.com/shots/23657798-Dashboard-Studio-Design',
  },
  {
    id: 'dribbble-ecommerce-dashboard',
    title: 'E-commerce Dashboard Design',
    client: 'Dribbble — @reziipn',
    category: 'Dashboard & Data',
    year: 'Dribbble',
    summary: 'An e-commerce dashboard design exploration in Figma.',
    role: 'UI/Visual Designer',
    stack: ['Figma', 'UI Design'],
    tint: '#f2d8a7',
    image: 'https://rezipn.github.io/porto-rezi-ms/projects/dribbble-ecommerce-dashboard.svg',
    imagePosition: '50% 42%',
    link: 'https://dribbble.com/shots/23644489-E-commerce-Dashboard-Design',
  },
];

export interface Note {
  id: string;
  title: string;
  category: string;
  year: string;
  summary: string;
  body: string[];
}

export const notes: Note[] = [
  {
    id: 'excel-ke-web',
    title: 'From Manual Excel Recaps to a Centralized Web System',
    category: 'Process Transformation',
    year: '2026',
    summary:
      'How recap workflows scattered across many Excel files became one web system with the same data for every department.',
    body: [
      'A classic operations problem: every department has its own Excel file. The same figures are recalculated over and over, nobody knows which file version is current, and leadership waits on manual recaps before making decisions.',
      'My approach is to first map the real workflow on the ground — who inputs what, when, and who needs the result — and only then build web modules that follow that flow, instead of forcing the team to follow the application.',
      'The result: one centralized data source, input entered once at the point of occurrence, and reports that used to be recapped manually are now available anytime, including presentation-ready Excel exports for needs that still require a file.',
    ],
  },
  {
    id: 'arsitektur-garmen',
    title: 'Garment Production Module Architecture',
    category: 'System Architecture',
    year: '2026',
    summary:
      'Designing Order, BOM, Warehouse, Cutting, Production, QC, and Shipping modules so they connect following the actual flow of goods.',
    body: [
      'In a garment factory, goods move through a clear chain: orders come in, material requirements are calculated from the BOM, materials are purchased and stored, cut into panels, sewn per production line, inspected by QC, then shipped as finished goods.',
      'The zeerp architecture follows that chain exactly. Each module records its own stock movements — including per color — so goods can be traced from raw material to delivery note, and each department bottleneck is visible from the progress panel.',
      'Access rights are separated by department role: each team only inputs its own area, while management sees the whole picture. This keeps data tidy without adding administrative burden.',
    ],
  },
  {
    id: 'pelaporan-real-time',
    title: 'Real-Time Reporting for Daily Decisions',
    category: 'Dashboard & Data',
    year: '2026',
    summary:
      'An operational dashboard that updates production progress, line efficiency, and stock positions without waiting for end-of-day reports.',
    body: [
      'Operational decisions cannot wait for tomorrow morning recap. When production output is recorded hourly, each line efficiency can be calculated on the spot from SMV, headcount, and elapsed working hours.',
      'A good dashboard is not the one with the most charts, but the one that answers three questions: what is running, what is falling behind, and where is it stuck. That is why the per-department progress panel shows queues, last activity, and the status of every stage.',
      'For formal needs, the same data is exported to Excel per period or per order in a tidy format — bordered, headed, and ready to share — with no re-input.',
    ],
  },
  {
    id: 'produksi-per-jam',
    title: 'Calculating Line Efficiency from Hourly Output',
    category: 'Dashboard & Data',
    year: '2026',
    summary:
      'Translating the factory efficiency worksheet into hourly input that automatically calculates each line target and achievement.',
    body: [
      'Sewing line efficiency is calculated from SMV (standard minutes per piece), actual output, operator count, and working hours. In an Excel sheet, this formula is easily overwritten and hard to audit.',
      'In the web system, operators simply input hourly output. Targets are calculated automatically from the same formula as the factory worksheet, achievement is compared directly, and closing the day posts the total as official production data.',
      'The key is respecting the formula the IE team already trusts on the floor — the system automates the calculation, it does not replace the method.',
    ],
  },
];

export const zeerpModules = [
  'Order',
  'BOM',
  'Purchasing',
  'Raw Material Warehouse',
  'Finished Goods',
  'Cutting',
  'Hourly Production',
  'QC',
  'Dashboard Real-Time',
  'Export Excel',
];

/** Selected Work: tepat 6 slot — zeerp sebagai studi kasus utama + 5 karya Dribbble pilihan. */
export const selectedIds = [
  'zeerp',
  'dribbble-future',
  'dribbble-macos',
  'dribbble-banking',
  'dribbble-ecommerce-dashboard',
  'dribbble-spaces',
];

export const selectedProjects: Project[] = selectedIds
  .map((id) => projects.find((p) => p.id === id))
  .filter((p): p is Project => Boolean(p));
