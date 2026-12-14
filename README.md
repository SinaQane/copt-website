# CombinatorialOptimization

A website for the **Algorithm and Combinatorial Optimization** courses of **Dr. Morteza Alimi**, designed for Iranian and Persian-speaking students.

The site is in Persian, laid out right to left, and works on phones as well as desktops. It's fully static: plain HTML, CSS and JavaScript with no build step and no dependencies.

## Preview locally

Browsers don't let a page read `data.json` when it's opened straight from disk, so serve the folder:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Structure

| Path | What it is |
|---|---|
| `index.html` | Home page: introduction, all courses, lecture notes |
| `courses.html` | List of courses |
| `course.html?id=N` | One course: its lessons grouped by section, with search |
| `notes.html` | Lecture notes |
| `contact.html` | Instructor contact details |
| `assets/style.css` | All styles (light and dark theme) |
| `assets/site.js` | Loads `data.json` and builds the course, lesson and notes lists |
| `assets/fonts/` | The Vazirmatn font (SIL Open Font License, see `OFL.txt`) |
| `data.json` | All course content |

## Editing the content (`data.json`)

`data.json` has four lists. ID `1` in `Videos` and `Files` is an empty "N/A" entry: use it wherever a lesson has nothing to link.

- **Courses**: `Course Id`, `Course Name`.
- **Videos**: `Video Id`, `Video Name`, `Video Link`. If a lesson only needs part of a recording, put the range in the name, for example `(23:25--57:35)`, `(up to 50:00)`, `(60:00-end)` or `(From 6:20 to 34:30)`. The site shows it to students as a time badge.
- **Files**: `File Id`, `File Name`, `File Link`. Files whose name starts with `جزوه` (or `Lecture Note`) are listed on the lecture notes page.
- **Content**: one row per lesson, in the order it should appear. `Course` is the course it belongs to. `Video`, `Supplementary Video`, `Alternative Supplementary Video` and `Prerequisite` are video IDs. `Resources` is a file ID. Consecutive lessons with the same `Topic` are shown as one section. `Comments` appear as a tag next to the lesson: comments starting with `اختیاری` are styled as optional, and comments starting with `مدرس` as the instructor's name.
