export type ListItem = { title: string; text: string };

export type Course = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  thumbnail_url: string | null;
  price_agorot: number | null;
  is_published: boolean;
  position: number;
  outcomes: ListItem[];
  benefits: ListItem[];
  audience: ListItem[];
  faqs: ListItem[];
};

export type Lesson = {
  id: string;
  module_id: string;
  title: string;
  description: string;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  position: number;
  is_published: boolean;
  is_free_preview: boolean;
};

export type Module = {
  id: string;
  course_id: string;
  title: string;
  description: string;
  position: number;
  is_published: boolean;
};
export type ModuleWithLessons = Module & { lessons: Lesson[] };

/** Public table of contents, as returned by get_curriculum(). */
export type Curriculum = {
  id: string;
  title: string;
  description: string;
  lessons: { id: string; title: string; duration_seconds: number | null; is_free_preview: boolean }[];
}[];

export type VideoProvider = "bunny" | "youtube" | "vimeo" | "file";
export type LessonVideo = { lesson_id: string; provider: VideoProvider; ref: string; ready: boolean };
export type LessonFile = { id: string; lesson_id: string; name: string; storage_path: string; size_bytes: number };
export type Progress = {
  lesson_id: string;
  position_seconds: number;
  completed_at: string | null;
  updated_at: string;
};

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: "student" | "admin";
  created_at: string;
};

export type Access = {
  id: string;
  user_id: string;
  course_id: string;
  source: "manual" | "purchase";
  granted_at: string;
  revoked_at: string | null;
};

export type GalleryItem = {
  id: string;
  title: string;
  caption: string;
  poster_url: string | null;
  video_url: string | null;
  is_published: boolean;
  position: number;
};
export type Testimonial = {
  id: string;
  author: string;
  role: string;
  quote: string;
  is_published: boolean;
  position: number;
};

export type Settings = {
  brand_name: string;
  logo_url: string | null;
  hero_title: string;
  hero_text: string;
  hooks: ListItem[];
  chat_title: string;
  chat: ListItem[];
  chat_answer: string;
  personal_title: string;
  personal: ListItem[];
  personal_note: string;
  business_title: string;
  business: ListItem[];
  closing_title: string;
  contact_email: string;
  contact_phone: string;
  whatsapp: string;
  instagram_url: string;
  youtube_url: string;
  tiktok_url: string;
  business_details: string;
  terms: string;
  privacy: string;
  refunds: string;
  accessibility: string;
};

/** What a server action reports back to its form. */
export type ActionState = { ok: boolean; message: string } | null;
