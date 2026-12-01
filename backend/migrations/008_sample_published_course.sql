INSERT INTO courses (id,title,description,status,owner_id)
VALUES (
  'edusphere-sample-web-course',
  'Web Development Basics',
  'A beginner-friendly introduction to HTML, CSS, and how browsers display web pages. Includes two short lessons and a quick knowledge check.',
  'PUBLISHED',
  NULL
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO topics (id,course_id,title,"order")
VALUES ('edusphere-sample-web-topic','edusphere-sample-web-course','First Steps on the Web',1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO lessons (id,topic_id,title,content,"order")
VALUES
  ('edusphere-sample-web-lesson-1','edusphere-sample-web-topic','How a Web Page Is Built','A web page is a document that a browser downloads and displays. HTML describes the page content, CSS controls its appearance, and JavaScript can add interactive behavior.',1),
  ('edusphere-sample-web-lesson-2','edusphere-sample-web-topic','HTML and CSS','HTML gives headings, paragraphs, links, and images their structure. CSS adds colors, spacing, and layout. Keeping these responsibilities separate makes pages easier to understand and maintain.',2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO lesson_prerequisites (lesson_id,prerequisite_id)
VALUES ('edusphere-sample-web-lesson-2','edusphere-sample-web-lesson-1')
ON CONFLICT (lesson_id,prerequisite_id) DO NOTHING;

INSERT INTO assessments (id,course_id,title,max_attempts,passing_score)
VALUES ('edusphere-sample-web-assessment','edusphere-sample-web-course','Web Basics Check',3,60)
ON CONFLICT (id) DO NOTHING;

INSERT INTO assessment_versions (id,assessment_id,version)
VALUES ('edusphere-sample-web-assessment-v1','edusphere-sample-web-assessment',1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO questions (id,version_id,text,marks,"order")
VALUES ('edusphere-sample-web-question-1','edusphere-sample-web-assessment-v1','Which technology provides the structure of a web page?',1,1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO answer_options (id,question_id,text,is_correct)
VALUES
  ('edusphere-sample-web-option-html','edusphere-sample-web-question-1','HTML',true),
  ('edusphere-sample-web-option-css','edusphere-sample-web-question-1','CSS',false)
ON CONFLICT (id) DO NOTHING;
