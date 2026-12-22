-- Sales copy of the home page, editable in the admin area.
-- Lists hold {"title": "...", "text": "..."}. An empty list hides its section.
alter table public.site_settings
  add column hooks jsonb not null default '[]' check (jsonb_typeof(hooks) = 'array'),
  add column chat_title text not null default '',
  add column chat jsonb not null default '[]' check (jsonb_typeof(chat) = 'array'),
  add column chat_answer text not null default '',
  add column personal_title text not null default '',
  add column personal jsonb not null default '[]' check (jsonb_typeof(personal) = 'array'),
  add column personal_note text not null default '',
  add column business_title text not null default '',
  add column business jsonb not null default '[]' check (jsonb_typeof(business) = 'array'),
  add column closing_title text not null default '';
