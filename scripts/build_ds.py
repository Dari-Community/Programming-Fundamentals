"""Builds the data science course (Persian and Pashto): four sections from data basics and statistics,
through Python data tools (NumPy, pandas, plots), up to machine learning basics.

Run from the repo root: python3 scripts/build_ds.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lesson_kit import build_course
import ds_data_1 as a, ds_data_2 as b

ROOT = "content/courses/ds"
BEGIN, MID = ("مقدماتی", "لومړنی"), ("متوسط", "منځنی")
SECTIONS = [
  ("ds-basics", BEGIN, ("مبانی داده", "د ډېټا بنسټونه"),
   ("داده چیست، نوع داده‌ها، جدول، سؤال خوب، پاک‌سازی و نمودار.", "ډېټا څه ده، د ډېټا ډولونه، جدول، ښه پوښتنه، پاکول او ګراف."), a.UNITS_1),
  ("ds-stats", BEGIN, ("آمار", "احصایه"),
   ("میانگین و میانه، پراکندگی، توزیع، احتمال، نمونه و همبستگی.", "اوسط او منځنی ارزښت، خپرېدنه، وېش، احتمال، نمونه او همبستګي."), a.UNITS_2),
  ("ds-python", MID, ("ابزارهای داده در Python", "په Python کې د ډېټا وسیلې"),
   ("NumPy، pandas، پاک‌سازی داده و رسم نمودار با کد.", "NumPy، pandas، د ډېټا پاکول او په کوډ د ګراف جوړول."), b.UNITS_3),
  ("ds-ml", MID, ("مبانی یادگیری ماشین", "د ماشیني زده کړې بنسټونه"),
   ("مدل، دادهٔ آموزش و آزمون، رگرسیون، دسته‌بندی و ارزیابی.", "ماډل، د روزنې او ازموینې ډېټا، رګرېشن، ډلبندي او ارزونه."), b.UNITS_4),
]
units, secs = build_course(ROOT, "ds", ("علم داده", "د ډېټا علم"), SECTIONS, a.L + b.L)
print(len(a.L + b.L), "lessons in", len(units), "chapters,", len(secs), "sections")
