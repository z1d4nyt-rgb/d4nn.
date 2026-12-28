import content from '../../shared/site-content.json';

export const SITE = {
  ...content.identity,
  availability: content.availability.label,
} as const;

export const DEFAULT_AVAILABILITY = content.availability;
export const FAQ_ITEMS = content.faq as ReadonlyArray<{ question: string; answer: string }>;
export const PROJECT_CATEGORIES = content.projectCategories;
export const PROJECT_VISUALS = content.projectVisuals;
export const PROJECT_TYPES = content.projectTypes;
export const BUDGETS = content.budgets;
export const CV_URL = '/cv-d4nn.pdf';

export const NAV_LINKS = [
  { id: 'work', label: 'Work', index: '01' },
  { id: 'about', label: 'About', index: '03' },
  { id: 'layanan', label: 'Layanan', index: '05' },
  { id: 'process', label: 'Process', index: '06' },
  { id: 'faq', label: 'FAQ', index: '07' },
  { id: 'contact', label: 'Contact', index: '08' },
] as const;

export const TICKER_ITEMS = [
  'Full Stack Development',
  'UI/UX Engineering',
  'Motion & Interaction',
  'Backend Architecture',
  'AI Integration',
  'Cloud & DevOps',
];

export const TECH_ROW_ONE = [
  'TypeScript',
  'React',
  'Next.js',
  'Node.js',
  'Express',
  'PostgreSQL',
  'Redis',
  'Docker',
];

export const TECH_ROW_TWO = [
  'Tailwind CSS',
  'GSAP',
  'Canvas',
  'WebGL',
  'ClickHouse',
  'Prisma',
  'AWS',
  'GitHub Actions',
];

export type ServiceIcon = 'monitor' | 'server' | 'sparkles' | 'cloud';

export interface Service {
  number: string;
  title: string;
  description: string;
  tags: string[];
  icon: ServiceIcon;
}

export const SERVICES: Service[] = [
  {
    number: '01',
    title: 'Frontend Engineering',
    description:
      'Antarmuka yang terasa cepat, aksesibel, dan hidup. Dari design system sampai animasi mikro yang membuat produk terasa mahal.',
    tags: ['React', 'Next.js', 'TypeScript', 'Tailwind'],
    icon: 'monitor',
  },
  {
    number: '02',
    title: 'Backend & API',
    description:
      'Fondasi yang rapi dan siap tumbuh. Skema data yang masuk akal, API yang terdokumentasi, dan autentikasi yang tidak bikin pusing.',
    tags: ['Node.js', 'Express', 'PostgreSQL', 'Redis'],
    icon: 'server',
  },
  {
    number: '03',
    title: 'Motion & Creative Dev',
    description:
      'Gerakan yang punya alasan. Transisi halaman, WebGL, dan canvas interaktif yang menambah karakter tanpa mengorbankan performa.',
    tags: ['GSAP', 'Canvas', 'WebGL', 'SVG'],
    icon: 'sparkles',
  },
  {
    number: '04',
    title: 'DevOps & Cloud',
    description:
      'Rilis tanpa drama. Pipeline otomatis, container yang ringan, monitoring yang jelas, dan biaya infrastruktur yang tetap waras.',
    tags: ['Docker', 'CI/CD', 'AWS', 'Vercel'],
    icon: 'cloud',
  },
];

export interface ProcessStep {
  number: string;
  title: string;
  meta: string;
  description: string;
}

export const PROCESS_STEPS: ProcessStep[] = [
  {
    number: '01',
    title: 'Discovery',
    meta: 'Brief · Riset · Scope',
    description:
      'Memahami tujuan bisnis, pengguna, dan batasan teknis sebelum menyentuh kode pertama. Semua asumsi dibongkar di sini.',
  },
  {
    number: '02',
    title: 'Design Sprint',
    meta: 'Wireframe · Prototipe · UI',
    description:
      'Menyusun arsitektur informasi, wireframe, dan prototipe interaktif yang bisa langsung diuji sebelum masuk produksi.',
  },
  {
    number: '03',
    title: 'Build & Iterate',
    meta: 'Sprint mingguan · Review · QA',
    description:
      'Pengembangan bertahap dalam siklus pendek, dengan preview yang bisa Anda coba setiap minggu. Tidak ada kejutan di akhir.',
  },
  {
    number: '04',
    title: 'Launch & Evolve',
    meta: 'Deploy · Monitoring · Growth',
    description:
      'Deploy mulus, monitoring, dan iterasi berbasis data setelah produk menyapa pengguna nyata. Rilis bukan garis akhir.',
  },
];

