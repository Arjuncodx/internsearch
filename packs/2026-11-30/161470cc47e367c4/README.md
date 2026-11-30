# The Elite Job - Data Analytics Intern (Remote)

- **Score:** 100  |  **Location:** Anywhere (Remote)  |  **Pay:** 20–30 an hour  |  **Rounds:** not listed
- **Apply link:** https://www.theelitejob.com/job/3911/data-analytics-intern-remote
- **Contact:** none found - apply via link
- **Send from:** pragadeeswaranss@student.tce.edu
- **Why you fit:** Prior internship experience building data validation pipelines combined with measurable quantitative modeling on real-world datasets.
- **Resume PDF:** `out/resumes/2026-11-30_161470cc47e367c4.pdf` (in run artifacts)

## Email
**Subject:** Data Analytics Intern application - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I am writing about the Data Analytics Intern opening. Your posting highlights data modeling and deriving insights from complex datasets. In my GEO-CASCADIA project (https://github.com/coderpragadeeswaran/geo-cascadia), I modeled spatial data using geodesic triangulation and PostGIS, reaching a 2.52 m median error across 240 buildings compared to a 7.25 m baseline. Previously, I worked as a Data Analytics Intern at Techknowledgey, validating extraction pipelines against original sources to clean data.

My resume is attached. Could we schedule a brief call to discuss how I can support your data team?

Thanks,
Pragadeeswaran
If this isn't the right inbox, just tell me and I won't follow up.
```

## Portal cover note
```
I am an Integrated M.Sc. Data Science student at Thiagarajar College of Engineering with prior experience as a Data Analytics Intern at Techknowledgey, where I built validation checks to flag text and image mismatches. For my GEO-CASCADIA project, I handled spatial data modeling and geodesic triangulation, achieving a 2.52 m median error across 240 buildings against OpenStreetMap footprints. I bring solid Python, SQL, and statistical modeling skills to support your team's analytics requirements.
```

## Interview prep
**Q: How do you ensure data quality and handle discrepancies in an analytics pipeline?**

At Techknowledgey, I worked on a RAG document-processing pipeline that extracted text and images from books. I set up automated comparisons against original source files to detect and flag mismatches, preventing faulty data from contaminating downstream retrieval.

**Q: Can you give an example of evaluating and validating a data model?**

In GEO-CASCADIA, I evaluated our spatial matching model by benchmarking triangulated coordinates against 240 OpenStreetMap footprints. Tracking median localization error allowed me to optimize matching from a 7.25 m baseline down to 2.52 m, with 67.5% of predictions within 3.5 m.

**Q: How do you detect and fix data integrity issues during development?**

While training detectors for GEO-CASCADIA, I noticed artificially high validation scores and discovered duplicate image leakage between train and validation sets. I rebuilt the dataset using Gemini pre-labelling and measured performance on a clean held-out set of 150 photos, establishing a verified 0.625 weighted F1.

**Q: What experience do you have with databases and structured querying?**

I work with SQL, PostgreSQL, PostGIS, and MongoDB. In GEO-CASCADIA, I used PostGIS to perform spatial queries matching triangulated points to OSM polygon footprints, which helped diagnose and resolve cross-view matching bugs.

**Q: How do you structure your work to collaborate effectively in a remote setting?**

I manage code repositories with Git and deploy backend services using FastAPI and AWS EC2. In my projects, I structure clear data boundaries, such as implementing role-based workflows and ward-level routing to ensure different user tiers access consistent data.

## Gaps (don't claim these; learn or prepare an honest answer)
Degree in Printing (qualification listed in job description), Dedicated BI visualization tools (e.g. Tableau, Power BI)