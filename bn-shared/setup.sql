-- بيناتنا: الصقي هاد كله في Supabase ← SQL Editor ← Run (مرة وحدة بس)

create table if not exists docs (
  path text primary key,
  col text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);
create index if not exists docs_col on docs(col);

alter table docs enable row level security;
drop policy if exists "open" on docs;
create policy "open" on docs for all to anon using (true) with check (true);

-- تحديث فوري بين الصفحتين
do $$ begin
  alter publication supabase_realtime add table docs;
exception when others then null; end $$;

-- مكان للصور والتسجيلات
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;
drop policy if exists "media read" on storage.objects;
drop policy if exists "media upload" on storage.objects;
create policy "media read"   on storage.objects for select to anon using (bucket_id = 'media');
create policy "media upload" on storage.objects for insert to anon with check (bucket_id = 'media');

-- الرسائل والأغاني والنصوص الأولى (ما بتمحي إشي موجود)
insert into docs (path, col, id, data) values
('messages/j01','messages','j01','{"cat": "jar", "text": "ضحكتك بتصلّح أيام كاملة.", "at": "2026-12-04T13:00:59Z"}'::jsonb),
('messages/j02','messages','j02','{"cat": "jar", "text": "إنتِ أشطر بكثير من اللي بتفكري فيه.", "at": "2026-12-04T13:00:58Z"}'::jsonb),
('messages/j03','messages','j03','{"cat": "jar", "text": "مش لازم تكوني قوية كل الوقت، أنا هون.", "at": "2026-12-04T13:00:57Z"}'::jsonb),
('messages/j04','messages','j04','{"cat": "jar", "text": "أنا محظوظة إنك صاحبتي.", "at": "2026-12-04T13:00:56Z"}'::jsonb),
('messages/j05','messages','j05','{"cat": "jar", "text": "كل إشي صعب هسا رح يصير قصة نضحك عليها بعدين.", "at": "2026-12-04T13:00:55Z"}'::jsonb),
('messages/j06','messages','j06','{"cat": "jar", "text": "بتعرفي إنك بتخلّي الناس حواليكي يرتاحوا؟", "at": "2026-12-04T13:00:54Z"}'::jsonb),
('messages/j07','messages','j07','{"cat": "jar", "text": "خطوة صغيرة اليوم بتكفي.", "at": "2026-12-04T13:00:53Z"}'::jsonb),
('messages/j08','messages','j08','{"cat": "jar", "text": "إنتِ مش متأخرة، إنتِ ماشية بوقتك.", "at": "2026-12-04T13:00:52Z"}'::jsonb),
('messages/j09','messages','j09','{"cat": "jar", "text": "لو بتشوفي حالك زي ما أنا بشوفك، كنتِ رح تنبسطي كثير.", "at": "2026-12-04T13:00:51Z"}'::jsonb),
('messages/j10','messages','j10','{"cat": "jar", "text": "فخورة فيكِ، حتى بالأيام اللي بتحسي فيها إنك ما عملتِ إشي.", "at": "2026-12-04T13:00:50Z"}'::jsonb),
('messages/j11','messages','j11','{"cat": "jar", "text": "اشربي مي، خدي نفس، وارجعيلي بابتسامة.", "at": "2026-12-04T13:00:49Z"}'::jsonb),
('messages/j12','messages','j12','{"cat": "jar", "text": "قلبك الطيب مش ضعف، هو أحلى إشي فيكِ.", "at": "2026-12-04T13:00:48Z"}'::jsonb),
('messages/j13','messages','j13','{"cat": "jar", "text": "إنتِ كفاية، زي ما إنتِ.", "at": "2026-12-04T13:00:47Z"}'::jsonb),
('messages/j14','messages','j14','{"cat": "jar", "text": "الأيام الحلوة جاية، وأنا رح أكون معك فيها.", "at": "2026-12-04T13:00:46Z"}'::jsonb),
('messages/j15','messages','j15','{"cat": "jar", "text": "مسموحلك ترتاحي بدون ما تحسي بذنب.", "at": "2026-12-04T13:00:45Z"}'::jsonb),
('messages/j16','messages','j16','{"cat": "jar", "text": "بحب كيف بتحكي عن الأشياء اللي بتحبيها.", "at": "2026-12-04T13:00:44Z"}'::jsonb),
('messages/j17','messages','j17','{"cat": "jar", "text": "إنتِ أقوى من هاد اليوم.", "at": "2026-12-04T13:00:43Z"}'::jsonb),
('messages/j18','messages','j18','{"cat": "jar", "text": "تذكّري: في حدا بيفكر فيكِ هسا.", "at": "2026-12-04T13:00:42Z"}'::jsonb),
('messages/j19','messages','j19','{"cat": "jar", "text": "مش لازم تعرفي كل الأجوبة اليوم.", "at": "2026-12-04T13:00:41Z"}'::jsonb),
('messages/j20','messages','j20','{"cat": "jar", "text": "مهما صار، إحنا مع بعض.", "at": "2026-12-04T13:00:40Z"}'::jsonb),
('messages/m01','messages','m01','{"cat": "tired", "text": "مش لازم تكوني قوية كل الوقت. ارتاحي، أنا هون.", "at": "2026-12-04T13:00:39Z"}'::jsonb),
('messages/m02','messages','m02','{"cat": "tired", "text": "اليوم ثقيل، بس إنتِ مش لحالك فيه. اشربي مي وغمّضي عيونك شوي.", "at": "2026-12-04T13:00:38Z"}'::jsonb),
('messages/m03','messages','m03','{"cat": "notenough", "text": "إنتِ اللي بتلاحظي إذا حدا زعلان قبل ما يحكي. هاد مش إشي عادي.", "at": "2026-12-04T13:00:37Z"}'::jsonb),
('messages/m04','messages','m04','{"cat": "notenough", "text": "لما بتحكي عن إشي بتحبيه، عيونك بتلمع. إنتِ كفاية وزيادة.", "at": "2026-12-04T13:00:36Z"}'::jsonb),
('messages/m05','messages','m05','{"cat": "laugh", "text": "كل مرة بنقول «اليوم رح ننام بكير»… وبنعرف الثنتين كيف بتخلص.", "at": "2026-12-04T13:00:35Z"}'::jsonb),
('messages/m06','messages','m06','{"cat": "miss", "text": "وأنا كمان. قريب بنشوف بعض.", "at": "2026-12-04T13:00:34Z"}'::jsonb),
('messages/m07','messages','m07','{"cat": "miss", "text": "حتى وإحنا بعاد، إنتِ ببالي.", "at": "2026-12-04T13:00:33Z"}'::jsonb),
('messages/m08','messages','m08','{"cat": "excited", "text": "رح نعمل أحلى يوم.", "at": "2026-12-04T13:00:32Z"}'::jsonb),
('messages/m09','messages','m09','{"cat": "needyou", "text": "أنا هون. شو ما كان، مش لحالك.", "at": "2026-12-04T13:00:31Z"}'::jsonb),
('messages/m10','messages','m10','{"cat": "calm", "text": "كل إشي رح يمرّ. خدي نفس، وخلّي الباقي لبكرا.", "at": "2026-12-04T13:00:30Z"}'::jsonb),
('messages/m11','messages','m11','{"cat": "happy", "text": "يااا! قلتلك إشي حلو رح يصير.", "at": "2026-12-04T13:00:29Z"}'::jsonb),
('messages/m12','messages','m12','{"cat": "happy", "text": "فرحتك بتفرّحني أكثر منك.", "at": "2026-12-04T13:00:28Z"}'::jsonb),
('songs/s01','songs','s01','{"title": "Here Comes The Sun", "artist": "The Beatles", "url": "https://www.youtube.com/results?search_query=Here%20Comes%20The%20Sun%20The%20Beatles", "at": "2026-12-04T13:59:00Z"}'::jsonb),
('songs/s02','songs','s02','{"title": "Lovely Day", "artist": "Bill Withers", "url": "https://www.youtube.com/results?search_query=Lovely%20Day%20Bill%20Withers", "at": "2026-12-04T13:58:00Z"}'::jsonb),
('songs/s03','songs','s03','{"title": "Three Little Birds", "artist": "Bob Marley", "url": "https://www.youtube.com/results?search_query=Three%20Little%20Birds%20Bob%20Marley", "at": "2026-12-04T13:57:00Z"}'::jsonb),
('songs/s04','songs','s04','{"title": "Walking on Sunshine", "artist": "Katrina and the Waves", "url": "https://www.youtube.com/results?search_query=Walking%20on%20Sunshine%20Katrina%20and%20the%20Waves", "at": "2026-12-04T13:56:00Z"}'::jsonb),
('songs/s05','songs','s05','{"title": "Count on Me", "artist": "Bruno Mars", "url": "https://www.youtube.com/results?search_query=Count%20on%20Me%20Bruno%20Mars", "at": "2026-12-04T13:55:00Z"}'::jsonb),
('songs/s06','songs','s06','{"title": "Put Your Records On", "artist": "Corinne Bailey Rae", "url": "https://www.youtube.com/results?search_query=Put%20Your%20Records%20On%20Corinne%20Bailey%20Rae", "at": "2026-12-04T13:54:00Z"}'::jsonb),
('songs/s07','songs','s07','{"title": "Unwritten", "artist": "Natasha Bedingfield", "url": "https://www.youtube.com/results?search_query=Unwritten%20Natasha%20Bedingfield", "at": "2026-12-04T13:53:00Z"}'::jsonb),
('songs/s08','songs','s08','{"title": "Good Days", "artist": "SZA", "url": "https://www.youtube.com/results?search_query=Good%20Days%20SZA", "at": "2026-12-04T13:52:00Z"}'::jsonb),
('songs/s09','songs','s09','{"title": "Rise Up", "artist": "Andra Day", "url": "https://www.youtube.com/results?search_query=Rise%20Up%20Andra%20Day", "at": "2026-12-04T13:51:00Z"}'::jsonb),
('songs/s10','songs','s10','{"title": "Don''t Stop Me Now", "artist": "Queen", "url": "https://www.youtube.com/results?search_query=Don%27t%20Stop%20Me%20Now%20Queen", "at": "2026-12-04T13:50:00Z"}'::jsonb),
('songs/s11','songs','s11','{"title": "علّي صوتك بالغنا", "artist": "محمد منير", "url": "https://www.youtube.com/results?search_query=%D8%B9%D9%84%D9%91%D9%8A%20%D8%B5%D9%88%D8%AA%D9%83%20%D8%A8%D8%A7%D9%84%D8%BA%D9%86%D8%A7%20%D9%85%D8%AD%D9%85%D8%AF%20%D9%85%D9%86%D9%8A%D8%B1", "at": "2026-12-04T13:49:00Z"}'::jsonb),
('songs/s12','songs','s12','{"title": "عهدير البوسطة", "artist": "فيروز", "url": "https://www.youtube.com/results?search_query=%D8%B9%D9%87%D8%AF%D9%8A%D8%B1%20%D8%A7%D9%84%D8%A8%D9%88%D8%B3%D8%B7%D8%A9%20%D9%81%D9%8A%D8%B1%D9%88%D8%B2", "at": "2026-12-04T13:48:00Z"}'::jsonb),
('songs/s13','songs','s13','{"title": "3 دقات", "artist": "أبو ويسرا", "url": "https://www.youtube.com/results?search_query=3%20%D8%AF%D9%82%D8%A7%D8%AA%20%D8%A3%D8%A8%D9%88%20%D9%88%D9%8A%D8%B3%D8%B1%D8%A7", "at": "2026-12-04T13:47:00Z"}'::jsonb),
('songs/s14','songs','s14','{"title": "Golden", "artist": "Harry Styles", "url": "https://www.youtube.com/results?search_query=Golden%20Harry%20Styles", "at": "2026-12-04T13:46:00Z"}'::jsonb),
('site/settings','site','settings','{"brand": "بيناتنا", "herName": "قمر", "greeting": "أهلًا يا {name}", "today": "مبسوطة إنك هون", "signature": "صديقتك", "mainQ": "كيف قلبك هسا؟", "mainSub": "اختاري شو حاسة", "proud": "عملت إشي بفتخر فيه", "jar": "جرّة رسائل", "songs": "أغاني إلك", "stars": "نجومي", "moods": {"tired": "أنا تعبانة", "notenough": "حاسة حالي مش كفاية", "laugh": "بدّي أضحك", "miss": "مشتاقة", "excited": "بدّي أتحمّس", "needyou": "محتاجتك هسا", "calm": "بدّي أهدى", "happy": "صار معي إشي حلو!", "free": "مساحة حرة"}}'::jsonb),
('look/state','look','state','{"bg": "lemon", "her": [], "me": []}'::jsonb)
on conflict (path) do nothing;

-- صلاحيات صريحة (مشاريع Supabase الجديدة ما بتعطيها لحالها)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.docs to anon, authenticated;
