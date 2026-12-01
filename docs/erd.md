# EduSphere ER Diagram

```mermaid
erDiagram
  USER ||--o{ COURSE : owns
  USER ||--o{ ENROLLMENT : enrolls
  COURSE ||--o{ TOPIC : contains
  TOPIC ||--o{ LESSON : contains
  LESSON ||--o{ LESSON_PREREQUISITE : requires
  LESSON ||--o{ LESSON_PROGRESS : tracks
  COURSE ||--o{ ASSESSMENT : defines
  ASSESSMENT ||--o{ ASSESSMENT_VERSION : versions
  ASSESSMENT_VERSION ||--o{ QUESTION : contains
  QUESTION ||--o{ ANSWER_OPTION : contains
  ASSESSMENT ||--o{ ASSESSMENT_ATTEMPT : receives
  COURSE ||--o{ ASSIGNMENT : defines
  ASSIGNMENT ||--o{ ASSIGNMENT_SUBMISSION : receives
  ASSIGNMENT_SUBMISSION ||--o{ RUBRIC_SCORE : scores
  COURSE ||--o{ CERTIFICATE : issues
```
