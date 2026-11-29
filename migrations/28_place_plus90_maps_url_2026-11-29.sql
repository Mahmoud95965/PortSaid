-- Migration 28: set the Google Maps directions link for بلايستيشن +90.
-- The short link (sent by Mahmoud 2026-11-29 20:42 EET) resolves to the
-- Google Maps place at 31.2662662, 32.275065 — the same real location as
-- the place pin corrected in migration 27 (31.266371, 32.275085).
-- PlaceDetail renders place.maps_url as the "الاتجاهات عبر Google Maps"
-- button (fallback is a name search when maps_url is null).

update public.places
set maps_url = 'https://maps.app.goo.gl/kSUvkbN8oBQAJfUH9'
where id = '30000000-0000-0000-0000-000000000199';

-- verify:
-- select id, name_ar, maps_url, latitude, longitude
-- from public.places
-- where id = '30000000-0000-0000-0000-000000000199';
