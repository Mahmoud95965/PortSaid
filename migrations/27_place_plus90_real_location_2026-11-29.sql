-- Migration 27: correct the +90 place pin to its real location
-- Mahmoud sent the real location 2026-11-29 (WhatsApp, 15:53 EET) and confirmed
-- it is بلايستيشن +90. The pin was provisional on the التعاونيات service stop
-- (31.248, 32.281, migration 24). Real coordinates: 31.266371, 32.275085
-- (reverse-geocodes to حي المناخ near شارع بدر, Port Said).
-- Only latitude/longitude change; area/description text (from Karim Atef)
-- is left as-is.

UPDATE public.places
SET latitude = 31.266371,
    longitude = 32.275085
WHERE id = '30000000-0000-0000-0000-000000000199';
