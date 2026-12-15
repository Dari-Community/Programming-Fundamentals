"""Builds the data science course (Persian and Pashto): four sections from data basics and statistics,
through Python data tools (NumPy, pandas, plots), up to machine learning basics.

Run from the repo root: python3 scripts/build_ds.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lesson_kit import build_course
import ds_data_1 as a, ds_data_2 as b, ds_data_3 as c

ROOT = "content/courses/ds"
BEGIN, MID = ("مقدماتی", "لومړنی"), ("متوسط", "منځنی")
SECTIONS = [
  ("ds-basics", BEGIN, ("مبانی داده", "د ډېټا بنسټونه"),
   ("داده چیست، نوع داده‌ها، جدول، سؤال خوب، پاک‌سازی، و خواندن و ساختن نمودار.", "ډېټا څه ده، د ډېټا ډولونه، جدول، ښه پوښتنه، پاکول، او د ګراف لوستل او جوړول."), a.UNITS_1 + [c.U10]),
  ("ds-stats", BEGIN, ("آمار", "احصایه"),
   ("میانگین و میانه، پراکندگی، توزیع، احتمال، احتمال شرطی، امید ریاضی، نمونه و همبستگی.", "اوسط او منځنی ارزښت، خپرېدنه، وېش، احتمال، شرطي احتمال، تمه شوی ارزښت، نمونه او همبستګي."), a.UNITS_2 + [c.U11]),
  ("ds-python", MID, ("ابزارهای داده در Python", "په Python کې د ډېټا وسیلې"),
   ("NumPy، pandas، پاک‌سازی داده، رسم نمودار با کد، ستون تازه، تاریخ و جدول محوری.", "NumPy، pandas، د ډېټا پاکول، په کوډ د ګراف جوړول، نوې ستن، نېټه او محوري جدول."), b.UNITS_3 + [c.U12]),
  ("ds-ml", MID, ("مبانی یادگیری ماشین", "د ماشیني زده کړې بنسټونه"),
   ("مدل، دادهٔ آموزش و آزمون، رگرسیون، دسته‌بندی، ارزیابی، اعتبارسنجی و نشت داده.", "ماډل، د روزنې او ازموینې ډېټا، رګرېشن، ډلبندي، ارزونه، اعتبار او د ډېټا څڅېدل."), b.UNITS_4 + [c.U13]),
]
units, secs = build_course(ROOT, "ds", ("علم داده", "د ډېټا علم"), SECTIONS, a.L + b.L + c.L)
print(len(a.L + b.L + c.L), "lessons in", len(units), "chapters,", len(secs), "sections")
