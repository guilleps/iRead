# Database Schema — iRead

MySQL database schema for `iread-back`.

## Entity-Relationship Diagram

```mermaid
erDiagram
    ROLE ||--o{ TEACHER : "assigned to"
    TEACHER ||--o{ ACCOUNT_TOKEN : "receives"
    TEACHER ||--o{ MEDIA_FILE : "uploads"
    MEDIA_FILE |o--o{ TEACHER : "profile photo"
    TEACHER ||--o{ STORY : "creates"
    MEDIA_FILE |o--o{ STORY : "cover"
    STORY ||--|{ QUESTION : "contains 2..20"
    MEDIA_FILE |o--o{ QUESTION : "scene"
    QUESTION ||--|{ ANSWER_OPTION : "has 2..10"
    QUESTION ||--o{ VOCABULARY_ENTRY : "helps 0..10"
    STORY ||--o{ STUDENT_ATTEMPT : "receives"
    STUDENT_ATTEMPT ||--o{ STUDENT_ANSWER : "answers"
    QUESTION ||--o{ STUDENT_ANSWER : "question"
    ANSWER_OPTION |o--o{ STUDENT_ANSWER : "chosen"
    STUDENT_ATTEMPT ||--o{ CONSULTED_WORD : "looks up"

    ROLE {
        bigint id PK
        varchar role_name UK "USER | ADMIN"
    }

    TEACHER {
        bigint id PK
        varchar name "50"
        varchar surname "50"
        varchar email UK "100"
        varchar password_hash "100"
        varchar institution "120, NULL if independent"
        bit independent
        bigint photo_media_id FK "NULL"
        datetime terms_accepted_at
        bit newsletter
        bit enabled "false until email is confirmed"
        bigint role_id FK
        datetime created_at
        datetime updated_at
    }

    ACCOUNT_TOKEN {
        bigint id PK
        bigint teacher_id FK
        varchar purpose "EMAIL_CONFIRMATION"
        varchar token_hash UK "SHA-256"
        datetime created_at
        datetime expires_at
        datetime used_at "NULL = unused"
    }

    MEDIA_FILE {
        bigint id PK
        bigint teacher_id FK
        varchar kind "IMAGE | VIDEO"
        varchar storage_key UK "100"
        varchar url "500"
        varchar mime_type "50"
        bigint size_bytes
        datetime created_at
    }

    STORY {
        bigint id PK
        bigint teacher_id FK
        varchar title "60"
        varchar mode "IMAGES | VIDEOS"
        bigint cover_media_id FK "NULL = default image"
        varchar access_code UK "7 digits, NULL = no session yet"
        bit active
        datetime started_at "NULL = not started"
        datetime closes_at
        datetime created_at
        datetime updated_at
    }

    QUESTION {
        bigint id PK
        bigint story_id FK
        int position
        varchar question_text "500"
        bigint media_id FK "NULL"
    }

    ANSWER_OPTION {
        bigint id PK
        bigint question_id FK
        int position
        varchar text "255"
        bit correct
    }

    VOCABULARY_ENTRY {
        bigint id PK
        bigint question_id FK
        varchar word "100"
        varchar meaning "500"
    }

    STUDENT_ATTEMPT {
        bigint id PK
        bigint story_id FK
        varchar student_name "60"
        int correct_count
        decimal score "4,1 - scale 0..20"
        bit time_up
        datetime joined_at
        datetime last_seen_at
        datetime started_at "NULL = in waiting room"
        datetime finished_at "NULL = not finished"
    }

    STUDENT_ANSWER {
        bigint id PK
        bigint attempt_id FK
        bigint question_id FK
        bigint option_id FK "NULL = unanswered"
        bit correct
    }

    CONSULTED_WORD {
        bigint id PK
        bigint attempt_id FK
        varchar word "100"
        int times
    }
```

Legend: `||--o{` one to many · `||--|{` one to one-or-more · `|o--o{` zero-or-one to many.
Quoted numbers are the maximum `VARCHAR` length.

## Key Constraints and Rules

| Table | Rule |
|---|---|
| `story` | `access_code` is unique across all stories. A new one is generated for each session. The status (`NOT_STARTED`, `WAITING`, `OPEN`, `CLOSED`) is not stored: it is derived from `access_code`, `started_at`, `active` and `closes_at`. |
| `question`, `answer_option` | `position` sets the order. The limits of 2–20 questions and 2–10 options are validated by the API, not by the database. |
| `student_answer` | `UNIQUE (attempt_id, question_id)`: one answer per question. |
| `student_attempt` | The score is calculated on the server when the attempt finishes. If the story closes first, pending questions are saved with `option_id` NULL. At most `app.students.max-per-story` (100) active attempts per story (waiting with a recent heartbeat, or answering), validated by the API. |
| `account_token` | Only the token hash is stored. Each token is single-use (`used_at`). |

## Cascading Deletes

| When deleting… | Deleted / changed | Defined in |
|---|---|---|
| `story` | `question` → `answer_option`, `vocabulary_entry` | JPA (`cascade = ALL`) |
| `story` | `student_attempt` → `student_answer`, `consulted_word` | Database (`ON DELETE CASCADE`) |
| `question` | `student_answer` | Database (`ON DELETE CASCADE`) |
| `answer_option` | `student_answer.option_id` → NULL | Database (`ON DELETE SET NULL`) |
| `teacher` | `account_token` | Database (`ON DELETE CASCADE`) |

`media_file` records are deleted by the service once no story or profile uses them. There is no database cascade.
