# CineVerse — Technical Report

## 1. Project Overview
## 2. Architecture
### 2.1 Stack
### 2.2 Data Model
### 2.3 External Data Sources
## 3. Design Patterns
### 3.1 Repository Pattern
### 3.2 Middleware Pattern
### 3.3 Polymorphic Association
### 3.4 Strategy Pattern (Mood Recommender)
## 4. Key Design Decisions
### 4.1 Separate TMDB and CineVerse ratings (no averaging)
### 4.2 Content-based recommender over collaborative filtering
### 4.3 Strict region matching for streaming and certification
### 4.4 Multi-vertical platform (movies + TV + anime + books)
### 4.5 Three-category user model (Saved / Consumed / Rated)
## 5. Engineering Challenges Solved
### 5.1 Express 5 middleware array spreading
### 5.2 nodemon legacy-watch for Docker on Windows
### 5.3 Route ordering (/me before /:id)
### 5.4 Cross-type polymorphic references
## 6. Testing
## 7. Future Work
### 7.1 Collaborative filtering
### 7.2 Deep OTT links via Watchmode
### 7.3 Per-episode TV tracking