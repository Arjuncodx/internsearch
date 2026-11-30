# Wayfair - Machine Learning Intern

- **Score:** 85  |  **Location:** Bengaluru, Karnataka  |  **Pay:** not listed  |  **Rounds:** not listed
- **Apply link:** https://www.wayfair.com/careers/job/machine-learning-intern/2-21687
- **Contact:** none found - apply via link
- **Send from:** pragadeeswaranss@student.tce.edu
- **Why you fit:** Proven experience building end-to-end ML systems and Transformer-based NLP pipelines that directly align with Wayfair's search and customer understanding initiatives.
- **Resume PDF:** `out/resumes/2026-11-30_2c5f32fe3c27e11b.pdf` (in run artifacts)

## Email
**Subject:** Machine Learning Intern application - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I am interested in the Machine Learning Intern role in Bengaluru. Wayfair requires experience with large datasets and ML models for customer understanding. I built an end-to-end GeoAI system, GEO-CASCADIA, which processed Google Street View imagery with a 2.52 m median error across 240 buildings. I also developed a Transformer-based NER model and a RAG pipeline for document processing during my internships at Zoho and Techknowledgey. My project code is available at https://github.com/coderpragadeeswaran/geo-cascadia. My resume is attached. Are you free for a brief call to discuss how my ML background fits the team?

Thanks,
Pragadeeswaran

If this isn't the right inbox, just tell me and I won't follow up.
```

## Portal cover note
```
As an Integrated M.Sc. Data Science student, I specialize in building end-to-end ML systems. For my GEO-CASCADIA project, I achieved a 2.52 m median error on 240 buildings using a vision cascade and PostGIS. My internship experience includes building Transformer-based NER models and RAG pipelines for text retrieval. I am proficient in Python, SQL, and PyTorch, and I have experience deploying models on AWS. I am eager to apply these skills to Wayfair's search and personalization challenges.
```

## Interview prep
**Q: How would you handle duplicate data in a training set?**

In GEO-CASCADIA, I identified train/val duplicate leakage that was inflating early scores. I rebuilt the training data using Gemini pre-labelling and ensured a clean split, resulting in a reliable 0.625 weighted F1 on held-out photos.

**Q: Explain your experience with Transformers.**

During my internship at Zoho, I built a Transformer-based Named Entity Recognition (NER) model. I handled the entire lifecycle from data preprocessing to training and evaluation after an in-depth study of Transformer architectures.

**Q: How do you evaluate the accuracy of a geolocated model?**

I used geodesic bearing triangulation with PostGIS to match imagery to OSM footprints. I achieved a 2.52 m median error on 240 buildings, with 67.5% of predictions falling within 3.5 m, compared to a 7.25 m baseline.

**Q: Describe a time you deployed an ML model.**

I deployed the GEO-CASCADIA system on AWS GPU EC2. I implemented role-based workflows for Commissioner, Zonal, and Field users, including ward-level task routing to manage the inventory process.

**Q: How have you worked with RAG or retrieval systems?**

At Techknowledgey, I worked on a RAG-based pipeline that extracts text from books and compares it against original sources. This flags mismatches to ensure the retrieval data remains clean for accurate document processing.

## Gaps (don't claim these; learn or prepare an honest answer)
search query rewriting, content recommendations, agentic workflows, forecasting, ranking

## Guard warnings (review before sending)
- email: too long (112 words)