export const ABOUT_STATS = [
  { value: 5, suffix: '+', label: 'Tahun pengalaman', decimals: 0 },
  { value: 42, suffix: '+', label: 'Proyek dirilis', decimals: 0 },
  { value: 18, suffix: '', label: 'Klien & kolaborator', decimals: 0 },
  { value: 99.9, suffix: '%', label: 'Rata-rata uptime', decimals: 1 },
];

export const CURRENTLY = [
  { label: 'Membangun', value: 'Design system monokrom & komponen headless yang bisa dipakai ulang.' },
  { label: 'Mempelajari', value: 'WebGPU, edge rendering, dan arsitektur AI agent.' },
  { label: 'Mendengarkan', value: 'Lo-fi, jazz, dan hujan di jendela.' },
];

export interface Testimonial {
  quote: string;
  name: string;
  role: string;
  company: string;
  projectSlug: string;
  projectTitle: string;
}

// Placeholder — ganti dengan testimoni asli sebelum publikasi.
export const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      'Kami datang dengan ide yang masih berantakan. D4NN membantu memilah mana yang penting, lalu membangunnya lebih cepat dari perkiraan kami.',
    name: 'Alya Prameswari',
    role: 'Co-founder',
    company: 'MONO Goods Co.',
    projectSlug: 'mono-commerce',
    projectTitle: 'MONO Commerce',
  },
  {
    quote:
      'Dashboard yang biasanya butuh setahun untuk terasa matang, di sini sudah terasa tepat sejak sprint pertama. Tim kami akhirnya benar-benar memakai datanya.',
    name: 'Reza Mahendra',
    role: 'Head of Product',
    company: 'Pulse Analytics',
    projectSlug: 'pulse-analytics',
    projectTitle: 'Pulse Analytics',
  },
  {
    quote:
      'Komunikasi jelas, kode rapi, dan hasilnya bukan sekadar cantik. Setelah rilis, tim kami punya alur kerja yang jauh lebih tenang.',
    name: 'Nadia Kusuma',
    role: 'Operations Lead',
    company: 'Ledger',
    projectSlug: 'ledger',
    projectTitle: 'Ledger',
  },
];

export interface ServicePackage {
  number: string;
  name: string;
  tagline: string;
  price: string;
  priceNote: string;
  timeline: string;
  features: string[];
  highlight?: boolean;
}

// Placeholder — sesuaikan paket, harga, dan cakupan dengan penawaran Anda.
export const SERVICE_PACKAGES: ServicePackage[] = [
  {
    number: '01',
    name: 'Landing & Profil',
    tagline: 'Untuk brand yang butuh kehadiran digital yang tajam dan cepat.',
    price: 'Mulai Rp8jt',
    priceNote: 'Sekali bayar',
    timeline: '1–3 minggu',
    features: [
      'Desain custom monokrom yang responsif',
      'Skor performa & aksesibilitas tinggi',
      'SEO dasar + share kit (OG image)',
      'Copywriting terarah',
      '2 putaran revisi',
    ],
  },
  {
    number: '02',
    name: 'Web App & MVP',
    tagline: 'Produk fungsional dengan backend, autentikasi, dan database.',
    price: 'Mulai Rp35jt',
    priceNote: 'Sekali bayar',
    timeline: '6–10 minggu',
    features: [
      'Arsitektur frontend + backend + database',
      'Autentikasi & panel admin',
      'Integrasi API / pembayaran bila perlu',
      'Pipeline deploy & monitoring dasar',
      'Handover kode + dokumentasi',
    ],
    highlight: true,
  },
  {
    number: '03',
    name: 'Full Product / Retainer',
    tagline: 'Pengembangan berkelanjutan untuk produk yang sudah berjalan.',
    price: 'Mulai Rp12jt',
    priceNote: 'Per bulan',
    timeline: 'Bulanan',
    features: [
      'Sprint pengembangan & perbaikan rutin',
      'Pemantauan server, backup, dan keamanan',
      'Prioritas antrean fitur baru',
      'Laporan performa bulanan',
      'Jam konsultasi teknis',
    ],
  },
];
