-- Sample events from the mockup. Optional: run after the events migration to
-- have something to look at. Dates count from the day you run it, spaced as
-- they were from the mockup's "today" (Oct 11, 2026), so none are over yet.

insert into public.events
  (title, date, start_time, end_time, location, category, host, description, link, status)
values
  ('Initial IDP: How to Get Started', current_date + 3, '12:00', '13:00', 'Online (Zoom)', 'career', 'Office of Postdoctoral Affairs',
   'A walkthrough of the Initial IDP worksheet and how to prepare for your 3-month meeting with your mentor.', 'https://example.com/idp', 'published'),
  ('Tax Basics for International Scholars', current_date + 4, '16:00', '17:00', 'Online', 'international', 'OISS',
   'Which tax forms to file and when, for J-1 and F-1 OPT scholars.', 'https://example.com/tax', 'published'),
  ('Drop-in Meditation', current_date + 5, '12:15', '12:45', 'Central campus', 'wellness', 'Being Well at Yale',
   'A 30-minute guided session. No experience needed.', 'https://example.com/meditation', 'published'),
  ('YPA Fall Mixer', current_date + 9, '17:30', '19:30', 'Science Hill', 'community', 'Yale Postdoc Association',
   'Meet postdocs from other departments. Food provided.', 'https://example.com/mixer', 'published'),
  ('Practicing Leadership: Leading Without Authority', current_date + 11, '15:00', '16:30', 'Central campus', 'career', 'Office of Postdoctoral Affairs',
   'Part of OPA’s fall leadership program. Practice moving projects forward when you aren’t the one in charge.', 'https://example.com/leadership', 'published'),
  ('Academic Job Search: Research Statements', current_date + 17, '12:00', '13:00', 'Online', 'career', 'Office of Career Strategy',
   'What search committees look for, with sample statements.', 'https://example.com/research-statements', 'published'),
  ('YBPA Community Lunch', current_date + 24, '12:00', '13:30', 'Medical campus', 'community', 'Yale Black Postdoc Association',
   'Monthly lunch and conversation. All postdocs welcome.', 'https://example.com/ybpa-lunch', 'published'),
  ('Winter New Postdoc Orientation', current_date + 95, '09:00', '12:00', 'Online and in person', 'orientation', 'Office of Postdoctoral Affairs',
   'For postdocs starting in December or January. Covers benefits, the workbook, and the Initial IDP.', 'https://example.com/orientation', 'published'),
  ('Spring Career Symposium', current_date + 158, '13:00', '17:00', 'Central campus', 'career', 'Office of Postdoctoral Affairs',
   'Panels on academic and non-academic careers.', '', 'draft');
