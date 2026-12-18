# Sources for Barfi lessons

Barfi's lessons are written from scratch in Persian (Dari) and Pashto. The references below decide **what**
is taught and **in which order** (levels, topics, vocabulary); no text, example or exercise is copied from
them. Exercises are original and are checked by `src/content/solvable.test.ts` and `src/content/content.test.ts`.

## English (sections by CEFR level)
- Council of Europe, *Common European Framework of Reference for Languages (CEFR)*, global scale and
  self-assessment descriptors: <https://www.coe.int/en/web/common-european-framework-reference-languages>
  (decides what each section A1, A2, B1, B2 asks the learner to do).
- Cambridge English, *English Vocabulary Profile*: <https://www.englishprofile.org/wordlists/evp>
  (used to check that each word is taught at or near its CEFR level).
- British Council, *LearnEnglish* grammar and vocabulary by level: <https://learnenglish.britishcouncil.org/>
  (topic order: greetings, family, daily routine, past and future, and so on).
- For C1 (sections C1 · fluent and flexible, C1 · academic and professional): the CEFR *Companion Volume* (2020) C1
  descriptors for spoken interaction, written production and mediation:
  <https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-companion-volume>;
  the *English Vocabulary Profile* C1 entries (for example arguably, consensus, hypothesis, accountability);
  and British Council *LearnEnglish* C1 grammar (inversion, mixed conditionals, participle clauses, cleft sentences):
  <https://learnenglish.britishcouncil.org/grammar/c1-grammar>.

## Programming
- MDN Web Docs, *Learn web development*: <https://developer.mozilla.org/en-US/docs/Learn>
- Python Software Foundation, *The Python Tutorial*: <https://docs.python.org/3/tutorial/>
- Harvard CS50, *Introduction to Computer Science*: <https://cs50.harvard.edu/x/>
- freeCodeCamp curriculum: <https://www.freecodecamp.org/learn> (Responsive Web Design and JavaScript Algorithms and
  Data Structures decide the order of the web section: HTML, CSS, JavaScript, then JavaScript in the page).
- MDN Web Docs, *HTML basics*, *CSS basics*, *The box model*, *Flexbox*, *Media queries*, *JavaScript first steps*,
  *Introduction to events* and *Manipulating documents (DOM)*: <https://developer.mozilla.org/en-US/docs/Learn_web_development/Core>

## Data science
- Kaggle Learn (Python, Pandas, Intro to Machine Learning, Data Visualization): <https://www.kaggle.com/learn>
- pandas documentation, *Getting started* and *User Guide*: <https://pandas.pydata.org/docs/>
- NumPy documentation, *NumPy: the absolute basics for beginners*: <https://numpy.org/doc/stable/user/absolute_beginners.html>
- Google, *Machine Learning Crash Course*: <https://developers.google.com/machine-learning/crash-course>
- Diez, Çetinkaya-Rundel and Barr, *OpenIntro Statistics* (free textbook): <https://www.openintro.org/book/os/>
  (chapter 2 for histograms and box plots, chapter 3 for probability rules, conditional probability and expected value).
- Kaggle Learn, *Data Visualization*: <https://www.kaggle.com/learn/data-visualization> and *Intermediate Machine Learning*
  (data leakage, cross-validation): <https://www.kaggle.com/learn/intermediate-machine-learning>
- pandas User Guide, *Time series / date functionality* and *Reshaping and pivot tables*:
  <https://pandas.pydata.org/docs/user_guide/timeseries.html>, <https://pandas.pydata.org/docs/user_guide/reshaping.html>
- Google Machine Learning Crash Course, *Classification: precision and recall, thresholds* and *Datasets: dividing the original dataset*:
  <https://developers.google.com/machine-learning/crash-course/classification>
- scikit-learn User Guide, *Cross-validation: evaluating estimator performance*: <https://scikit-learn.org/stable/modules/cross_validation.html>

## How lessons are built
- English lessons: `scripts/build_en.py` (course outline in `scripts/en_course.py`, lesson data in
  `scripts/en_a1_data.py`, `scripts/en_more_data.py` and `scripts/en_c1_data.py` for C1).
- Programming: `scripts/build_code.py` with `scripts/code_more_data.py` and `scripts/code_web_data.py` (web section); hand-written chapters keep their own files.
- Data science: `scripts/build_ds.py` with `scripts/ds_data_1.py` (data basics, statistics), `scripts/ds_data_2.py`
  (NumPy, pandas, plots, machine learning basics) and `scripts/ds_data_3.py` (charts, more probability, more pandas,
  model evaluation: one more chapter in every section); shared helpers in `scripts/lesson_kit.py`.
- English alphabet for children: `scripts/build_abc.py` with `scripts/abc_data.py` (one picture word per letter,
  look-alike letters, letter names that rhyme). Written for children under 6: one letter per lesson, letters and
  pictures only (nothing to read, type or translate), with finger tracing; the picture words are everyday objects
  and animals shown with emoji. Letter stroke order (`src/lib/strokes.ts`) follows the usual way children are taught
  to print: top to bottom, left to right, round letters starting at the top.
- Every chapter has exactly three lessons, then a review and an exam; every section ends with a final exam (the
  children's alphabet has one lesson per letter, four or five letters to a unit, and a play lesson to close it).
