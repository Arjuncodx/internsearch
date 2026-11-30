# Tookitaki - Data Science / ML Intern (enquiry)

- **Score:** 100  |  **Location:** India  |  **Pay:** not listed  |  **Rounds:** not listed
- **Apply link:** https://tookitaki.com
- **Contact:** none found - apply via link
- **Send from:** pragadeeswaranss@student.tce.edu
- **Why you fit:** Strong foundation in end-to-end machine learning, NLP, and cloud deployment backed by internship experience and production-ready projects.
- **Resume PDF:** `out/resumes/2026-11-30_a9425cb12fbb818e.pdf` (in run artifacts)

## Email
**Subject:** Data Science / ML Intern enquiry - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I am an M.Sc. Data Science student at Thiagarajar College of Engineering looking for a Data Science / ML Intern role at Tookitaki.

I built and deployed an end-to-end GeoAI system (GEO-CASCADIA) on AWS GPU EC2, achieving a 2.52 m median location error on 240 buildings. Previously, I built a Transformer NER model at Zoho and a RAG document pipeline at Techknowledgey.

The GEO-CASCADIA repository is at https://github.com/coderpragadeeswaran/geo-cascadia and my resume is attached.

Are you available for a brief call next week to discuss internship opportunities?

Thanks,
Pragadeeswaran
If this isn't the right inbox, just tell me and I won't follow up.
```

## Portal cover note
```
I am an M.Sc. Data Science student at Thiagarajar College of Engineering with practical skills across machine learning, NLP, and backend deployment. In GEO-CASCADIA, I built and deployed an end-to-end vision pipeline on AWS GPU EC2, achieving a 2.52 m median error on 240 buildings. During my internships at Zoho and Techknowledgey, I built a Transformer NER model and a RAG-based document-processing pipeline. I can immediately contribute to model building, evaluation, and deployment.
```

## Interview prep
**Q: Tell me about your RAG document-processing project at Techknowledgey.**

I developed a RAG-based pipeline that extracts text and images from books and checks the output against the original source, flagging mismatches to ensure retrieval data quality.

**Q: How did you handle data leakage in GEO-CASCADIA?**

I identified train/val duplicate leakage that was artificially inflating early validation scores. Rebuilding the dataset with Gemini pre-labelling resulted in a true 0.625 weighted F1 on 150 held-out photos.

**Q: What was your approach for the NER model at Zoho?**

Following an in-depth study of Transformer architectures, I built a Transformer-based Named Entity Recognition model handling data preprocessing, training, and evaluation.

**Q: How did you achieve accurate geolocation for urban assets?**

I implemented geodesic bearing triangulation across panoramas and matched them with PostGIS to OpenStreetMap footprints, fixing a cross-view matching bug to reach a 2.52 m median error across 240 buildings.

**Q: What backend architecture did you use for deployment?**

I deployed the system on AWS GPU EC2 using FastAPI and React, setting up role-based workflows for Commissioner, Zonal, and Field roles with ward-level task routing.
