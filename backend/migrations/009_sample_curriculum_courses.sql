INSERT INTO courses (id,title,description,status,owner_id)
VALUES
  ('edusphere-sample-python-course','Python Programming Fundamentals','Learn Python variables, decisions, and loops through short beginner lessons.','PUBLISHED',NULL),
  ('edusphere-sample-sql-course','SQL and Database Essentials','Explore relational tables and practice reading data with basic SQL queries.','PUBLISHED',NULL),
  ('edusphere-sample-javascript-course','JavaScript for Interactive Web Pages','Learn JavaScript fundamentals and use browser events to make pages interactive.','PUBLISHED',NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO topics (id,course_id,title,"order")
VALUES
  ('edusphere-sample-python-topic','edusphere-sample-python-course','Core Python Skills',1),
  ('edusphere-sample-sql-topic','edusphere-sample-sql-course','Working with Data',1),
  ('edusphere-sample-javascript-topic','edusphere-sample-javascript-course','JavaScript in the Browser',1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO lessons (id,topic_id,title,content,"order")
VALUES
  ('edusphere-sample-python-lesson-1','edusphere-sample-python-topic','Values and Variables','Variables give names to values such as text, numbers, and true-or-false data. Python can infer the value type, so start by assigning a value and using it in an expression.',1),
  ('edusphere-sample-python-lesson-2','edusphere-sample-python-topic','Decisions and Loops','Use if and else to choose which code runs. Use for or while loops to repeat work, and keep each loop easy to follow with a clear stopping condition.',2),
  ('edusphere-sample-sql-lesson-1','edusphere-sample-sql-topic','Tables and Relationships','A relational database stores records in tables. A primary key identifies a row, while a foreign key connects related rows across tables.',1),
  ('edusphere-sample-sql-lesson-2','edusphere-sample-sql-topic','Querying with SELECT','Use SELECT to choose columns, FROM to name a table, and WHERE to filter rows. ORDER BY sorts the results for easier inspection.',2),
  ('edusphere-sample-javascript-lesson-1','edusphere-sample-javascript-topic','Values and Functions','JavaScript uses values and variables to represent application state. Functions group reusable actions and can receive input through parameters.',1),
  ('edusphere-sample-javascript-lesson-2','edusphere-sample-javascript-topic','Responding to Events','Browsers emit events when people interact with a page. An event listener can respond to a button click and update the page without reloading it.',2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO lesson_prerequisites (lesson_id,prerequisite_id)
VALUES
  ('edusphere-sample-python-lesson-2','edusphere-sample-python-lesson-1'),
  ('edusphere-sample-sql-lesson-2','edusphere-sample-sql-lesson-1'),
  ('edusphere-sample-javascript-lesson-2','edusphere-sample-javascript-lesson-1')
ON CONFLICT (lesson_id,prerequisite_id) DO NOTHING;
