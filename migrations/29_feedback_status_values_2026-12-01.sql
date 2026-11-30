-- Migration 29: feedback status values — align the DB CHECK with the admin UI/API
-- 2026-12-01
--
-- المشكلة: جدول feedback اتعمل بقيد CHECK بيسمح بالحالات القديمة بس
-- ('new' | 'read' | 'done')، بينما صفحة المسؤول والـ API بيستخدموا
-- ('new' | 'in_progress' | 'resolved'). نتيجة كده أي تغيير حالة من
-- صفحة المسؤول لـ "قيد المعالجة" أو "تمت المعالجة" كان بيفشل في قاعدة
-- البيانات (check violation) والـ API بيرجع 500 "تعذر تحديث الحالة"،
-- وكل الرسائل فضلت 'new'. الإصلاح: توحيد القيد مع قيم الواجهة.
-- كل الصفوف الحالية 'new' — صالحة في القيدين، فمفيش بيانات محتاجة تعديل.
ALTER TABLE public.feedback DROP CONSTRAINT IF EXISTS feedback_status_check;
ALTER TABLE public.feedback
  ADD CONSTRAINT feedback_status_check
  CHECK (status IN ('new', 'in_progress', 'resolved'));
