CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own roles readable" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.assign_owner_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF lower(NEW.email) = 'kingjahid0786@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created_admin AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.assign_owner_admin();

CREATE TABLE public.titles (
  slug text PRIMARY KEY,
  data jsonb NOT NULL,
  hidden boolean NOT NULL DEFAULT false,
  clicks integer NOT NULL DEFAULT 0,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.titles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.titles TO authenticated;
GRANT ALL ON public.titles TO service_role;
ALTER TABLE public.titles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public sees visible titles" ON public.titles FOR SELECT TO anon, authenticated USING (hidden = false OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin insert titles" ON public.titles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin update titles" ON public.titles FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin delete titles" ON public.titles FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.bump_click(_slug text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.titles SET clicks = clicks + 1 WHERE slug = _slug AND hidden = false
$$;
GRANT EXECUTE ON FUNCTION public.bump_click(text) TO anon, authenticated;

CREATE TABLE public.site_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_settings TO anon;
GRANT SELECT, INSERT, UPDATE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "settings public read" ON public.site_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin insert settings" ON public.site_settings FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin update settings" ON public.site_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.site_settings (id, data) VALUES (1, '{"telegram":"https://t.me/movietub4u","notice":"","noticeOn":false,"socials":{},"ads":{"adsense":"","slots":{"top":{"on":false,"code":""},"middle":{"on":false,"code":""},"download":{"on":false,"code":""}}},"seo":{}}'::jsonb);

CREATE TABLE public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  label text NOT NULL DEFAULT '',
  key text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.api_keys TO authenticated;
GRANT ALL ON public.api_keys TO service_role;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin manages api keys" ON public.api_keys FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'request',
  title text NOT NULL,
  message text NOT NULL DEFAULT '',
  contact text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT req_len CHECK (char_length(title) BETWEEN 1 AND 200 AND char_length(message) <= 1000 AND char_length(contact) <= 200 AND kind IN ('request','broken'))
);
GRANT INSERT ON public.requests TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.requests TO authenticated;
GRANT ALL ON public.requests TO service_role;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone can send request" ON public.requests FOR INSERT TO anon, authenticated WITH CHECK (status = 'open');
CREATE POLICY "admin reads requests" ON public.requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin updates requests" ON public.requests FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin deletes requests" ON public.requests FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.titles (slug, data, sort) VALUES
('midnight-harbor-2026', '{"slug":"midnight-harbor-2026","t":"Midnight Harbor","y":2026,"type":"Movie","genres":["Action","Crime"],"lang":"Hindi","dur":"2h 38m","cast":"Arjun Mehra, Kavya Rao, Vikram Sethi","director":"Rohan Kapoor","rating":8.1,"ott":"Netflix","release":"14 Feb 2026","desc":"A smuggler who inherits his father''s port empire is pulled into a war of revenge, loyalty and power along the Mumbai docks.","c":["#8a1020","#16090c"],"watch":[["Official Trailer","https://www.youtube.com"]],"featured":true,"trending":true}'::jsonb, 0),
('paper-kingdoms-s01', '{"slug":"paper-kingdoms-s01","t":"Paper Kingdoms","y":2026,"type":"Series","genres":["Drama"],"lang":"Hindi","dur":"8 Episodes","cast":"Neha Iyer, Samar Khanna","director":"Ishita Bose","rating":7.8,"ott":"Prime Video","release":"2 Jan 2026","desc":"Two rival families fight for control of a dying newspaper empire while a young reporter digs up their secrets.","c":["#0f4c7a","#0a1622"],"watch":[["Official Trailer","https://www.youtube.com"]],"featured":true,"trending":true}'::jsonb, 1),
('bhairavi-devi-2026', '{"slug":"bhairavi-devi-2026","t":"Bhairavi Devi","y":2026,"type":"Movie","genres":["Horror","Mystery"],"lang":"Telugu","dur":"2h 05m","cast":"Lakshmi Varma, Karthik Reddy","director":"Sai Prasad","rating":7.2,"ott":"JioHotstar","release":"28 Mar 2026","desc":"An ancient temple in a remote village awakens something that was never meant to be disturbed.","c":["#5b1a7a","#12081a"],"watch":[["Official Trailer","https://www.youtube.com"]],"trending":true}'::jsonb, 2),
('the-last-station-2025', '{"slug":"the-last-station-2025","t":"The Last Station","y":2025,"type":"Movie","genres":["Sci-Fi","Drama"],"lang":"English","dur":"1h 54m","cast":"Maya Chen, Daniel Okoro","director":"Lena Fischer","rating":7.6,"ott":"Prime Video","release":"19 Nov 2025","desc":"The final crew on a failing space outpost has one shuttle left and must decide who goes home.","c":["#1c6b5a","#071a16"],"watch":[["Official Trailer","https://www.youtube.com"]],"featured":true}'::jsonb, 3),
('eyes-s01', '{"slug":"eyes-s01","t":"Eyes","y":2026,"type":"Series","genres":["Thriller","Crime"],"lang":"Hindi","dur":"6 Episodes","cast":"Rahul Bhatia, Sana Mirza","director":"Kunal Sen","rating":8.4,"ott":"Netflix","release":"6 Mar 2026","desc":"A city-wide camera network records a murder nobody reported, and one analyst refuses to look away.","c":["#8a5a00","#1d1303"],"watch":[["Official Trailer","https://www.youtube.com"]],"trending":true}'::jsonb, 4),
('meri-girlfriend-da-viyaah-2026', '{"slug":"meri-girlfriend-da-viyaah-2026","t":"Meri Girlfriend Da Viyaah","y":2026,"type":"Movie","genres":["Comedy","Romance"],"lang":"Punjabi","dur":"2h 10m","cast":"Gurpreet Sandhu, Simran Kaur","director":"Jassi Gill","rating":6.9,"ott":"Chaupal","release":"11 Apr 2026","desc":"A wedding planner has three days to organise the wedding of the one person she never got over.","c":["#b5451b","#250e06"],"watch":[["Official Trailer","https://www.youtube.com"]]}'::jsonb, 5),
('kaal-chakra-2025', '{"slug":"kaal-chakra-2025","t":"Kaal Chakra","y":2025,"type":"Movie","genres":["Action","Thriller"],"lang":"Tamil","dur":"2h 44m","cast":"Surya Prakash, Anjali Menon","director":"Vetri Maaran","rating":8.3,"ott":"Sun NXT","release":"31 Oct 2025","desc":"A retired cop is dragged back for one last case that loops him through the worst night of his life.","c":["#6b2a0f","#170a05"],"watch":[["Official Trailer","https://www.youtube.com"]],"trending":true}'::jsonb, 6),
('monsoon-letters-2025', '{"slug":"monsoon-letters-2025","t":"Monsoon Letters","y":2025,"type":"Movie","genres":["Romance","Drama"],"lang":"Malayalam","dur":"2h 12m","cast":"Nivin Thomas, Aditi Nair","director":"Anjali Das","rating":7.9,"ott":"JioHotstar","release":"8 Aug 2025","desc":"Letters found in a flooded Kerala post office reunite two strangers across thirty years.","c":["#21507a","#0a1520"],"watch":[["Official Trailer","https://www.youtube.com"]]}'::jsonb, 7),
('ghost-protocol-unit-s02', '{"slug":"ghost-protocol-unit-s02","t":"Unit Zero","y":2026,"type":"Series","genres":["Action","Thriller"],"lang":"Hindi","dur":"10 Episodes","cast":"Aditya Roy, Mira Kapoor","director":"Neeraj Pande","rating":7.5,"ott":"SonyLIV","release":"20 Feb 2026","desc":"An off-books intelligence unit races to stop a cyber attack that could black out every Indian metro.","c":["#29323d","#0b0d10"],"watch":[["Official Trailer","https://www.youtube.com"]],"trending":true}'::jsonb, 8),
('lallu-ki-dukaan-2026', '{"slug":"lallu-ki-dukaan-2026","t":"Lallu Ki Dukaan","y":2026,"type":"Movie","genres":["Comedy","Family"],"lang":"Hindi","dur":"2h 01m","cast":"Pankaj Mishra, Ritu Sharma","director":"Amar Kaushik","rating":7.1,"ott":"ZEE5","release":"17 Jan 2026","desc":"A small-town shopkeeper accidentally becomes a viral star and has to keep the act going.","c":["#7a6a12","#1a1604"],"watch":[["Official Trailer","https://www.youtube.com"]]}'::jsonb, 9),
('red-sand-2025', '{"slug":"red-sand-2025","t":"Red Sand","y":2025,"type":"Movie","genres":["Action","Drama"],"lang":"Kannada","dur":"2h 36m","cast":"Yash Gowda, Rachana Shetty","director":"Prashanth Raj","rating":7.7,"ott":"Prime Video","release":"5 Dec 2025","desc":"A mine worker rises against the syndicate that buried his village under red dust.","c":["#9a2f12","#200a04"],"watch":[["Official Trailer","https://www.youtube.com"]]}'::jsonb, 10),
('quiet-house-s01', '{"slug":"quiet-house-s01","t":"The Quiet House","y":2025,"type":"Series","genres":["Horror","Mystery"],"lang":"English","dur":"7 Episodes","cast":"Emma Hart, Lucas Reid","director":"Mara Quinn","rating":7.4,"ott":"Netflix","release":"24 Oct 2025","desc":"A family moves into a silent countryside home where every sound has a price.","c":["#3a2a4a","#0d0911"],"watch":[["Official Trailer","https://www.youtube.com"]]}'::jsonb, 11),
('solo-leveling', '{"slug":"solo-leveling","t":"Solo Leveling","y":2024,"type":"Anime","genres":["Action","Fantasy"],"lang":"Japanese","dur":"25 Episodes","seasons":"2 Seasons","cast":"Taito Ban, Genta Nakamura","director":"Shunsuke Nakashige","rating":8.3,"ott":"Crunchyroll","release":"7 Jan 2024","desc":"The world''s weakest hunter gains a mysterious power that lets him level up without limit.","c":["#1d3a8a","#070b1c"],"watch":[["Official Trailer","https://www.youtube.com"]],"audio":"Hindi Dubbed","quality":"1080p","trending":true,"featured":true}'::jsonb, 12),
('demon-slayer', '{"slug":"demon-slayer","t":"Demon Slayer","y":2019,"type":"Anime","genres":["Action","Fantasy"],"lang":"Japanese","dur":"63 Episodes","seasons":"4 Seasons","cast":"Natsuki Hanae, Akari Kito","director":"Haruo Sotozaki","rating":8.6,"ott":"Crunchyroll","release":"6 Apr 2019","desc":"Tanjiro becomes a demon slayer to avenge his family and cure his sister Nezuko.","c":["#7a1030","#14060a"],"watch":[["Official Trailer","https://www.youtube.com"]],"audio":"Hindi Dubbed","quality":"1080p","trending":true}'::jsonb, 13),
('jujutsu-kaisen', '{"slug":"jujutsu-kaisen","t":"Jujutsu Kaisen","y":2020,"type":"Anime","genres":["Action","Horror"],"lang":"Japanese","dur":"47 Episodes","seasons":"2 Seasons","cast":"Junya Enoki, Yuichi Nakamura","director":"Sunghoo Park","rating":8.5,"ott":"Crunchyroll","release":"3 Oct 2020","desc":"A student swallows a cursed finger and joins a secret school of sorcerers.","c":["#3a1a6b","#0c0718"],"watch":[["Official Trailer","https://www.youtube.com"]],"audio":"Dual Audio","quality":"1080p","trending":true}'::jsonb, 14),
('attack-on-titan', '{"slug":"attack-on-titan","t":"Attack on Titan","y":2013,"type":"Anime","genres":["Action","Drama"],"lang":"Japanese","dur":"94 Episodes","seasons":"4 Seasons","cast":"Yuki Kaji, Yui Ishikawa","director":"Tetsuro Araki","rating":9.1,"ott":"Netflix","release":"7 Apr 2013","desc":"Humanity lives behind walls to survive giant Titans, until the walls fall.","c":["#5a3a1a","#140c05"],"watch":[["Official Trailer","https://www.youtube.com"]],"audio":"Subbed","quality":"1080p"}'::jsonb, 15),
('one-piece', '{"slug":"one-piece","t":"One Piece","y":1999,"type":"Anime","genres":["Action","Comedy"],"lang":"Japanese","dur":"1100+ Episodes","seasons":"20+ Arcs","cast":"Mayumi Tanaka, Kazuya Nakai","director":"Eiichiro Oda","rating":9,"ott":"Netflix","release":"20 Oct 1999","desc":"Monkey D. Luffy sails the seas with his crew to find the legendary One Piece treasure.","c":["#b5451b","#200a04"],"watch":[["Official Trailer","https://www.youtube.com"]],"audio":"Hindi Dubbed","quality":"1080p"}'::jsonb, 16),
('doraemon-movie-2026', '{"slug":"doraemon-movie-2026","t":"Doraemon: Nobita''s Art World","y":2026,"type":"Anime","genres":["Family","Comedy"],"lang":"Japanese","dur":"1h 50m","cast":"Wasabi Mizuta, Megumi Ohara","director":"Yukiyo Teramoto","rating":7.3,"ott":"JioHotstar","release":"Coming Soon","desc":"Nobita and Doraemon step inside a painting and discover a hidden kingdom.","c":["#1a6b9a","#06121c"],"watch":[["Official Trailer","https://www.youtube.com"]],"audio":"Hindi Dubbed","upcoming":true}'::jsonb, 17),
('raakh-2026', '{"slug":"raakh-2026","t":"Raakh","y":2026,"type":"Movie","genres":["Action","Thriller"],"lang":"Hindi","dur":"2h 30m","cast":"Ranveer Malhotra, Tara Joshi","director":"Kabir Anand","rating":0,"ott":"Theatres","release":"Coming Soon","desc":"A fire-fighter uncovers the arson ring that burned his city.","c":["#8a3010","#180804"],"watch":[["Official Teaser","https://www.youtube.com"]],"upcoming":true}'::jsonb, 18)
ON CONFLICT (slug) DO NOTHING;